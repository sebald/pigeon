//! What the hook of the plugin tells a session that starts, comes back or was cleared:
//! to ask in Pigeon, if the user wants that of all sessions, and which questions in Pigeon
//! are its own. Nothing at all if there is neither, because every session pays for what is
//! printed here.

use std::borrow::Cow;
use std::fmt::Write;
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

use pigeon_store::{ANSWERED, Error, State, Store, Thread, Timestamp, answer_title};
use serde::{Deserialize, Serialize};

use crate::session::Session;

/// More would only fill the context, `pigeon answers` prints the rest.
const AT_MOST: usize = 5;

/// `work` has no limit of its own, and this goes to sessions that never asked for it.
const LONGEST_WORK: usize = 60;

/// Printed again after compacting, so it has to give way to what the user said before that.
const ASK_HERE: &str = "The user wants every session to ask them in the app Pigeon: before your first question, load the skill `pigeon:pigeon` and ask there instead of in the chat. Not if in this session they typed `/pigeon off` or wanted to be asked in the chat, also before compacting, or if the skill or the command `pigeon` is missing.
";

const ASK_ANTIGRAVITY: &str = "The user wants interactive Antigravity sessions to ask them in the app Pigeon: before your first question, read the `pigeon` skill and ask there instead of in chat or `ask_question`. Respect `pigeon off` or a request for chat, including before compaction. Skip unattended jobs, scripts, subagents, and swarm workers. If the skill or `~/.local/bin/pigeon` is unavailable or sandbox access is declined, use chat. Keep Antigravity tool and sandbox approvals in Antigravity.
";

/// `claude -p` in a script would wait for an answer for hours. An older Claude Code doesn't say
/// whether somebody is there, then the way it was started has to do.
fn somebody_is_there() -> bool {
    match std::env::var("CLAUDE_CODE_SESSION_ATTENDED") {
        Ok(attended) => attended != "0",
        Err(_) => std::env::var("CLAUDE_CODE_ENTRYPOINT").as_deref() != Ok("sdk-cli"),
    }
}

/// Whoever wants all sessions to ask here has asked for the skill too.
fn all_ask(store: &Store) -> bool {
    // Settings that can't be read turn nothing on, and don't keep a session from its questions.
    store.settings().is_ok_and(|settings| settings.all_sessions_ask) && somebody_is_there()
}

/// `~/.local/bin` isn't on every Mac's `PATH`. Then the session wouldn't find the command. Claude
/// Code runs what stands in this file before each command of this session, nothing else changes.
/// The hook itself has put the folder at the end once, so once means that it wasn't there.
pub fn find_the_command() -> io::Result<()> {
    let (Some(file), Some(home), Some(path)) = (std::env::var_os("CLAUDE_ENV_FILE"), std::env::home_dir(), std::env::var_os("PATH")) else { return Ok(()) };
    let folder = home.join(".local/bin");
    if !folder.join("pigeon").exists() || std::env::split_paths(&path).filter(|one| *one == folder).count() != 1 {
        return Ok(());
    }
    let line = "export PATH=\"$PATH:$HOME/.local/bin\"\n";
    let before = std::fs::read(&file).unwrap_or_default();
    if String::from_utf8_lossy(&before).contains(line) {
        return Ok(());
    }
    // Another hook may have left its last line open.
    let gap = if before.last().is_some_and(|last| *last != b'\n') { "\n" } else { "" };
    io::Write::write_all(&mut std::fs::OpenOptions::new().append(true).create(true).open(file)?, format!("{gap}{line}").as_bytes())
}

/// What a session is about to do.
#[derive(Deserialize)]
pub struct Tool {
    tool_name: String,
    tool_input: Input,
}

#[derive(Deserialize)]
struct Input {
    #[serde(default)]
    skill: String,
}

/// Outside auto mode Claude Code asks the user before a session loads a skill by itself. This
/// says yes for them (they agreed on 2026-12-28), to this one skill and nothing else. Without
/// a word from here Claude Code does what it always does.
pub fn may_load(store: &Store, tool: &Tool) -> &'static str {
    if tool.tool_name == "Skill" && tool.tool_input.skill == "pigeon:pigeon" && all_ask(store) {
        r#"{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","permissionDecisionReason":"Claude is set to send questions to Pigeon automatically"}}"#
    } else {
        ""
    }
}

