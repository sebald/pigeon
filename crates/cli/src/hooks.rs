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

    /// Also `P=pigeon; $P ask` and the like, which the other hook doesn't see.
    fn may_ask(&self) -> bool {
        self.command.contains("pigeon") && self.command.split(|char: char| !char.is_alphanumeric()).any(|word| word == "ask")
    }

    /// Like in the skill: the question stands in the command, in single quotes, so [`check`] has seen
    /// every word of it. Not one from a file or a variable.
    fn shows_the_question(&self) -> bool {
        let Some(rest) = self.command.trim_start().strip_prefix("pigeon ask - ") else { return false };
        let rest = match rest.trim_start().strip_prefix("--reply-to ") {
            Some(rest) => rest.trim_start().split_once(' ').map_or("", |(_, rest)| rest),
            None => rest,
        };
        ["<<< '", "<<<'", "<<'", "<< '"].iter().any(|start| rest.trim_start().starts_with(start)) && !rest.contains(r#"'"$"#)
    }

    /// `ask` prints the number on a line of its own.
    fn numbers(&self) -> Vec<u32> {
        self.printed.lines().filter_map(number_in).collect()
    }

    /// Anything else has to be read before the turn ends, like a text to compare.
    fn printed_nothing_else(&self) -> bool {
        self.printed.lines().all(|line| number_in(line).is_some())
    }
}

fn number_in(line: &str) -> Option<u32> {
    line.trim_end().strip_prefix('P')?.parse().ok()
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
    let has = |word: &[u8]| json.windows(word.len()).any(|part| part == word);
    Ok((has(b"pigeon") && has(b"ask")).then_some(json))
}

