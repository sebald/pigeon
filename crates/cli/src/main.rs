//! The command sessions use to talk to the user. Results go to stdout, problems
//! to stderr.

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
    /// Override the session identifier (for assistants that don't expose one in the environment)
    #[arg(long, global = true, value_name = "ID")]
    session_id: Option<String>,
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
    /// Antigravity SessionStart hook (camelCase protojson).
    #[command(hide = true)]
    AntigravityStart,
    /// Antigravity PreInvocation hook for compaction resilience (camelCase protojson).
    #[command(hide = true)]
    AntigravityPreInvocation,
    /// For the hook of the plugin: whether a session may load the skill without asking the user
    #[command(hide = true)]
    MayLoad,
}

#[derive(Clone, Copy)]
enum Which {
    New,
    Number(u32),
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(cli.command, cli.session_id.as_deref()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}

fn run(command: Command, explicit_session: Option<&str>) -> Result<(), Error> {
    let home =
        default_home().ok_or_else(|| io::Error::other("no home folder found. Set PIGEON_HOME"))?;
    if matches!(command, Command::CodexStart) {
        if home.join("codex-hook.json").is_file() && start::codex_attended() {
            let input: serde_json::Value = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            if input["hook_event_name"] == "SessionStart" {
                print(&start::codex_context(home, input, Timestamp::now()))?;
            }
        }
        return Ok(());
    }
    if matches!(command, Command::AntigravityStart) {
        let Ok(input) = serde_json::from_reader::<_, start::AntigravityStart>(io::stdin().lock()) else {
            print("{}")?;
            return Ok(());
        };
        if !start::antigravity_start_should_run(&input) {
            print("{}")?;
            return Ok(());
        }
        let Ok(store) = Store::open(home) else {
            print("{}")?;
            return Ok(());
        };
        print(&start::antigravity_start(&store, &input, Timestamp::now())?)?;
        return Ok(());
    }
    if matches!(command, Command::AntigravityPreInvocation) {
        let Ok(input) = serde_json::from_reader::<_, start::AntigravityPreInvocation>(io::stdin().lock()) else {
            print("{}")?;
            return Ok(());
        };
        if !start::antigravity_pre_invocation_should_run(&input) {
            print("{}")?;
            return Ok(());
        }
        let Ok(store) = Store::open(home) else {
            print("{}")?;
            return Ok(());
        };
        print(&start::antigravity_pre_invocation(&store, &input)?)?;
        return Ok(());
    }
    let session_id = session_id(explicit_session);
    let store = Store::open(home)?;
    match command {
        Command::Ask { question, reply_to } => {
            let question = read_question(&question, session_id.clone())?;
            let texts = texts_to_compare(&question);
            let number = store.ask(question, reply_to, Timestamp::now())?;
            print(&format!("P{number}\n"))?;
            // The question is sent either way.
            let _ = io::stderr().write_all(texts.as_bytes());
        }
        Command::Wait { which: Which::Number(number) } => {
            // Only once, and before it listens: looked for later, a session that was just killed isn't found.
            let session = Session::current();
            let listening = store.listen(number, &named(session), Timestamp::now())?;
            wait(&store, number, session, listening, session_id.as_deref())?;
        }
        Command::Wait { which: Which::New } => {
            let session = Session::current();
            let (number, listening) = listen_to_new(&store, session, session_id.as_deref())?;
            wait(&store, number, session, listening, session_id.as_deref())?;
        }
        Command::Update {
            number,
            question,
            change,
        } => {
            let question = read_question(&question, session_id.clone())?;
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
        Command::Show { number } => {
            print(&thread_text(&store.thread(number, Timestamp::now())?))?;
        }
        Command::Answers { work, project } => answers(&store, &work, project.as_deref(), session_id.as_deref())?,
        Command::CodexStart | Command::AntigravityStart | Command::AntigravityPreInvocation => unreachable!(),
        Command::SessionStart => {
            // Without it the session still hears about its questions.
            let _ = start::find_the_command();
            let start = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(&start::text(&store, &start, Timestamp::now())?)?;
        }
        Command::MayLoad => {
            let tool = serde_json::from_reader(io::stdin().lock()).map_err(io::Error::from)?;
            print(start::may_load(&store, &tool))?;
        }
    }
    Ok(())
}

/// The shell drops a forgotten apostrophe without an error. So whoever sent a text sees at
/// once what the user will read, without a `pigeon show`. Not on stdout: there is only the number.
fn texts_to_compare(question: &Question) -> String {
    let one = question.text.iter().map(|text| ("The text".to_string(), text));
    let several = question.options.iter().filter_map(|option| Some((format!("Text {}", option.id), option.text.as_ref()?)));
    one.chain(several).map(|(name, text)| format!("\n{name}, as the user reads it:\n{text}\n")).collect()
}

fn named(session: Option<Session>) -> String {
    session.map(|session| session.to_string()).unwrap_or_default()
}

/// The question this session has just asked, so that it can ask and wait in one step, before it
/// knows the number. If several were asked at once, each `wait new` takes another one.
fn listen_to_new(store: &Store, waits: Option<Session>, current_session: Option<&str>) -> Result<(u32, Listening), Error> {
    let Some(session) = current_session else {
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
            let just_now = now.duration_since(thread.asked_at).unsigned_abs() < JUST_NOW;
            if !just_now && !too_late {
                continue;
            }
            match store.listen(thread.number, &named(waits), now) {
                // Another `wait new` was faster, that one has it.
                Err(Error::AlreadyListening(_)) => {}
                listening => return Ok((thread.number, listening?)),
            }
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

fn wait(store: &Store, number: u32, session: Option<Session>, _listening: Listening, current_session: Option<&str>) -> Result<(), Error> {
    let program = Program::current();
    // The answer that can still be undone, and when it was first seen here.
    let mut seen: Option<(Timestamp, Instant)> = None;
    loop {
        let mut now = Timestamp::now();
        // Read first, then look who is still there. The other way round it would take an answer
        // that came after the session was killed.
        let read = store.thread(number, now);
        if session.is_some_and(|session| session.is_over()) {
            return Err(Error::NotNow(format!(
                "The session that waited for P{number} is gone. The answer is kept."
            )));
        }
        if stdout_is_closed() {
            return Err(Error::NotNow(format!(
                "Nobody is reading the answer to P{number} any more. The answer is kept."
            )));
        }
        let mut thread = match read {
            // Perhaps an update of Pigeon wrote something that only the new command knows.
            Err(Error::Broken(problem)) => return Err(restart_if_updated(program, session, number, current_session).unwrap_or(Error::Broken(problem))),
            thread => thread?,
        };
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
            State::Waiting => std::thread::sleep(POLL),
            // Not longer than it can still be undone, so the session gets it right after.
            State::Answered => {
                let left = thread.answer.as_ref().map_or(POLL, |answer| answer.deliver_at.duration_since(now).unsigned_abs());
                std::thread::sleep(left.min(POLL));
            }
            State::Delivered => match pick_up(store, number, now, current_session, |thread| text_for_this_session(thread, current_session)) {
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

fn answers(store: &Store, work: &str, project: Option<&str>, current_session: Option<&str>) -> Result<(), Error> {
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
        match pick_up(store, thread.number, Timestamp::now(), current_session, |thread| format!("{before}{}", answer_text(thread))) {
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

/// The session that asked knows its question.
fn text_for_this_session(thread: &Thread, current_session: Option<&str>) -> String {
    let asked_it = thread.question.session_id.is_some() && thread.question.session_id.as_deref() == current_session;
    if asked_it { short_answer_text(thread) } else { answer_text(thread) }
}

fn pick_up(store: &Store, number: u32, now: Timestamp, current_session: Option<&str>, text: impl FnOnce(&Thread) -> String) -> Result<(), Error> {
    store.mark_picked_up(number, current_session.map(str::to_owned), now, |thread| print(&text(thread)))?;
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

/// Goes on as the new version, in the same process, so the session notices nothing.
/// Only returns if there is no new version or it can't be started.
fn restart_if_updated(started_as: Option<Program>, session: Option<Session>, number: u32, current_session: Option<&str>) -> Option<Error> {
    let now = Program::current()?;
    if started_as? == now {
        return None;
    }
    let program = std::env::current_exe().ok()?;
    let mut new = std::process::Command::new(program);
    // With its number: by now `new` could be another question.
    new.args(["wait", &format!("P{number}")]);
    if let Some(session) = session {
        new.env(CLAUDE_PID, session.id().to_string());
    }
    if let Some(id) = current_session {
        new.env("PIGEON_SESSION_ID", id);
    }
    Some(new.exec().into())
}

/// Unlike `println!` this reports when nobody can read the text.
fn print(text: &str) -> io::Result<()> {
    let mut out = io::stdout().lock();
    out.write_all(text.as_bytes())?;
    out.flush()
}

fn read_question(path: &Path, current_session: Option<String>) -> Result<Question, Error> {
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
    question.session_id = current_session;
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

fn session_id(explicit: Option<&str>) -> Option<String> {
    explicit
        .filter(|id| !id.is_empty())
        .map(str::to_owned)
        .or_else(|| std::env::var("PIGEON_SESSION_ID").ok().filter(|id| !id.is_empty()))
        .or_else(|| std::env::var("CLAUDE_CODE_SESSION_ID").ok().filter(|id| !id.is_empty()))
        .or_else(|| {
            std::env::var("CODEX_THREAD_ID")
                .ok()
                .filter(|id| !id.is_empty())
                .map(|id| codex_id(&id))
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