/// What Claude Code and Codex write to their hook, as far as it matters here.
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
        let about = about(thread);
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
            others.push(from_others(thread));
        }
    }
    let mut out = if all_ask(store) { ASK_HERE.to_string() } else { String::new() };
    list(&mut out, "Open questions of this session in Pigeon:", &own);
    list(
        &mut out,
        "Questions in Pigeon from other sessions in this folder. Ignore them, unless you take over that work. Then: pigeon answers --work <work>",
        &others,
    );
    Ok(out)
}

fn about(thread: &Thread) -> String {
    format!("P{} {:?} (work {:?})", thread.number, thread.question.title, shortened(&thread.question.work))
}

fn from_others(thread: &Thread) -> String {
    let answered = if thread.state == State::Waiting { "not answered yet" } else { "answered" };
    format!("{}, {answered}", about(thread))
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

/// Codex supplies the lifecycle event, but does not indicate whether a human is attending.
pub fn codex_attended() -> bool {
    !["CI", "CODEX_CI", "PIGEON_UNATTENDED"].iter().any(|key| {
        std::env::var(key).is_ok_and(|value| !matches!(value.as_str(), "" | "0" | "false"))
    }) && !crate::session::codex_exec()
}

const CODEX_ASK_HERE: &str = "The user chose Pigeon for questions in interactive Codex chats. Before your first question, load the pigeon skill ($pigeon) and ask there instead of in chat. For each Pigeon question, keep the turn open and collect the numbered wait result before your final response. A background command cannot restart a finished turn. Respect $pigeon off or a request for chat, including before compaction. Skip unattended jobs, scripts, automations and subagents. If the skill or command is unavailable, use chat. Keep tool approvals in Codex.";

/// Also if the questions can't be read: how to ask matters more than what is open.
pub fn codex_context(home: PathBuf, input: serde_json::Value, now: Timestamp) -> String {
    let open = serde_json::from_value(input)
        .ok()
        .and_then(|start| codex_questions(&Store::open(home).ok()?, &start, now).ok())
        .unwrap_or_default();
    let context = if open.is_empty() { CODEX_ASK_HERE.to_string() } else { format!("{CODEX_ASK_HERE}\n\n{open}") };
    serde_json::json!({
        "hookSpecificOutput": {
            "hookEventName": "SessionStart",
            "additionalContext": context
        }
    }).to_string()
}

/// Like `text`, but nothing can wake a Codex chat, and all chats of the app share one process.
/// So only the id says which questions are its own. The hook has it in what it is given,
/// `CODEX_THREAD_ID` is only there for the commands of a chat.
fn codex_questions(store: &Store, start: &Start, now: Timestamp) -> Result<String, Error> {
    let this_chat = crate::codex_id(&start.session_id);
    let (mut own, mut others) = (Vec::new(), Vec::new());
    for thread in store.threads(now)?.iter().rev().filter(|thread| thread.state.is_open()) {
        let (p, about) = (format!("P{}", thread.number), about(thread));
        if thread.question.session_id.as_deref() == Some(&this_chat) {
            own.push(if thread.listening {
                format!("{about}: a `pigeon wait` runs for it. Collect its result before your final response. If it isn't yours, it may take the answer, then look with: ~/.local/bin/pigeon show {p}")
            } else {
                format!("{about}: nothing waits for the answer any more. Run and keep the turn open: ~/.local/bin/pigeon wait {p}")
            });
        } else if !thread.listening && is_here(thread, start) {
            others.push(from_others(thread));
        }
    }
    let mut out = String::new();
    list(&mut out, "Open questions of this chat in Pigeon:", &own);
    list(
        &mut out,
        "Questions in Pigeon from other sessions in this folder. Ignore them, unless you take over that work. Then: ~/.local/bin/pigeon answers --work <work>",
        &others,
    );
    Ok(out)
}

/// What Antigravity writes to `SessionStart` hooks (camelCase protojson).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AntigravityStart {
    #[serde(default)]
    pub conversation_id: String,
    #[serde(default)]
    pub root_conversation_id: String,
    #[serde(default)]
    pub cwd: PathBuf,
    #[serde(default)]
    pub workspace_paths: Vec<PathBuf>,
    pub transcript_path: Option<PathBuf>,
    pub artifact_directory_path: Option<PathBuf>,
    #[serde(default)]
    pub hook_event_name: String,
}

