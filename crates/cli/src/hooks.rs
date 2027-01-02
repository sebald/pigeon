//! The hooks of the Claude plugin around `pigeon ask`: the answer wakes the session by itself, and a
//! step that only asked ends the turn. So asking costs one step of the session and waiting none.
//!
//! `ask` decides who waits and says so: either it prints only the number, then the hook waits, or also
//! [`wait_yourself`], then the session does. Never both, and never nobody.

use std::io::{self, Read};
use std::time::{Duration, Instant};

use pigeon_store::{Error, State, Store, Timestamp};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::session::Session;

/// Set for `session-start` by a plugin that has these hooks. An older plugin may run a newer command.
const PLUGIN_WAKES: &str = "PIGEON_PLUGIN_WAKES";

/// Names the process of the session that has the hooks, for its commands. What a session starts
/// inherits it, and may have no hooks: then the process is another one.
const HOOKS: &str = "PIGEON_HOOKS";

/// The first Claude Code this was tried with. One that doesn't know `asyncRewake` would stand still
/// until the answer comes.
const TRIED_WITH: [u32; 3] = [2, 1, 358];

/// So long a step that asked waits for the other hook to start.
const LONGEST_START: Duration = Duration::from_secs(1);

/// Whether this Claude Code can wake a session by a hook.
pub fn can_wake() -> bool {
    std::env::var("CLAUDE_CODE_ENTRYPOINT").as_deref() == Ok("cli")
        && crate::start::somebody_is_there()
        && claude_version().is_some_and(|version| version >= TRIED_WITH)
}

/// From where its program lies, or from what it tells every command.
fn claude_version() -> Option<[u32; 3]> {
    let path = Session::current().and_then(|session| session.program());
    path.and_then(|path| path.iter().find_map(|part| version(part.to_str()?, '.')))
        .or_else(|| version(std::env::var("AI_AGENT").ok()?.strip_prefix("claude-code_")?.split('_').next()?, '-'))
}

fn version(text: &str, between: char) -> Option<[u32; 3]> {
    text.split(between).map(|part| part.parse().ok()).collect::<Option<Vec<u32>>>()?.try_into().ok()
}

/// Tells the commands of this session that the hooks are there.
pub fn announce() -> io::Result<()> {
    if std::env::var_os(PLUGIN_WAKES).is_none() || !can_wake() {
        return Ok(());
    }
    let Some(session) = Session::current() else { return Ok(()) };
    crate::start::add_to_environment(&format!("export {HOOKS}={session}\n"))
}

pub fn are_there() -> bool {
    std::env::var(HOOKS).is_ok_and(|named| Session::current().is_some_and(|session| session.to_string() == named))
}

pub fn wait_yourself(number: u32) -> String {
    format!("Nothing waits for the answer yet. Run in the background, unless you sent `pigeon wait new` with it: pigeon wait P{number}\n")
}

fn has_to_wait_itself(printed: &str) -> bool {
    printed.contains("Nothing waits for the answer yet.")
}

/// A command of the session, and what it printed.
struct Ran<'a> {
    command: &'a str,
    printed: String,
}

impl Ran<'_> {
    fn asks(&self) -> bool {
        self.command.contains("pigeon ask ")
    }

    /// `ask` prints the number on a line of its own.
    fn numbers(&self) -> Vec<u32> {
        self.printed.lines().filter_map(|line| line.trim_end().strip_prefix('P')?.parse().ok()).collect()
    }
}

/// What Claude Code writes to the hook after a command.
#[derive(Deserialize)]
pub struct Used {
    pub session_id: String,
    agent_id: Option<String>,
    #[serde(default)]
    tool_input: Value,
    #[serde(default)]
    tool_response: Value,
}

/// What a hook has to wait for.
pub enum Asked {
    Nothing,
    /// The number wasn't printed, for example because `ask` ran in the background.
    Unknown,
    Question(u32),
}

