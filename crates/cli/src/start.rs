//! What the hook of the plugin tells a session that starts, comes back or was cleared:
//! which questions in Pigeon are its own. Nothing at all if there are none, because
//! every session pays for what is printed here.

use std::fmt::Write;
use std::io::{BufRead, BufReader};
use std::path::PathBuf;

use pigeon_store::{Error, State, Store, Thread, Timestamp, answer_title};
use serde::Deserialize;

use crate::session::Session;

/// More would only fill the context, `pigeon answers` prints the rest.
const AT_MOST: usize = 5;

/// What Claude Code writes to the hook, as far as it matters here.
#[derive(Deserialize)]
pub struct Start {
    session_id: String,
    cwd: PathBuf,
    source: String,
    transcript_path: Option<PathBuf>,
}

pub fn text(store: &Store, start: &Start, now: Timestamp) -> Result<String, Error> {
    let session = Session::current().map(|session| session.to_string());
    let (mut own, mut others) = (Vec::new(), Vec::new());
    for thread in store.threads(now)?.iter().rev() {
        let p = format!("P{}", thread.number);
        let about = format!("{p} \"{}\" (work {})", thread.question.title, thread.question.work);
        let asked_it = thread.question.session_id.as_deref() == Some(&start.session_id);
        let is_open = matches!(thread.state, State::Waiting | State::Answered | State::Delivered);
        if is_open && thread.listening {
            // After /clear the session has another id, but it is still the same process.
            if session.is_some() && store.listener(thread.number) == session {
                let forgot = if start.source == "clear" { "asked before your context was cleared, " } else { "" };
                own.push(format!("{about}: {forgot}`pigeon wait` still runs and wakes you with the answer. The question: pigeon show {p}"));
            }
        } else if is_open && asked_it {
            own.push(format!("{about}: nothing waits for the answer any more. Run in the background: pigeon wait {p}"));
        } else if is_open && thread.question.cwd.as_deref().is_some_and(|cwd| start.cwd == *cwd) {
            let answered = if thread.state == State::Waiting { "not answered yet" } else { "answered" };
            others.push(format!("{about}, {answered}"));
        } else if start.source == "resume" && never_read(thread, start) {
            own.push(format!("{about}: answered, but the answer never reached you: pigeon show {p}"));
        }
    }
    let mut out = String::new();
    list(&mut out, "Questions this session asked the user in Pigeon:", &own);
    list(
        &mut out,
        "Questions in Pigeon from other sessions in this folder. Ignore them, unless you take over that work. Then: pigeon answers --work <work>",
        &others,
    );
    Ok(out)
}

fn list(out: &mut String, title: &str, lines: &[String]) {
    if lines.is_empty() {
        return;
    }
    let _ = writeln!(out, "{title}");
    for line in lines.iter().take(AT_MOST) {
        let _ = writeln!(out, "- {line}");
    }
    if lines.len() > AT_MOST {
        let _ = writeln!(out, "- and {} older ones", lines.len() - AT_MOST);
    }
}

/// This session picked the answer up, but died before it read it: then what `pigeon`
/// printed isn't in its transcript. In doubt it was read.
fn never_read(thread: &Thread, start: &Start) -> bool {
    let picked_up = thread.picked_up.as_ref().filter(|_| thread.state == State::Done);
    if picked_up.is_none_or(|by| by.session_id.as_deref() != Some(&start.session_id)) {
        return false;
    }
    let Some(file) = start.transcript_path.as_ref().and_then(|path| std::fs::File::open(path).ok()) else {
        return false;
    };
    let title = answer_title(thread);
    let title = title.trim_end().as_bytes();
    let mut lines = BufReader::new(file).split(b'\n');
    !lines.any(|line| line.map_or(true, |line| line.windows(title.len()).any(|part| part == title)))
}