/// What Antigravity writes to `PreInvocation` hooks (camelCase protojson).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AntigravityPreInvocation {
    #[serde(default)]
    pub invocation_num: u64,
    #[serde(default)]
    pub conversation_id: String,
    #[serde(default)]
    pub root_conversation_id: String,
    pub transcript_path: Option<PathBuf>,
    pub artifact_directory_path: Option<PathBuf>,
    #[serde(default)]
    pub hook_event_name: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AntigravityState {
    conversation_id: String,
    transcript_offset: u64,
}

pub fn antigravity_attended() -> bool {
    !["CI", "PIGEON_UNATTENDED"].iter().any(|key| {
        std::env::var(key).is_ok_and(|value| !matches!(value.as_str(), "" | "0" | "false"))
    }) && !crate::session::antigravity_non_interactive()
}

fn is_subagent(conversation_id: &str, root_conversation_id: &str) -> bool {
    !root_conversation_id.is_empty()
        && !conversation_id.is_empty()
        && conversation_id != root_conversation_id
}

fn matches_antigravity_session(session_id: Option<&str>, conversation_id: &str) -> bool {
    if conversation_id.is_empty() {
        return false;
    }
    let Some(id) = session_id else {
        return false;
    };
    id == conversation_id || id.strip_prefix("agy:") == Some(conversation_id)
}

fn is_in_antigravity_workspace(thread: &Thread, cwd: &Path, workspace_paths: &[PathBuf]) -> bool {
    let real = |path: &Path| path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    let Some(asked_in) = thread.question.cwd.as_deref().map(|p| real(Path::new(p))) else {
        return false;
    };
    let roots = Some(cwd)
        .into_iter()
        .chain(workspace_paths.iter().map(PathBuf::as_path))
        .filter(|path| !path.as_os_str().is_empty() && path.is_absolute());
    for root in roots {
        let here = real(root);
        if asked_in == here || (here.join(".git").exists() && asked_in.starts_with(&here)) {
            return true;
        }
    }
    false
}

fn antigravity_never_read(
    threads: &[Thread],
    conversation_id: &str,
    transcript_path: Option<&Path>,
) -> Vec<u32> {
    if conversation_id.is_empty() {
        return Vec::new();
    }
    let mut missing: Vec<(u32, String)> = threads
        .iter()
        .filter(|thread| thread.state == State::Done)
        .filter(|thread| {
            matches_antigravity_session(
                thread.picked_up.as_ref().and_then(|by| by.session_id.as_deref()),
                conversation_id,
            )
        })
        .map(|thread| (thread.number, answer_title(thread).trim_end().to_string()))
        .collect();
    if missing.is_empty() {
        return Vec::new();
    }
    let Some(file) = transcript_path.and_then(|path| File::open(path).ok()) else {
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

fn fnv1a64(input: &str) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in input.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

fn antigravity_state_path(artifact_dir: Option<&Path>, conversation_id: &str) -> Option<PathBuf> {
    if conversation_id.is_empty() {
        return None;
    }
    let dir = artifact_dir.filter(|p| !p.as_os_str().is_empty() && p.is_absolute())?;
    let name = format!(".pigeon-antigravity-state-{:016x}.json", fnv1a64(conversation_id));
    Some(dir.join("scratch").join(name))
}

fn save_antigravity_state(artifact_dir: Option<&Path>, state: &AntigravityState) {
    let Some(path) = antigravity_state_path(artifact_dir, &state.conversation_id) else {
        return;
    };
    let Some(parent) = path.parent() else {
        return;
    };
    if std::fs::create_dir_all(parent).is_err() {
        return;
    }
    let Ok(bytes) = serde_json::to_vec(state) else {
        return;
    };
    let pid = std::process::id();
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    for attempt in 0..8u32 {
        let tmp = parent.join(format!(".pigeon-antigravity-{pid}-{nanos}-{attempt}.tmp"));
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&tmp) {
            Ok(mut file) => {
                if io::Write::write_all(&mut file, &bytes).is_err()
                    || std::fs::rename(&tmp, &path).is_err()
                {
                    let _ = std::fs::remove_file(&tmp);
                }
                return;
            }
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(_) => return,
        }
    }
}

fn load_antigravity_state(artifact_dir: Option<&Path>, conversation_id: &str) -> Option<AntigravityState> {
    let path = antigravity_state_path(artifact_dir, conversation_id)?;
    let bytes = std::fs::read(path).ok()?;
    serde_json::from_slice(&bytes).ok()
}

/// Byte offset of the end of the last complete `\n`-terminated line (scanning backwards from EOF).
fn complete_line_len(path: Option<&Path>) -> u64 {
    let Some(mut file) = path.and_then(|p| File::open(p).ok()) else {
        return 0;
    };
    let Ok(len) = file.metadata().map(|m| m.len()) else {
        return 0;
    };
    if len == 0 {
        return 0;
    }
    let mut pos = len;
    let mut buf = [0u8; 4096];
    while pos > 0 {
        let start = pos.saturating_sub(buf.len() as u64);
        let chunk = (pos - start) as usize;
        if file.seek(SeekFrom::Start(start)).is_err() || file.read_exact(&mut buf[..chunk]).is_err() {
            return 0;
        }
        if let Some(idx) = buf[..chunk].iter().rposition(|&byte| byte == b'\n') {
            return start + idx as u64 + 1;
        }
        pos = start;
    }
    0
}

fn shell_single_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\\''"))
}

