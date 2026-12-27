//! What the hook of the plugin tells a session that starts, comes back or was cleared:
//! which questions in Pigeon are its own. Nothing at all if there are none, because
//! every session pays for what is printed here.

use std::fmt::Write;
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};

use pigeon_store::{ANSWERED, Error, State, Store, Thread, Timestamp, answer_title};
use serde::Deserialize;

use crate::session::Session;

/// More would only fill the context, `pigeon answers` prints the rest.
const AT_MOST: usize = 5;

/// `work` has no limit of its own, and this goes to sessions that never asked for it.
const LONGEST_WORK: usize = 60;

/// What Claude Code writes to the hook, as far as it matters here.
#[derive(Deserialize)]
pub struct Start {
    session_id: String,
    cwd: PathBuf,
    source: String,
    transcript_path: Option<PathBuf>,
}

pub fn text(store: &Store, start: &Start, now: Timestamp) -> Result<String, Error> {
    let session = Session::current();
    let (mut own, mut others) = (Vec::new(), Vec::new());
    let threads = store.threads(now)?;
    let never_read = never_read(&threads, start);
    for thread in threads.iter().rev() {
        let p = format!("P{}", thread.number);
        let about = format!("{p} {:?} (work {:?})", thread.question.title, shortened(&thread.question.work));
        if !thread.state.is_open() {
            if never_read.contains(&thread.number) {
                own.push(format!("{about}: answered, but the answer never reached you: pigeon show {p}"));
            }
            continue;
        }
        let asked_it = thread.question.session_id.as_deref() == Some(&start.session_id);
        let listener = if thread.listening { store.listener(thread.number) } else { None };
        let listener = listener.and_then(|who| Session::from_text(&who));
        // It notices within a moment that its session is gone, and ends.
        let listening = thread.listening && listener.is_none_or(|listener| !listener.is_over());
        if listening && listener.is_some() && listener == session {
            let who = match start.source.as_str() {
                "clear" => "asked before your context was cleared, ",
                _ if !asked_it => "asked by an earlier conversation in this window, ",
                _ => "",
            };
            own.push(format!("{about}: {who}`pigeon wait` still runs and wakes you with the answer. The question: pigeon show {p}"));
        } else if listening && asked_it {
            own.push(format!("{about}: a `pigeon wait` that isn't yours runs for it and may take the answer. Look with: pigeon show {p}"));
        } else if !listening && asked_it {
            own.push(format!("{about}: nothing waits for the answer any more. Run in the background: pigeon wait {p}"));
        } else if !listening && is_here(thread, start) {
            let answered = if thread.state == State::Waiting { "not answered yet" } else { "answered" };
            others.push(format!("{about}, {answered}"));
        }
    }
    let mut out = String::new();
    list(&mut out, "Open questions of this session in Pigeon:", &own);
    list(
        &mut out,
        "Questions in Pigeon from other sessions in this folder. Ignore them, unless you take over that work. Then: pigeon answers --work <work>",
        &others,
    );
    Ok(out)
}

/// Ends with "…" if something is missing, `pigeon show` has all of it.
fn shortened(work: &str) -> String {
    match work.char_indices().nth(LONGEST_WORK) {
        Some((end, _)) => format!("{}…", &work[..end]),
        None => work.to_string(),
    }
}

/// Asked in the folder where this session starts, or somewhere in the same repository.
fn is_here(thread: &Thread, start: &Start) -> bool {
    let real = |path: &Path| path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    let Some(asked_in) = thread.question.cwd.as_deref().map(|cwd| real(Path::new(cwd))) else {
        return false;
    };
    let here = real(&start.cwd);
    asked_in == here || (here.join(".git").exists() && asked_in.starts_with(&here))
}

/// The first lines, and how many more there are.
pub fn list(out: &mut String, title: &str, lines: &[String]) {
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

/// Answers this session picked up, but died before it read them: then what `pigeon`
/// printed isn't in its transcript. In doubt they were read. Goes through the transcript
/// only once, because it can be long and the session waits for this.
fn never_read(threads: &[Thread], start: &Start) -> Vec<u32> {
    if start.source != "resume" {
        return Vec::new();
    }
    let mut missing: Vec<(u32, String)> = threads
        .iter()
        .filter(|thread| thread.state == State::Done)
        .filter(|thread| thread.picked_up.as_ref().is_some_and(|by| by.session_id.as_deref() == Some(&start.session_id)))
        .map(|thread| (thread.number, answer_title(thread).trim_end().to_string()))
        .collect();
    if missing.is_empty() {
        return Vec::new();
    }
    let Some(file) = start.transcript_path.as_ref().and_then(|path| File::open(path).ok()) else {
        return Vec::new();
    };
    for line in BufReader::new(file).lines() {
        let Ok(line) = line else {
            return Vec::new();
        };
        if line.contains(ANSWERED) {
            missing.retain(|(_, title)| !line.contains(title));
            if missing.is_empty() {
                break;
            }
        }
    }
    missing.into_iter().map(|(number, _)| number).collect()
}