impl Used {
    pub fn asked(&self, store: &Store) -> Asked {
        let part = |name: &str| self.tool_response[name].as_str().unwrap_or_default();
        let ran = Ran { command: self.tool_input["command"].as_str().unwrap_or_default(), printed: format!("{}\n{}", part("stdout"), part("stderr")) };
        if !ran.asks() || has_to_wait_itself(&ran.printed) {
            return Asked::Nothing;
        }
        let numbers = ran.numbers();
        match numbers.iter().find(|number| is_open_question_of(store, **number, &self.session_id)) {
            Some(number) => Asked::Question(*number),
            None if numbers.is_empty() => Asked::Unknown,
            None => Asked::Nothing,
        }
    }

    /// The main conversation gets the answer, and only the subagent knows the question.
    pub fn is_subagent(&self) -> bool {
        self.agent_id.is_some()
    }
}

fn is_open_question_of(store: &Store, number: u32, session_id: &str) -> bool {
    store
        .thread(number, Timestamp::now())
        .is_ok_and(|thread| thread.state.is_open() && thread.question.session_id.as_deref() == Some(session_id))
}

/// Everything a session did in one step.
#[derive(Deserialize)]
struct Step {
    session_id: String,
    agent_id: Option<String>,
    tool_calls: Vec<Call>,
}

#[derive(Deserialize)]
struct Call {
    tool_name: String,
    #[serde(default)]
    tool_input: Value,
    #[serde(default)]
    tool_response: Value,
}

impl Call {
    fn ran(&self) -> Option<Ran<'_>> {
        let command = self.tool_input["command"].as_str().filter(|_| self.tool_name == "Bash")?;
        let printed = match &self.tool_response {
            Value::String(text) => text.clone(),
            Value::Array(blocks) => blocks.iter().filter_map(|block| block["text"].as_str()).collect::<Vec<_>>().join("\n"),
            _ => String::new(),
        };
        Some(Ran { command, printed })
    }

    fn waits_in_the_background(&self) -> bool {
        self.ran().is_some_and(|ran| ran.command.trim_start().starts_with("pigeon wait ")) && self.tool_input["run_in_background"] == true
    }
}

/// Runs after every step of every session, so nearly always it has to be done after this look.
pub fn read_step(mut from: impl Read) -> io::Result<Option<Vec<u8>>> {
    let mut json = Vec::new();
    from.read_to_end(&mut json)?;
    let asks = b"pigeon ask ";
    Ok(json.windows(asks.len()).any(|part| part == asks).then_some(json))
}

/// Ends the turn if the session only asked and can't go on without the answers. Says so if nothing
/// waits for a question, whatever the reason: then the session has to.
pub fn after_step(store: &Store, json: &[u8]) -> Result<String, Error> {
    let step: Step = serde_json::from_slice(json).map_err(io::Error::from)?;
    let mut lines = Vec::new();
    let mut forgotten = Vec::new();
    // Something else in the same step: nobody has read yet what came out of it, and Claude Code
    // doesn't say here whether it failed.
    let mut only_asked = step.agent_id.is_none();
    // One is enough: it says that nothing useful is left once everything was asked.
    let mut blocked = false;
    let start = Instant::now();
    for call in &step.tool_calls {
        let Some(ran) = call.ran().filter(Ran::asks) else {
            only_asked &= call.waits_in_the_background();
            continue;
        };
        let numbers = ran.numbers();
        let itself = has_to_wait_itself(&ran.printed);
        only_asked &= numbers.len() == 1 && !itself && ran.command.trim_start().starts_with("pigeon ask ") && ran.printed.starts_with('P');
        for number in numbers {
            let Ok(thread) = store.thread(number, Timestamp::now()) else {
                only_asked = false;
                continue;
            };
            if thread.question.session_id.as_deref() != Some(&step.session_id) {
                only_asked = false;
                continue;
            }
            blocked |= thread.question.blocked;
            lines.push(format!("P{number} is waiting in Pigeon: {}", thread.question.title));
            if !itself && !is_taken_care_of(store, number, start) {
                forgotten.push(wait_yourself(number));
            }
        }
    }
    Ok(if !forgotten.is_empty() {
        json!({ "hookSpecificOutput": { "hookEventName": "PostToolBatch", "additionalContext": forgotten.concat() } }).to_string()
    } else if only_asked && blocked {
        json!({ "continue": false, "stopReason": lines.join("\n") }).to_string()
    } else {
        String::new()
    })
}