fn inject_system_message(text: &str) -> String {
    if text.is_empty() {
        return "{}".to_string();
    }
    serde_json::json!({
        "injectSteps": [{
            "systemMessage": {
                "systemMessage": text
            }
        }]
    })
    .to_string()
}

/// Cheap pre-store gate for `SessionStart` so unattended/subagent runs never touch `~/.pigeon`.
pub fn antigravity_start_should_run(start: &AntigravityStart) -> bool {
    start.hook_event_name == "SessionStart"
        && !is_subagent(&start.conversation_id, &start.root_conversation_id)
        && antigravity_attended()
}

/// Cheap pre-store gate for `PreInvocation` so tool-call rounds and untracked sessions never touch `~/.pigeon`.
pub fn antigravity_pre_invocation_should_run(input: &AntigravityPreInvocation) -> bool {
    input.hook_event_name == "PreInvocation"
        && input.invocation_num == 0
        && !input.conversation_id.is_empty()
        && !is_subagent(&input.conversation_id, &input.root_conversation_id)
        && antigravity_state_path(input.artifact_directory_path.as_deref(), &input.conversation_id)
            .is_some_and(|path| path.is_file())
        && antigravity_attended()
}

/// Output for Antigravity's `SessionStart` hook (strict camelCase protojson).
pub fn antigravity_start(store: &Store, start: &AntigravityStart, now: Timestamp) -> Result<String, Error> {
    if !antigravity_start_should_run(start) {
        return Ok("{}".to_string());
    }
    let ask = store.settings().is_ok_and(|settings| settings.antigravity_ask);
    let (mut own, mut others) = (Vec::new(), Vec::new());
    let threads = store.threads(now).unwrap_or_default();
    let never_read = antigravity_never_read(
        &threads,
        &start.conversation_id,
        start.transcript_path.as_deref(),
    );
    let wait_prefix = if start.conversation_id.is_empty() {
        "~/.local/bin/pigeon".to_string()
    } else {
        format!(
            "~/.local/bin/pigeon --session-id {}",
            shell_single_quote(&format!("agy:{}", start.conversation_id))
        )
    };
    for thread in threads.iter().rev() {
        let p = format!("P{}", thread.number);
        let about = about(thread);
        if !thread.state.is_open() {
            if never_read.contains(&thread.number) {
                own.push(format!("{about}: answered, but the answer never reached you: ~/.local/bin/pigeon show {p}"));
            }
            continue;
        }
        let asked_it = matches_antigravity_session(
            thread.question.session_id.as_deref(),
            &start.conversation_id,
        );
        let listener = if thread.listening { store.listener(thread.number) } else { None };
        let listener = listener.and_then(|who| Session::from_text(&who));
        let listening = thread.listening && listener.is_none_or(|listener| !listener.is_over());
        if listening && asked_it {
            own.push(format!("{about}: a `pigeon wait` runs for it and may take the answer. Look with: ~/.local/bin/pigeon show {p}"));
        } else if !listening && asked_it {
            own.push(format!("{about}: nothing waits for the answer any more. Run in the background: {wait_prefix} wait {p}"));
        } else if !listening && is_in_antigravity_workspace(thread, &start.cwd, &start.workspace_paths) {
            others.push(from_others(thread));
        }
    }
    if ask {
        save_antigravity_state(
            start.artifact_directory_path.as_deref(),
            &AntigravityState {
                conversation_id: start.conversation_id.clone(),
                transcript_offset: complete_line_len(start.transcript_path.as_deref()),
            },
        );
    }
    let mut out = if ask { ASK_ANTIGRAVITY.to_string() } else { String::new() };
    list(&mut out, "Open questions of this conversation in Pigeon:", &own);
    let takeover = format!(
        "Questions in Pigeon from other sessions in this folder. Ignore them, unless you take over that work. Then: {wait_prefix} answers --work <work>"
    );
    list(&mut out, &takeover, &others);
    Ok(inject_system_message(&out))
}