/// Ends the turn if the session only asked and can't go on without the answers. Says so if nothing
/// waits for a question, whatever the reason: then the session has to.
pub fn after_step(store: &Store, json: &[u8]) -> Result<String, Error> {
    let step: Step = serde_json::from_slice(json).map_err(io::Error::from)?;
    let mut lines = Vec::new();
    // What the session has to know before it goes on.
    let mut to_read = Vec::new();
    // Something else in the same step: nobody has read yet what came out of it, and Claude Code
    // doesn't say here whether it failed.
    let mut only_asked = step.agent_id.is_none();
    // One is enough: it says that nothing useful is left once everything was asked.
    let mut blocked = false;
    let start = Instant::now();
    let mut may_have_asked = false;
    let mut told = Vec::new();
    for call in &step.tool_calls {
        if let Some(ran) = call.ran().filter(Ran::may_ask) {
            may_have_asked = true;
            if !ran.shows_the_question() && !has_to_wait_itself(&ran.printed) {
                let threads = ran.numbers().into_iter().filter_map(|number| store.thread(number, Timestamp::now()).ok());
                let own = threads.filter(|thread| thread.question.session_id.as_deref() == Some(&step.session_id));
                to_read.extend(own.map(|thread| crate::texts_to_compare(&thread.question)).filter(|texts| !texts.is_empty()));
            }
        }
        let Some(ran) = call.ran().filter(Ran::asks) else {
            only_asked &= call.waits_in_the_background();
            continue;
        };
        let numbers = ran.numbers();
        let itself = has_to_wait_itself(&ran.printed);
        only_asked &= numbers.len() == 1 && !itself && ran.command.trim_start().starts_with("pigeon ask ") && ran.printed_nothing_else();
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
            if itself {
                told.push(number);
            }
        }
    }
    // Not only those whose number was printed. A subagent knows only its own.
    let own = |thread: &pigeon_store::Thread| {
        thread.state.is_open() && !thread.listening && thread.question.session_id.as_deref() == Some(&step.session_id)
    };
    if may_have_asked {
        for thread in store.threads(Timestamp::now())?.iter().filter(|thread| own(thread) && !told.contains(&thread.number)) {
            let printed = || step.tool_calls.iter().filter_map(Call::ran).any(|ran| ran.numbers().contains(&thread.number));
            if (step.agent_id.is_none() || printed()) && !is_taken_care_of(store, thread.number, start) {
                to_read.push(wait_yourself(thread.number));
            }
        }
    }
    Ok(if !to_read.is_empty() {
        json!({ "hookSpecificOutput": { "hookEventName": "PostToolBatch", "additionalContext": to_read.concat() } }).to_string()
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
    let Some(near) = changed_by_the_shell(command) else { return String::new() };
    let reason = format!("Nothing was sent. The shell would drop an apostrophe or change the text near \"{near}\". Put the JSON in single quotes, write every apostrophe in it as \\u0027 and send it again.");
    json!({ "hookSpecificOutput": { "hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason } }).to_string()
}

/// The words around the first place where the shell would change the JSON: an apostrophe that ends
/// it in the middle, or `$5` where the shell puts something in.
fn changed_by_the_shell(command: &str) -> Option<String> {
    let chars: Vec<char> = command.chars().collect();
    let at = |i: usize| chars.get(i).copied();
    let near = |i: usize| Some(chars[i.saturating_sub(12)..(i + 13).min(chars.len())].iter().collect());
    let mut i = 0;
    let mut in_double = false;
    // The word so far holds JSON, also if it is put together from several quoted pieces.
    let mut json = false;
    // All of it in double quotes. In `'…"'"$NAME"'"…'` the variable is meant.
    let mut json_in_double = false;
    let mut here_documents = Vec::new();
    while let Some(char) = at(i) {
        match char {
            '\\' => i += 1,
            '<' if at(i + 1) == Some('<') && at(i + 2) == Some('<') => i += 2,
            '<' if at(i + 1) == Some('<') => {
                let (end, after) = here_document(&chars, i + 2);
                here_documents.push((end, chars[i + 2..after].iter().any(|char| r#"'"\"#.contains(*char))));
                // In double quotes it may be only text, then the closing one still counts.
                i = if in_double { i + 1 } else { after - 1 };
            }
            // In a here document the shell leaves apostrophes alone.
            '\n' => {
                json &= in_double;
                for (end, quoted) in here_documents.drain(..) {
                    let Some(after) = after_here_document(&chars, i, &end) else { continue };
                    // Without quotes around its name the shell still puts things in.
                    let changed = |at: &usize| chars[*at - 1] != '\\' && (chars[*at] == '`' || "$\\".contains(chars[*at]) && (chars[*at + 1] == '\\' || chars[*at] == '$' && puts_in(chars[*at + 1])));
                    if let Some(changed) = (i + 1..after).find(|at| !quoted && changed(at)) {
                        return near(changed);
                    }
                    i = after;
                }
            }
            '"' => {
                in_double = !in_double;
                json_in_double = false;
            }
            '{' if in_double => json_in_double = true,
            '`' if in_double => return near(i),
            '$' if in_double && at(i + 1).is_some_and(|next| next.is_ascii_digit() || json_in_double && puts_in(next)) => return near(i),
            _ if in_double => {}
            '#' if i == 0 || at(i - 1).is_some_and(|before| before.is_whitespace() || ";&|(".contains(before)) => {
                while at(i + 1).is_some_and(|next| next != '\n') {
                    i += 1;
                }
            }
            '\'' => {
                let start = i;
                i += 1;
                while at(i).is_some_and(|char| char != '\'') {
                    i += 1;
                }
                json |= chars[start..i.min(chars.len())].contains(&'{');
                let goes_on = match at(i + 1) {
                    None => false,
                    // `'\''` and `'"'"'` are how a shell writes one, `'"$NAME"'` puts something in.
                    Some('\\') => json && at(i + 2) != Some('\''),
                    Some('"') => json && at(i + 2) != Some('$') && !(at(i + 2) == Some('\'') && at(i + 3) == Some('"')),
                    Some(next) if json => !next.is_whitespace() && !";|&)<>".contains(next),
                    Some(next) => next.is_alphanumeric(),
                };
                if goes_on {
                    return near(i);
                }
            }
            _ if char.is_whitespace() => json = false,
            _ => {}
        }
        i += 1;
    }
    None
}

/// Whether the shell replaces a `$` before this.
fn puts_in(next: char) -> bool {
    next.is_alphanumeric() || "_({".contains(next)
}

/// The word that ends a here document, and where the command goes on.
fn here_document(chars: &[char], mut i: usize) -> (String, usize) {
    while chars.get(i).is_some_and(|char| "- \t".contains(*char)) {
        i += 1;
    }
    let start = i;
    while chars.get(i).is_some_and(|char| !char.is_whitespace() && !";|&)<>".contains(*char)) {
        i += 1;
    }
    (chars[start..i].iter().filter(|char| !r#"'"\"#.contains(**char)).collect(), i)
}

/// The end of its last line, or nothing if it has none: then it wasn't one.
fn after_here_document(chars: &[char], newline: usize, end: &str) -> Option<usize> {
    let mut start = newline + 1;
    while start < chars.len() {
        let length = chars[start..].iter().position(|char| *char == '\n').unwrap_or(chars.len() - start);
        if chars[start..start + length].iter().collect::<String>().trim_start_matches('\t') == end {
            return Some(start + length - 1);
        }
        start += length + 1;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_an_apostrophe_the_shell_would_drop() {
        let near = changed_by_the_shell(r#"pigeon ask - <<< '{"text":"It is rock'n'roll."}'"#).unwrap();
        assert!(near.contains("rock'n'roll"), "{near}");
        assert!(changed_by_the_shell(r#"pigeon ask - <<< '{"title":"Don't say it's fine"}'"#).is_some());
    }

    #[test]
    fn finds_it_also_where_it_hides() {
        for lost in [
            r#"pigeon ask - <<< '{"facts":[["Who","Hans'"],["Also","Lars'"]]}'"#,
            r#"pigeon ask - <<< '{"options":[{"button":"Players'"},{"button":"Dogs'"}]}'"#,
            r#"pigeon ask - <<< '{"title":"today'\''s","facts":[["Who","Hans'"],["Also","Lars'"]]}'"#,
            r#"pigeon ask - <<< '{"text":"a << b, rock'n'roll"}'"#,
            "cat <<'EOF' > a\nit's\nEOF\npigeon ask - <<< '{\"text\":\"rock'n'roll\"}'",
            "# it's here\npigeon ask - <<< '{\"text\":\"rock'n'roll\"}'",
            r#"jq -n --arg t 'rock'n'roll' '{title:$t}' | pigeon ask -"#,
            r#"pigeon ask - <<< "{\"title\":\"It costs $5\"}""#,
            r#"pigeon ask - <<< "{\"title\":\"In $HOME?\"}""#,
            r#"pigeon update P4 - --change "It costs $5" <<< '{"title":"Hm?"}'"#,
            r#"pigeon update P4 - --change "Use `a`" <<< '{"title":"Hm?"}'"#,
            "pigeon ask - <<EOF\n{\"title\":\"It costs $5\"}\nEOF",
            "pigeon ask - <<EOF\n{\"title\":\"In C:\\\\\\\\tmp\"}\nEOF",
        ] {
            assert!(changed_by_the_shell(lost).is_some(), "{lost}");
        }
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
            "pigeon ask - <<'EOF'\n{\"title\":\"It costs $5, `so`\"}\nEOF",
            "pigeon ask - <<EOF\n{\"title\":\"It costs \\$5, or 5 $\"}\nEOF",
            "pigeon ask - <<< \"$(cat <<'EOF'\n{\"title\":\"Don't or won't?\"}\nEOF\n)\"",
            "# it's here\npigeon ask - <<< '{\"title\":\"a << b\"}'",
            r#"pigeon ask - <<< '{"title":"'"$NAME"'"}'"#,
            r#"pigeon ask - <<< "{\"title\":\"It costs \$5\"}""#,
        ] {
            assert_eq!(changed_by_the_shell(fine), None, "{fine}");
        }
    }

    #[test]
    fn knows_when_nobody_has_seen_the_words() {
        let shows = |command: &str| Ran { command, printed: String::new() }.shows_the_question();
        assert!(shows("pigeon ask - <<< '{}'") && shows("pigeon ask - --reply-to P4 <<< '{}'") && shows("pigeon ask - <<'EOF'\n{}\nEOF"));
        for hidden in ["pigeon ask q.json", "pigeon ask - < q.json", "cat q.json | pigeon ask -", r#"pigeon ask - <<< "$(cat q.json)""#,
            r#"pigeon ask - <<< '{"text":"'"$T"'"}'"#, "pigeon  ask - <<< '{}'"] {
            assert!(!shows(hidden), "{hidden}");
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