/// The hook that waits starts at the same moment as this one.
fn is_taken_care_of(store: &Store, number: u32, start: Instant) -> bool {
    loop {
        let thread = store.thread(number, Timestamp::now());
        if thread.is_ok_and(|thread| thread.listening || matches!(thread.state, State::Done | State::Withdrawn)) {
            return true;
        }
        if start.elapsed() >= LONGEST_START {
            return false;
        }
        std::thread::sleep(Duration::from_millis(10));
    }
}

/// What a session is about to run.
#[derive(Deserialize)]
pub struct Planned {
    tool_input: Value,
}

/// Refuses a question that would lose an apostrophe on its way through the shell. `ask` can't see
/// that: what arrives is fine, only other words than the session wrote.
pub fn check(planned: &Planned) -> String {
    let command = planned.tool_input["command"].as_str().unwrap_or_default();
    if !["pigeon ask ", "pigeon update "].iter().any(|ours| command.contains(ours)) {
        return String::new();
    }
    let Some(near) = lost_apostrophe(command) else { return String::new() };
    let reason = format!("Nothing was sent. The shell would drop an apostrophe near \"{near}\". Write every one in the JSON as \\u0027 and send it again.");
    json!({ "hookSpecificOutput": { "hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason } }).to_string()
}

/// The words around the first apostrophe that ends the JSON in the middle of a word.
fn lost_apostrophe(command: &str) -> Option<String> {
    // In a here document the shell leaves them alone.
    if command.replace("<<<", "").contains("<<") {
        return None;
    }
    let chars: Vec<char> = command.chars().collect();
    let at = |i: usize| chars.get(i).copied();
    let mut i = 0;
    while let Some(char) = at(i) {
        match char {
            '\\' => i += 1,
            '"' => {
                i += 1;
                while at(i).is_some_and(|char| char != '"') {
                    i += if at(i) == Some('\\') { 2 } else { 1 };
                }
            }
            '\'' => {
                let start = i;
                i += 1;
                while at(i).is_some_and(|char| char != '\'') {
                    i += 1;
                }
                let is_json = chars[start..i.min(chars.len())].contains(&'{');
                // `'\''` and `'"'"'` are how a shell writes one.
                if is_json && at(i + 1).is_some_and(|next| !next.is_whitespace() && !r#"\";|&)<>"#.contains(next)) {
                    return Some(chars[i.saturating_sub(12)..(i + 13).min(chars.len())].iter().collect());
                }
            }
            _ => {}
        }
        i += 1;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_an_apostrophe_the_shell_would_drop() {
        let near = lost_apostrophe(r#"pigeon ask - <<< '{"text":"It is rock'n'roll."}'"#).unwrap();
        assert!(near.contains("rock'n'roll"), "{near}");
        assert!(lost_apostrophe(r#"pigeon ask - <<< '{"title":"Don't say it's fine"}'"#).is_some());
    }

    #[test]
    fn leaves_alone_what_arrives_as_it_was_written() {
        for fine in [
            r#"pigeon ask - <<< '{"title":"Keep today\u0027s?"}'"#,
            r#"pigeon ask - --reply-to P4 <<< '{"title":"A \"b\" <<< c"}' "#,
            r#"pigeon ask - <<< '{"title":"today'\''s"}'"#,
            r#"pigeon ask - <<< '{"title":"today'"'"'s"}'"#,
            r#"pigeon update P4 - --change "It's larger" <<< '{"title":"Hm?"}'"#,
            r#"printf '%s' '{"title":"Hm?"}' | pigeon ask -"#,
            "pigeon ask - <<'EOF'\n{\"title\":\"Don't or won't?\"}\nEOF",
            "pigeon ask question.json",
        ] {
            assert_eq!(lost_apostrophe(fine), None, "{fine}");
        }
    }

    #[test]
    fn reads_a_version() {
        assert_eq!(version("2.1.358", '.'), Some([2, 1, 358]));
        assert_eq!(version("2-2-0", '-'), Some([2, 2, 0]));
        assert_eq!(version("versions", '.'), None);
        assert!([2, 2, 0] > TRIED_WITH && [2, 1, 99] < TRIED_WITH);
    }
}
