//! What the tests of the command share. Not every one of them needs all of it.
#![allow(dead_code)]

use std::path::Path;
use std::process::{Command, Output, Stdio};
use std::thread::sleep;
use std::time::{Duration, Instant};

/// A command on a home of its own. It belongs to no session, also if one runs these tests.
pub fn command(program: impl AsRef<Path>, home: &Path) -> Command {
    let mut command = Command::new(program.as_ref());
    command
        .env("PIGEON_HOME", home)
        .env_remove("ANTIGRAVITY_CONVERSATION_ID")
        .env_remove("CLAUDE_CODE_SESSION_ID")
        .env_remove("CODEX_THREAD_ID")
        .env_remove("CLAUDE_PID")
        .env_remove("PIGEON_HOOKS")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    command
}

pub fn number(p: &str) -> u32 {
    p[1..].parse().unwrap()
}

pub fn out(output: &Output) -> String {
    assert!(output.status.success(), "{}", problems(output));
    String::from_utf8(output.stdout.clone()).unwrap()
}

pub fn problems(output: &Output) -> String {
    String::from_utf8_lossy(&output.stderr).into_owned()
}

pub fn until(mut done: impl FnMut() -> bool) {
    let start = Instant::now();
    while !done() {
        assert!(start.elapsed() < Duration::from_secs(10), "waited too long");
        sleep(Duration::from_millis(20));
    }
}

/// For `/bin/zsh -c`, then "zsh" and a command: runs it into a pipe that is read until
/// [`stop_reading`], and exits like it. A shell makes the pipe: a command that another test
/// starts at the same moment can keep the reading end of a `Stdio::piped`, because Rust makes
/// the pipe first and private only in a second step.
pub const INTO_A_PIPE: &str = r#"zmodload zsh/zselect; "$@" | { while [ -d "$PIPE" ] && [ ! -e "$PIPE/leave" ]; do zselect -t 2; done; exec <&-; : > "$PIPE/gone"; }; exit $pipestatus[1]"#;

/// Returns once nobody reads any more. `folder` is what `$PIPE` names.
pub fn stop_reading(folder: &Path) {
    std::fs::write(folder.join("leave"), "").unwrap();
    until(|| folder.join("gone").exists());
}
