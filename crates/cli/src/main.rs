//! The command sessions use to talk to the user. Results go to stdout, problems
//! to stderr.

use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::{Duration, Instant};

use clap::{Parser, Subcommand};
use pigeon_store::{
    Error, Question, State, Store, Thread, Timestamp, answer_text, check_question, default_home,
    thread_text,
};

const POLL: Duration = Duration::from_millis(500);

/// Ask the user something and get the answer back.
#[derive(Parser)]
#[command(name = "pigeon", version)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Send a question. Prints its number, for example P42
    Ask {
        /// The question as JSON, or - to read it from stdin
        question: PathBuf,
        /// Put it into this thread, after its last question was answered
        #[arg(long, value_name = "P42", value_parser = number)]
        reply_to: Option<u32>,
    },
    /// Wait for the answer and print it with the whole question. Run it in the background
    Wait {
        #[arg(value_name = "P42", value_parser = number)]
        number: u32,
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
    },
}

fn main() -> ExitCode {
    match run(Cli::parse().command) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}

fn run(command: Command) -> Result<(), Error> {
    let home =
        default_home().ok_or_else(|| io::Error::other("no home folder found. Set PIGEON_HOME"))?;
    let store = Store::open(home)?;
    match command {
        Command::Ask { question, reply_to } => {
            let number = store.ask(read_question(&question)?, reply_to, Timestamp::now())?;
            print(&format!("P{number}\n"))?;
        }
        Command::Wait { number } => wait(&store, number)?,
        Command::Update {
            number,
            question,
            change,
        } => {
            store.update(number, read_question(&question)?, &change, Timestamp::now())?;
            print(&format!("P{number} is updated.\n"))?;
        }
        Command::Withdraw { number, reason } => {
            store.withdraw(number, &reason, Timestamp::now())?;
            print(&format!("P{number} is withdrawn.\n"))?;
        }
        Command::Show { number } => {
            print(&thread_text(&store.thread(number, Timestamp::now())?))?;
        }
        Command::Answers { work } => answers(&store, &work)?,
    }
    Ok(())
}

fn wait(store: &Store, number: u32) -> Result<(), Error> {
    let _listening = store.listen(number, Timestamp::now())?;
    // The answer that can still be undone, and when it was first seen here.
    let mut seen: Option<(Timestamp, Instant)> = None;
    loop {
        let mut now = Timestamp::now();
        let mut thread = store.thread(number, now)?;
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
            State::Waiting | State::Answered => std::thread::sleep(POLL),
            State::Delivered => match pick_up(store, number, now, "") {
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

fn answers(store: &Store, work: &str) -> Result<(), Error> {
    let threads = store.threads(Timestamp::now())?;
    let ready = |thread: &&Thread| thread.state == State::Delivered && thread.question.work == work;
    let mut found = false;
    let mut problem = None;
    for thread in threads.iter().filter(ready) {
        let before = if found { "\n==========\n\n" } else { "" };
        match pick_up(store, thread.number, Timestamp::now(), before) {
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
    Ok(())
}

fn pick_up(store: &Store, number: u32, now: Timestamp, before: &str) -> Result<(), Error> {
    store.mark_picked_up(number, session_id(), now, |thread| {
        print(&format!("{before}{}", answer_text(thread)))
    })?;
    Ok(())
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
        let mut json = String::new();
        io::stdin().read_to_string(&mut json)?;
        (json, here.clone())
    } else {
        let json = std::fs::read_to_string(path).map_err(|error| {
            let text = format!("{} can't be read ({error}). Check the path", path.display());
            Error::Question(vec![text])
        })?;
        let file = std::path::absolute(path)?;
        (json, file.parent().unwrap_or(&here).to_path_buf())
    };
    let mut question = check_question(&json, &folder).map_err(Error::Question)?;
    question.session_id = session_id();
    question.cwd = Some(here.to_string_lossy().into_owned());
    Ok(question)
}

fn session_id() -> Option<String> {
    std::env::var("CLAUDE_CODE_SESSION_ID")
        .ok()
        .filter(|id| !id.is_empty())
}

fn number(text: &str) -> Result<u32, String> {
    text.strip_prefix(['P', 'p'])
        .unwrap_or(text)
        .parse()
        .map_err(|_| "write the number of the question like P42".to_string())
}
