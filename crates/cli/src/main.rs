//! The command sessions use to talk to the user. Results go to stdout, problems
//! to stderr.

mod hooks;
mod session;
mod start;

use std::collections::BTreeMap;
use std::io::{self, Read, Write};
use std::os::unix::fs::MetadataExt;
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::{Duration, Instant};

use clap::{Parser, Subcommand};
use pigeon_store::{
    Error, Listening, Question, State, Store, Thread, Timestamp, answer_in_words, answer_text, check_question,
    default_home, short_answer_text, thread_text,
};

use crate::session::{CLAUDE_PID, Session, stdout_is_closed};

const POLL: Duration = Duration::from_millis(500);

/// Far more than a question needs, so that a wrong file isn't read whole.
const LARGEST_QUESTION: usize = 512 * 1024;

/// `wait new` may start a moment before the question that is sent in the same step.
const LONGEST_UNTIL_ASKED: Duration = Duration::from_secs(10);

/// Until then only a question from just now counts as new. Short, so that another one without
/// a wait is hardly ever taken for it. One that is older is still found, only later.
const JUST_NOW: Duration = Duration::from_secs(10);

/// Ask the user something and get the answer back.
#[derive(Parser)]
#[command(name = "pigeon", version)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Send a question. Prints its number, for example P42. Texts the user has to read are
    /// printed as they arrived, to stderr
    Ask {
        /// The question as JSON, or - to read it from stdin
        question: PathBuf,
        /// Put it into this thread, after its last question was answered
        #[arg(long, value_name = "P42", value_parser = number)]
        reply_to: Option<u32>,
    },
    /// Wait for the answer and print it, for another session than the one that asked with
    /// the whole question. Run it in the background. It ends when its session ends
    Wait {
        /// Or `new` for the question this session has just asked and nothing waits for yet
        #[arg(value_name = "P42", value_parser = which)]
        which: Which,
    },
    /// Replace a question that is still waiting
    Update {
        #[arg(value_name = "P42", value_parser = number)]
        number: u32,
        /// The whole new question as JSON, or - to read it from stdin
        question: PathBuf,
        /// What changed, in one sentence
        #[arg(long)]
        change: String,
    },
    /// Take back a question that is still waiting
    Withdraw {
        #[arg(value_name = "P42", value_parser = number)]
        number: u32,
        /// Why, in one sentence
        #[arg(long)]
        reason: String,
    },
    /// Print a thread
    Show {
        #[arg(value_name = "P42", value_parser = number)]
        number: u32,
        /// Print nothing, and succeed only if the user chose the button with these words and wrote no note: pigeon show P42 --if "Yes, merge it" && …
        #[arg(long = "if", value_name = "button")]
        chosen: Option<String>,
    },
    /// Print the answers for a piece of work that no session has picked up, and pick them up
    Answers {
        /// The `work` of the questions, for example pip-hat
        #[arg(long)]
        work: String,
        /// Only from this project, if several have the same `work`
        #[arg(long)]
        project: Option<String>,
    },
    /// For the hook of the plugin: what a session has to know when it starts
    #[command(hide = true)]
    SessionStart,
    /// For Codex's SessionStart hook: how to ask, and which questions are open. Leaves Claude's environment alone
    #[command(hide = true)]
    CodexStart,
    /// For Antigravity's SessionStart hook: how to ask, and which questions wait in its folders
    #[command(hide = true)]
    AntigravityStart,
    /// For the hook of the plugin: whether a session may load the skill without asking the user
    #[command(hide = true)]
    MayLoad,
    /// For the hook of the plugin: refuses a question that would lose an apostrophe in the shell
    #[command(hide = true)]
    HookCheck,
    /// For the hook of the plugin: waits for the answer to what was just asked. Exits with 10 if it
    /// printed something the session has to read, else with 0
    #[command(hide = true)]
    HookWait {
        /// Only after an update of Pigeon, when the old version goes on as the new one
        #[arg(value_parser = number)]
        number: Option<u32>,
        /// Print the whole question with the answer
        #[arg(long)]
        whole: bool,
    },
    /// For the hook of the plugin: ends the turn after a step that only asked
    #[command(hide = true)]
    HookStep,
}