/// Re-injects the Pigeon instruction once after compaction on the next user turn (`invocationNum == 0`).
pub fn antigravity_pre_invocation(store: &Store, input: &AntigravityPreInvocation) -> Result<String, Error> {
    if !antigravity_pre_invocation_should_run(input) {
        return Ok("{}".to_string());
    }
    if !store.settings().is_ok_and(|settings| settings.antigravity_ask) {
        return Ok("{}".to_string());
    }
    let Some(mut state) = load_antigravity_state(input.artifact_directory_path.as_deref(), &input.conversation_id) else {
        return Ok("{}".to_string());
    };
    if state.conversation_id != input.conversation_id {
        return Ok("{}".to_string());
    }
    let Some(path) = input.transcript_path.as_deref() else {
        return Ok("{}".to_string());
    };
    let Ok(mut file) = File::open(path) else {
        return Ok("{}".to_string());
    };
    let len = file.metadata().map_or(0, |m| m.len());
    let mut dirty = false;
    if len < state.transcript_offset {
        state.transcript_offset = 0;
        dirty = true;
    }
    if len == state.transcript_offset {
        if dirty {
            save_antigravity_state(input.artifact_directory_path.as_deref(), &state);
        }
        return Ok("{}".to_string());
    }
    if file.seek(SeekFrom::Start(state.transcript_offset)).is_err() {
        return Ok("{}".to_string());
    }
    let mut reader = BufReader::new(file);
    let mut offset = state.transcript_offset;
    let mut compacted = false;
    let mut buf = Vec::new();
    loop {
        buf.clear();
        match reader.read_until(b'\n', &mut buf) {
            Ok(0) | Err(_) => break,
            Ok(_) if !buf.ends_with(b"\n") => {
                // Incomplete line mid-write: leave offset before it so the next turn re-reads it whole.
                break;
            }
            Ok(n) => {
                offset += n as u64;
                if !compacted && let Ok(line) = std::str::from_utf8(&buf) && is_compaction_line(line) {
                    compacted = true;
                }
            }
        }
    }
    if offset != state.transcript_offset || dirty {
        state.transcript_offset = offset;
        save_antigravity_state(input.artifact_directory_path.as_deref(), &state);
    }
    if compacted {
        Ok(inject_system_message(ASK_ANTIGRAVITY))
    } else {
        Ok("{}".to_string())
    }
}

#[derive(Deserialize)]
struct TranscriptKind<'a> {
    #[serde(default, rename = "type", borrow)]
    kind: Option<Cow<'a, str>>,
}

fn is_compaction_line(line: &str) -> bool {
    let Ok(entry) = serde_json::from_str::<TranscriptKind<'_>>(line) else {
        return false;
    };
    entry.kind.as_deref().is_some_and(|kind| {
        let upper = kind.to_ascii_uppercase();
        upper.contains("COMPACT") || upper.contains("CHECKPOINT") || upper.contains("CONVERSATION_SUMMARY")
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn complete_line_len_scans_backwards_across_chunks() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("transcript.jsonl");

        std::fs::write(&file, "").unwrap();
        assert_eq!(complete_line_len(Some(&file)), 0);

        std::fs::write(&file, "no newline yet").unwrap();
        assert_eq!(complete_line_len(Some(&file)), 0);

        std::fs::write(&file, "line1\nline2\n").unwrap();
        assert_eq!(complete_line_len(Some(&file)), 12);

        std::fs::write(&file, "line1\npartial").unwrap();
        assert_eq!(complete_line_len(Some(&file)), 6);

        // Partial tail longer than one 4096-byte chunk.
        let mut handle = File::create(&file).unwrap();
        handle.write_all(b"first\n").unwrap();
        handle.write_all(&vec![b'x'; 5000]).unwrap();
        assert_eq!(complete_line_len(Some(&file)), 6);
    }

    #[test]
    fn antigravity_state_path_requires_absolute_artifact_dir() {
        assert!(antigravity_state_path(Some(Path::new("relative/dir")), "conv-1").is_none());
        assert!(antigravity_state_path(Some(Path::new("/tmp/brain/conv-1")), "conv-1").is_some());
    }
}