/// What `hook-wait` exits with if the session has to read what it printed. Not 2, which is what an
/// older command that doesn't know `hook-wait` exits with. The plugin turns it into 2 for Claude Code.
const WAKE: u8 = 10;

/// Claude Code ends the hook after 7 days (`timeout` in `hooks.json`). Before that, the session has to
/// take over, or nobody would wait any more.
const LONGEST_HOOK: Duration = Duration::from_secs(6 * 24 * 60 * 60 + 12 * 60 * 60);

/// Since when a hook waits, in seconds, for the version that goes on after an update.
const WAITS_SINCE: &str = "PIGEON_WAITS_SINCE";

/// Who waits for an answer.
struct Waiter {
    session: Option<Session>,
    /// The conversation that asked, as far as this command knows.
    session_id: Option<String>,
    /// Print the whole question too, whoever reads it.
    whole: bool,
    /// Set for a hook: when it started. By the clock, because Claude Code's own time may go on
    /// while the Mac sleeps.
    hook_since: Option<Timestamp>,
}

impl Waiter {
    /// As early as possible: looked for later, a session that was just killed isn't found.
    fn command() -> Waiter {
        Waiter { session: Session::current(), session_id: session_id(), whole: false, hook_since: None }
    }

    /// For the file of the question. A hook says so, for `wait new`.
    fn named(&self) -> String {
        let hook = if self.hook_since.is_some() { Session::HOOK } else { "" };
        self.session.map(|session| format!("{session}{hook}")).unwrap_or_default()
    }

    /// The conversation that asked knows its question.
    fn text(&self, store: &Store, thread: &Thread) -> String {
        let reader = store.reader(thread.number).or_else(|| self.session_id.clone());
        let knows_it = !self.whole && reader.is_some() && thread.question.session_id == reader;
        if knows_it { short_answer_text(thread) } else { answer_text(thread) }
    }
}

#[derive(Clone, Copy)]
enum Which {
    New,
    Number(u32),
}

fn main() -> ExitCode {
    match run(Cli::parse().command) {
        Ok(code) => code,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}

fn run(command: Command) -> Result<ExitCode, Error> {
    // After nearly every step there is nothing to do, so not even the folder is opened.
    let step = if matches!(command, Command::HookStep) { hooks::read_step(io::stdin().lock())? } else { None };
    if matches!(command, Command::HookStep) && step.is_none() {
        return Ok(ExitCode::SUCCESS);
    }
    let home =
        default_home().ok_or_else(|| io::Error::other("no home folder found. Set PIGEON_HOME"))?;
    if matches!(command, Command::CodexStart) {
        if home.join("codex-hook.json").is_file() && start::codex_attended() {
            let input: serde_json::Value = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            if input["hook_event_name"] == "SessionStart" {
                print(&start::codex_context(home, input, Timestamp::now()))?;
            }
        }
        return Ok(ExitCode::SUCCESS);
    }
    // As early as possible, see `or_as_the_new_version`.
    let program = Program::current();
    let store = Store::open(home)?;
    match command {
        Command::Ask { question, reply_to } => {
            let question = read_question(&question)?;
            // With the hooks [`hooks::after_step`] shows them, and only if nobody has seen the words.
            let mut more = if hooks::are_there() { String::new() } else { texts_to_compare(&question) };
            let number = store.ask(question, reply_to, Timestamp::now())?;
            print(&format!("P{number}\n"))?;
            if claude_session_id().is_some() && !hooks::are_there() {
                more += &hooks::wait_yourself(number);
            }
            // The question is sent either way.
            let _ = io::stderr().write_all(more.as_bytes());
        }
        Command::Wait { which: Which::Number(number) } => {
            let waiter = Waiter::command();
            wait_for(&store, number, &waiter, program)?;
        }
        Command::Wait { which: Which::New } => {
            let waiter = Waiter::command();
            match listen_to_new(&store, &waiter)? {
                New::Mine(number, listening) => {
                    wait(&store, number, &waiter, listening).map_err(|error| or_as_the_new_version(error, program, &waiter, number))?;
                }
                New::OfAHook(number) => print(&format!("Nothing to wait for here: the answer to P{number} comes by itself.\n"))?,
            }
        }
        Command::Update {
            number,
            question,
            change,
        } => {
            let question = read_question(&question)?;
            let texts = texts_to_compare(&question);
            store.update(number, question, &change, Timestamp::now())?;
            print(&format!("P{number} is updated.\n"))?;
            // The question is sent either way.
            let _ = io::stderr().write_all(texts.as_bytes());
        }
        Command::Withdraw { number, reason } => {
            store.withdraw(number, &reason, Timestamp::now())?;
            print(&format!("P{number} is withdrawn.\n"))?;
        }
        Command::Show { number, chosen: Some(option) } => {
            if let Some(why_not) = why_not(&store.thread(number, Timestamp::now())?, &option) {
                return Err(Error::NotNow(why_not));
            }
        }
        Command::Show { number, chosen: None } => {
            print(&thread_text(&store.thread(number, Timestamp::now())?))?;
        }
        Command::Answers { work, project } => answers(&store, &work, project.as_deref())?,
        Command::CodexStart => unreachable!(),
        Command::AntigravityStart => {
            let start = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(&start::antigravity(&store, &start, Timestamp::now())?)?;
        }
        Command::SessionStart => {
            // Without it the session still hears about its questions.
            let _ = start::find_the_command();
            // Without it `ask` tells the session to wait, as before there were hooks.
            let _ = hooks::announce();
            let start = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(&start::text(&store, &start, Timestamp::now())?)?;
        }
        Command::MayLoad => {
            let tool = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(start::may_load(&store, &tool))?;
        }
        Command::HookCheck => {
            let planned = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(&hooks::check(&planned))?;
        }
        Command::HookWait { number, whole } => return hook_wait(&store, number, whole, program),
        Command::HookStep => print(&hooks::after_step(&store, &step.unwrap_or_default())?)?,
    }
    Ok(ExitCode::SUCCESS)
}

/// Waits like `pigeon wait`, for a session that does nothing for it. Whatever goes wrong must not
/// wake it for nothing, and must not leave it without an answer either.
fn hook_wait(store: &Store, number: Option<u32>, whole: bool, program: Option<Program>) -> Result<ExitCode, Error> {
    // An older one may not know that this runs in the background, and would stand still.
    if !hooks::can_wake() {
        return Ok(ExitCode::SUCCESS);
    }
    let since = std::env::var(WAITS_SINCE).ok().and_then(|since| Timestamp::from_second(since.parse().ok()?).ok());
    let mut waiter = Waiter { whole, hook_since: Some(since.unwrap_or_else(Timestamp::now)), ..Waiter::command() };
    let result = match number {
        Some(number) => wait_for(store, number, &waiter, program),
        None => {
            let used: hooks::Used = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            waiter.whole = used.is_subagent();
            let asked = used.asked(store);
            // It may find the question of a subagent.
            waiter.whole |= matches!(asked, hooks::Asked::Unknown);
            waiter.session_id = Some(used.session_id);
            match asked {
                hooks::Asked::Nothing => return Ok(ExitCode::SUCCESS),
                hooks::Asked::Question(number) => wait_for(store, number, &waiter, program),
                hooks::Asked::Unknown => match listen_to_new(store, &waiter) {
                    Ok(New::Mine(number, listening)) => {
                        wait(store, number, &waiter, listening).map_err(|error| or_as_the_new_version(error, program, &waiter, number))
                    }
                    Ok(New::OfAHook(_)) => return Ok(ExitCode::SUCCESS),
                    Err(error) => Err(error),
                },
            }
        }
    };
    match result {
        Ok(()) => {}
        // Withdrawn, the session is gone, or somebody else waits or has it already.
        Err(Error::NotNow(_) | Error::AlreadyListening(_) | Error::NoSuchQuestion(_)) => return Ok(ExitCode::SUCCESS),
        Err(error) => print(&format!("Pigeon can't wait for the answer to a question any more, so look yourself. {error}\n"))?,
    }
    Ok(ExitCode::from(WAKE))
}

fn wait_for(store: &Store, number: u32, waiter: &Waiter, program: Option<Program>) -> Result<(), Error> {
    store
        .listen(number, &waiter.named(), Timestamp::now())
        .and_then(|listening| wait(store, number, waiter, listening))
        .map_err(|error| or_as_the_new_version(error, program, waiter, number))
}

/// The shell drops a forgotten apostrophe without an error. So whoever sent a text sees at
/// once what the user will read, without a `pigeon show`. Not on stdout: there is only the number.
fn texts_to_compare(question: &Question) -> String {
    let one = question.text.iter().map(|text| ("The text".to_string(), text));
    let several = question.options.iter().filter_map(|option| Some((format!("Text {}", option.id), option.text.as_ref()?)));
    one.chain(several).map(|(name, text)| format!("\n{name}, as the user reads it:\n{text}\n")).collect()
}

/// Why an action has to wait that needs exactly this answer. A note may hold a condition. The words
/// of the button and not its id: a yes later in the same thread may be for something else.
fn why_not(thread: &Thread, button: &str) -> Option<String> {
    let p = format!("P{}", thread.number);
    let Some(answer) = &thread.answer else {
        return Some(format!("Stopped: {p} has no answer."));
    };
    if thread.state == State::Answered {
        return Some(format!("Stopped: the user can still undo the answer to {p}."));
    }
    let chosen = thread.question.options.iter().find(|option| answer.option.as_ref() == Some(&option.id));
    let plain = chosen.is_some_and(|option| option.button == button) && answer.note.is_none();
    (!plain).then(|| format!("Stopped: {p} isn't a plain \"{button}\". The user answered: {}", answer_in_words(&thread.question, answer)))
}

/// What `wait new` found.
enum New {
    Mine(u32, Listening),
    /// A hook of the plugin waits for it already.
    OfAHook(u32),
}

/// The question this session has just asked, so that it can ask and wait in one step, before it
/// knows the number. If several were asked at once, each `wait new` takes another one.
fn listen_to_new(store: &Store, waiter: &Waiter) -> Result<New, Error> {
    let Some(session) = waiter.session_id.as_deref() else {
        return Err(Error::NotNow("Nobody knows which session this is. Wait with the number: pigeon wait P42".to_string()));
    };
    let start = Instant::now();
    loop {
        let too_late = start.elapsed() >= LONGEST_UNTIL_ASKED;
        let now = Timestamp::now();
        let mut own = store.threads(now)?;
        own.retain(|thread| thread.state.is_open() && thread.question.session_id.as_deref() == Some(session));
        own.sort_by_key(|thread| std::cmp::Reverse(thread.asked_at));
        for thread in own.iter().filter(|thread| !thread.listening) {
            // An older one whose `wait` was stopped must not take the place of the new one.
            let just_now = is_from_just_now(thread, now);
            if !just_now && !too_late {
                continue;
            }
            match store.listen(thread.number, &waiter.named(), now) {
                // Another `wait new` was faster, that one has it.
                Err(Error::AlreadyListening(_)) => {}
                listening => return Ok(New::Mine(thread.number, listening?)),
            }
        }
        let by_a_hook = |thread: &&Thread| store.listener(thread.number).is_some_and(|who| who.ends_with(Session::HOOK));
        // A hook that doesn't know its number goes on looking: another one may wait for another question.
        let give_up = waiter.hook_since.is_none() || too_late;
        if let Some(thread) = own.iter().filter(|thread| give_up && thread.listening && is_from_just_now(thread, now)).find(by_a_hook) {
            return Ok(New::OfAHook(thread.number));
        }
        if too_late {
            let waited_for: Vec<_> = own.iter().map(|thread| format!("P{}", thread.number)).collect();
            return Err(Error::NotNow(if waited_for.is_empty() {
                "This session has no open question. If `pigeon ask` said that something is wrong, nothing was sent.".to_string()
            } else {
                format!("No new question of this session. Something waits already for {}.", waited_for.join(", "))
            }));
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn is_from_just_now(thread: &Thread, now: Timestamp) -> bool {
    now.duration_since(thread.asked_at).unsigned_abs() < JUST_NOW
}

fn wait(store: &Store, number: u32, waiter: &Waiter, _listening: Listening) -> Result<(), Error> {
    // The answer that can still be undone, and when it was first seen here.
    let mut seen: Option<(Timestamp, Instant)> = None;
    loop {
        let mut now = Timestamp::now();
        // Read first, then look who is still there. The other way round it would take an answer
        // that came after the session was killed.
        let read = store.thread(number, now);
        if waiter.session.is_some_and(|session| session.is_over()) {
            return Err(Error::NotNow(format!(
                "The session that waited for P{number} is gone. The answer is kept."
            )));
        }
        if stdout_is_closed() {
            return Err(Error::NotNow(format!(
                "Nobody is reading the answer to P{number} any more. The answer is kept."
            )));
        }
        let mut thread = read?;
        if let (State::Answered, Some(answer)) = (thread.state, &thread.answer) {
            let first = seen.filter(|(at, _)| *at == answer.at).map_or_else(Instant::now, |(_, first)| first);
            seen = Some((answer.at, first));
            // After the clock was set back, `deliver_at` may be hours away.
            if first.elapsed() >= answer.deliver_at.duration_since(answer.at).unsigned_abs() {
                now = answer.deliver_at;
                thread = store.thread(number, now)?;
            }
        }
        match thread.state {
            State::Waiting if waiter.hook_since.is_some_and(|since| now.duration_since(since).unsigned_abs() >= LONGEST_HOOK) => {
                return Ok(print(&hooks::wait_yourself(number))?);
            }
            State::Waiting => std::thread::sleep(POLL),
            // Not longer than it can still be undone, so the session gets it right after.
            State::Answered => {
                let left = thread.answer.as_ref().map_or(POLL, |answer| answer.deliver_at.duration_since(now).unsigned_abs());
                std::thread::sleep(left.min(POLL));
            }
            State::Delivered => match pick_up(store, number, waiter.session_id.clone(), now, |thread| waiter.text(store, thread)) {
                // Another session was faster. A later round says so.
                Err(Error::NotNow(_)) => std::thread::sleep(POLL),
                result => return result,
            },
            State::Done => {
                return Err(Error::NotNow(format!(
                    "The answer to P{number} has already been picked up. Read it with: pigeon show P{number}"
                )));
            }
            State::Withdrawn => {
                let reason = thread.history.first().map_or("", |message| &message.text);
                return Err(Error::NotNow(format!(
                    "There will be no answer to P{number}. {reason}"
                )));
            }
        }
    }
}

fn answers(store: &Store, work: &str, project: Option<&str>) -> Result<(), Error> {
    let mut threads = store.threads(Timestamp::now())?;
    threads.retain(|thread| thread.question.work == work && project.is_none_or(|name| plain(&thread.question.project) == plain(name)));
    one_project(&threads, work)?;

    let mut found = false;
    let mut problem = None;
    for thread in threads.iter().filter(|thread| thread.state == State::Delivered) {
        if thread.listening {
            eprintln!("P{} is answered. Another session waits for it and gets the answer.", thread.number);
            continue;
        }
        let before = if found { "\n==========\n\n" } else { "" };
        match pick_up(store, thread.number, session_id(), Timestamp::now(), |thread| format!("{before}{}", answer_text(thread))) {
            Ok(()) => found = true,
            Err(Error::NotNow(_)) => {}
            // The others still go out.
            Err(error) => problem = Some(error),
        }
    }
    // One of them may be an answer for this piece of work.
    for damaged in store.inbox(Timestamp::now())?.damaged {
        eprintln!("P{} can't be read. {}", damaged.number, damaged.problem);
    }
    if let Some(problem) = problem {
        return Err(problem);
    }
    if !found {
        print(&format!("No answers are waiting for \"{work}\".\n"))?;
    }
    for thread in &threads {
        if matches!(thread.state, State::Waiting | State::Answered) && !thread.listening {
            print(&format!("P{0} is still with the user. Run in the background: pigeon wait P{0}\n", thread.number))?;
        }
    }
    print(&earlier(&threads))?;
    Ok(())
}

/// Two projects may both have a piece of work called "login".
fn one_project(threads: &[Thread], work: &str) -> Result<(), Error> {
    let projects: BTreeMap<String, &str> =
        threads.iter().map(|thread| (plain(&thread.question.project), thread.question.project.as_str())).collect();
    if projects.len() < 2 {
        return Ok(());
    }
    let names: Vec<_> = projects.values().map(|name| format!("--project \"{name}\"")).collect();
    Err(Error::NotNow(format!(
        "Several projects have work called \"{work}\". Say which one is yours: {}",
        names.join(" or ")
    )))
}

/// The same project may be written in two ways.
fn plain(project: &str) -> String {
    project.trim().to_lowercase()
}

/// Answers a session picked up before. It may have died before it read them, and
/// nobody else would ever hear about it.
fn earlier(threads: &[Thread]) -> String {
    let mut done: Vec<_> = threads
        .iter()
        .filter(|thread| thread.state == State::Done)
        .filter_map(|thread| Some((thread.picked_up.as_ref()?.at, thread, thread.answer.as_ref()?)))
        .collect();
    if done.is_empty() {
        return String::new();
    }
    done.sort_by_key(|(at, ..)| std::cmp::Reverse(*at));
    let lines: Vec<_> = done
        .iter()
        .map(|(at, thread, answer)| {
            let words = answer_in_words(&thread.question, answer).replace('\n', "; ");
            format!("P{} {} → {words} (picked up {at})", thread.number, thread.question.title)
        })
        .collect();
    let mut out = "\n".to_string();
    start::list(&mut out, "Picked up before, so probably done already. Check the work before you act on one:", &lines);
    out + "All of it: pigeon show <number>\n"
}

fn pick_up(store: &Store, number: u32, session_id: Option<String>, now: Timestamp, text: impl FnOnce(&Thread) -> String) -> Result<(), Error> {
    store.mark_picked_up(number, session_id, now, |thread| print(&text(thread)))?;
    Ok(())
}

/// The file this command was started from, to see when an update replaced it.
#[derive(Clone, Copy, PartialEq)]
struct Program {
    file: (u64, u64),
    changed: (i64, i64),
}

impl Program {
    fn current() -> Option<Program> {
        let file = std::env::current_exe().ok()?.metadata().ok()?;
        Some(Program { file: (file.dev(), file.ino()), changed: (file.mtime(), file.mtime_nsec()) })
    }
}

/// Perhaps an update of Pigeon wrote something that only the new command knows. Then this doesn't return.
fn or_as_the_new_version(error: Error, started_as: Option<Program>, waiter: &Waiter, number: u32) -> Error {
    match error {
        // Of a session that is gone, the new one couldn't tell any more.
        Error::Broken(_) if !waiter.session.is_some_and(|session| session.is_over()) => {
            restart_if_updated(started_as, waiter, number).unwrap_or(error)
        }
        error => error,
    }
}

/// Goes on as the new version, in the same process, so the session notices nothing.
/// Only returns if there is no new version or it can't be started.
fn restart_if_updated(started_as: Option<Program>, waiter: &Waiter, number: u32) -> Option<Error> {
    let now = Program::current()?;
    if started_as? == now {
        return None;
    }
    let program = std::env::current_exe().ok()?;
    let mut new = std::process::Command::new(program);
    // With its number: by now `new` could be another question.
    new.args([if waiter.hook_since.is_some() { "hook-wait" } else { "wait" }, &format!("P{number}")]);
    if waiter.whole {
        new.arg("--whole");
    }
    if let Some(since) = waiter.hook_since {
        new.env(WAITS_SINCE, since.as_second().to_string());
        new.envs(waiter.session_id.iter().map(|id| ("CLAUDE_CODE_SESSION_ID", id)));
    }
    if let Some(session) = waiter.session {
        new.env(CLAUDE_PID, session.id().to_string());
    }
    Some(new.exec().into())
}

/// Unlike `println!` this reports when nobody can read the text.
fn print(text: &str) -> io::Result<()> {
    let mut out = io::stdout().lock();
    out.write_all(text.as_bytes())?;
    out.flush()
}

fn read_question(path: &Path) -> Result<Question, Error> {
    let here = std::env::current_dir()?;
    let (json, folder) = if path == Path::new("-") {
        let json = read_json(io::stdin().lock())
            .map_err(|problem| Error::Question(vec![format!("The question {problem}")]))?;
        (json, here.clone())
    } else {
        let json = std::fs::File::open(path)
            .map_err(unreadable)
            .and_then(read_json)
            .map_err(|problem| Error::Question(vec![format!("{} {problem}", path.display())]))?;
        let file = std::path::absolute(path)?;
        (json, file.parent().unwrap_or(&here).to_path_buf())
    };
    let mut question = check_question(&json, &folder).map_err(Error::Question)?;
    question.session_id = session_id();
    question.cwd = Some(here.to_string_lossy().into_owned());
    Ok(question)
}

/// Says what is wrong with it, to go on after its name.
fn read_json(from: impl Read) -> Result<String, String> {
    let mut json = Vec::new();
    from.take(LARGEST_QUESTION as u64 + 1).read_to_end(&mut json).map_err(unreadable)?;
    if json.len() > LARGEST_QUESTION {
        return Err(format!("is larger than {} KB. Shorten its texts, for example `details`", LARGEST_QUESTION / 1024));
    }
    String::from_utf8(json).map_err(|error| format!("is not valid UTF-8 ({error})"))
}

fn unreadable(error: io::Error) -> String {
    format!("can't be read ({error}). Check the path")
}

fn claude_session_id() -> Option<String> {
    std::env::var("CLAUDE_CODE_SESSION_ID").ok().filter(|id| !id.is_empty())
}

fn session_id() -> Option<String> {
    claude_session_id()
        .or_else(|| {
            std::env::var("CODEX_THREAD_ID")
                .ok()
                .filter(|id| !id.is_empty())
                .map(|id| codex_id(&id))
        })
        // The last one: a Claude or Codex that a chat of Antigravity started is told of its own questions.
        .or_else(|| {
            let id = std::env::var("ANTIGRAVITY_CONVERSATION_ID").ok().filter(|id| !id.is_empty())?;
            Some(format!("agy:{id}"))
        })
}

/// So that it can't be taken for a session of Claude.
fn codex_id(id: &str) -> String {
    format!("codex:{id}")
}

fn which(text: &str) -> Result<Which, String> {
    if text == "new" { Ok(Which::New) } else { number(text).map(Which::Number) }
}

fn number(text: &str) -> Result<u32, String> {
    text.strip_prefix(['P', 'p'])
        .unwrap_or(text)
        .parse()
        .map_err(|_| "write the number of the question like P42".to_string())
}
