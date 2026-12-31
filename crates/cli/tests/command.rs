//! The real command, one process per call, like sessions use it.

mod common;

use std::fs;
use std::io::{Read, Write};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};
use std::thread::sleep;
use std::time::{Duration, Instant};

use common::{number, out, problems, until};
use pigeon_store::*;
use serde_json::{Value, json};
use tempfile::TempDir;

struct World {
    temp: TempDir,
    store: Store,
}

impl World {
    fn new() -> World {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::open(temp.path().join("home")).unwrap();
        fs::create_dir_all(temp.path().join("desk/pictures")).unwrap();
        World { temp, store }
    }

    fn desk(&self) -> PathBuf {
        self.temp.path().join("desk")
    }

    fn pigeon(&self, args: &[&str]) -> Command {
        let mut command = common::command(env!("CARGO_BIN_EXE_pigeon"), &self.temp.path().join("home"));
        command.args(args).current_dir(self.desk()).env("CLAUDE_CODE_SESSION_ID", "session-1");
        command
    }

    /// The same as another session, that didn't ask the questions here.
    fn other(&self, args: &[&str]) -> Command {
        let mut command = self.pigeon(args);
        command.env("CLAUDE_CODE_SESSION_ID", "session-2");
        command
    }

    fn run(&self, args: &[&str]) -> Output {
        self.pigeon(args).output().unwrap()
    }

    fn write(&self, name: &str, question: &Value) {
        fs::write(self.desk().join(name), question.to_string()).unwrap();
    }

    /// Asks with the usual question and returns "P1" and so on.
    fn ask(&self) -> String {
        self.write("question.json", &question());
        out(&self.run(&["ask", "question.json"])).trim().to_string()
    }

    /// Starts `pigeon wait` and returns once it listens.
    fn wait(&self, p: &str) -> Child {
        let child = self.pigeon(&["wait", p]).spawn().unwrap();
        until(|| self.thread(p).listening);
        child
    }

    fn thread(&self, p: &str) -> Thread {
        self.store.thread(number(p), Timestamp::now()).unwrap()
    }

    fn answer(&self, p: &str, note: &str, undo_seconds: u32) {
        let input = AnswerInput {
            number: number(p),
            revision: self.thread(p).revision,
            option: Some("A".into()),
            options: None,
            parts: Vec::new(),
            note: Some(note.into()),
        };
        self.store
            .answer(input, Timestamp::now(), undo_seconds)
            .unwrap();
    }
}

fn refused(output: &Output) -> String {
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    problems(output)
}

fn question() -> Value {
    json!({
        "session": "Pip's hat", "project": "Snowfall", "work": "pip-hat",
        "title": "Which hat should Pip get?",
        "context": "You wanted Pip to look fancier.",
        "options": [
            { "id": "A", "button": "Use A", "caption": "Tall" },
            { "id": "B", "button": "Use B" }
        ],
        "recommend": { "option": "B", "short": "I'd take B.", "reason": "It reads well when small." },
        "blocked": true, "visual": false,
        "facts": [["Checks", "All passed"]],
        "pullRequest": "https://github.com/o/r/pull/12",
        "details": "First line\nSecond line"
    })
}

fn picture_question(path: &str) -> Value {
    let mut question = question();
    question["visual"] = json!(true);
    question["options"][0]["media"] = json!({ "path": path, "alt": "Pip with a scarf" });
    question
}

fn png() -> Vec<u8> {
    b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x05\0\0\0\x06\x08\x06\0\0\0\0\0\0\0".to_vec()
}

#[test]
fn wait_wakes_up_another_session_with_the_whole_question() {
    let world = World::new();
    let p = world.ask();
    assert_eq!(p, "P1");
    let mut waiting = world.other(&["wait", &p]).spawn().unwrap();
    until(|| world.thread(&p).listening);
    sleep(Duration::from_millis(700));
    assert!(waiting.try_wait().unwrap().is_none());

    world.answer(&p, "but a bit darker", 1);
    let text = out(&waiting.wait_with_output().unwrap());
    for part in [
        "P1",
        "Which hat should Pip get?",
        "You wanted Pip to look fancier.",
        "Chosen: Use A (option A)",
        "but a bit darker",
        "- A: Use A, Tall",
        "- B: Use B",
        "Recommended by the session: B. I'd take B.",
        "Piece of work: pip-hat",
        "Pip's hat · Snowfall",
        "Checks: All passed",
        "https://github.com/o/r/pull/12",
        "First line\n  Second line",
        "--reply-to P1",
    ] {
        assert!(text.contains(part), "{part:?} is missing in:\n{text}");
    }
    let done = world.thread(&p);
    assert_eq!((done.state, done.listening), (State::Done, false));

    let again = refused(&world.run(&["wait", &p]));
    assert!(again.contains("already been picked up"), "{again}");
}

#[test]
fn wait_gives_the_session_that_asked_only_the_answer() {
    let world = World::new();
    let p = world.ask();
    let waiting = world.wait(&p);
    world.answer(&p, "but a bit darker", 0);
    let text = out(&waiting.wait_with_output().unwrap());
    let expected = "The user answered P1: Which hat should Pip get?\n\nChosen: Use A (option A)\n\
        Note from the user: but a bit darker\nThe whole question, if you no longer know it: pigeon show P1\n";
    assert_eq!(text, expected);
    assert_eq!(world.thread(&p).state, State::Done);

    out(&world.run(&["ask", "question.json", "--reply-to", &p]));
    world.answer(&p, "again", 0);
    let text = out(&world.run(&["wait", &p]));
    assert!(text.starts_with("The user answered P1, version 2: "), "{text}");
    assert!(!text.contains("darker"), "what came before isn't repeated: {text}");
}

#[test]
fn an_undone_answer_does_not_wake_the_session() {
    let world = World::new();
    let p = world.ask();
    let mut waiting = world.wait(&p);
    world.answer(&p, "wrong", 1);
    world.store.undo(number(&p), Timestamp::now()).unwrap();
    sleep(Duration::from_millis(1800));
    assert!(waiting.try_wait().unwrap().is_none());

    world.answer(&p, "right", 0);
    let text = out(&waiting.wait_with_output().unwrap());
    assert!(text.contains("right") && !text.contains("wrong"));
}

/// `wait` looks every half second. The answers here become final right after a look.
#[test]
fn an_answer_is_handed_over_as_soon_as_it_can_not_be_undone() {
    let late = (0..3).map(|_| {
        let world = World::new();
        let p = world.ask();
        let waiting = world.wait(&p);
        sleep(Duration::from_millis(100));
        world.answer(&p, "", 1);
        let deliver_at = world.thread(&p).answer.unwrap().deliver_at;
        out(&waiting.wait_with_output().unwrap());
        Timestamp::now().as_millisecond() - deliver_at.as_millisecond()
    });
    // The best of three, because a busy computer can hold up each of them.
    let best = late.min().unwrap();
    assert!((0..250).contains(&best), "{best} ms late");
}

#[test]
fn a_killed_wait_leaves_the_answer_for_the_next_session() {
    let world = World::new();
    let p = world.ask();
    let mut waiting = world.wait(&p);
    waiting.kill().unwrap();
    waiting.wait().unwrap();
    assert!(!world.thread(&p).listening);

    world.answer(&p, "take it", 0);
    sleep(Duration::from_millis(700));
    assert_eq!(world.thread(&p).state, State::Delivered);

    let other = out(&world.run(&["answers", "--work", "something-else"]));
    assert!(other.contains("No answers are waiting"));
    assert_eq!(world.thread(&p).state, State::Delivered);

    assert!(out(&world.run(&["answers", "--work", "pip-hat"])).contains("take it"));
    assert_eq!(world.thread(&p).state, State::Done);
    let empty = out(&world.run(&["answers", "--work", "pip-hat"]));
    assert!(empty.contains("No answers are waiting"));
}

#[test]
fn an_answer_nobody_could_read_is_not_picked_up() {
    let world = World::new();
    let p = world.ask();
    let mut waiting = world.wait(&p);
    drop(waiting.stdout.take());
    world.answer(&p, "hello?", 0);
    assert!(!waiting.wait().unwrap().success());
    assert_eq!(world.thread(&p).state, State::Delivered);
}

#[test]
fn a_second_wait_is_refused() {
    let world = World::new();
    let p = world.ask();
    let mut first = world.wait(&p);
    let second = refused(&world.run(&["wait", &p]));
    assert!(second.contains("already running"), "{second}");
    assert!(first.try_wait().unwrap().is_none());
    first.kill().unwrap();
    first.wait().unwrap();
}

#[test]
fn wait_ends_when_the_question_is_withdrawn() {
    let world = World::new();
    let p = world.ask();
    let waiting = world.wait(&p);
    out(&world.run(&["withdraw", &p, "--reason", "Found it myself"]));
    let text = refused(&waiting.wait_with_output().unwrap());
    assert!(text.contains("Withdrawn: Found it myself"), "{text}");
}

#[test]
fn twenty_sessions_at_once_get_twenty_numbers() {
    let world = World::new();
    fs::write(world.desk().join("pip.png"), png()).unwrap();
    world.write("question.json", &picture_question("pip.png"));
    let asking: Vec<Child> = (0..20)
        .map(|i| world.pigeon(&["ask", "question.json"]).env("CLAUDE_CODE_SESSION_ID", format!("session-{i}")).spawn().unwrap())
        .collect();
    let mut numbers: Vec<u32> = asking
        .into_iter()
        .map(|child| number(out(&child.wait_with_output().unwrap()).trim()))
        .collect();
    numbers.sort_unstable();
    assert_eq!(numbers, (1..=20).collect::<Vec<_>>());
    assert_eq!(
        world.store.inbox(Timestamp::now()).unwrap().waiting.len(),
        20
    );
}

#[test]
fn pictures_are_relative_to_the_json_file_or_to_the_folder_for_stdin() {
    let world = World::new();
    fs::write(world.desk().join("pictures/pip.png"), png()).unwrap();

    world.write("pictures/question.json", &picture_question("pip.png"));
    out(&world.run(&["ask", "pictures/question.json"]));

    let from_stdin = |path: &str| {
        let mut child = world
            .pigeon(&["ask", "-"])
            .stdin(Stdio::piped())
            .spawn()
            .unwrap();
        let mut question = picture_question(path);
        question["title"] = json!("And from stdin?");
        let question = question.to_string();
        child
            .stdin
            .take()
            .unwrap()
            .write_all(question.as_bytes())
            .unwrap();
        child.wait_with_output().unwrap()
    };
    assert!(refused(&from_stdin("pip.png")).contains("doesn't exist"));
    assert_eq!(out(&from_stdin("pictures/pip.png")), "P2\n");

    let question = world.thread("P1").question;
    assert_eq!(question.session_id.as_deref(), Some("session-1"));
    assert!(question.cwd.unwrap().ends_with("/desk"));
    assert_eq!(question.options[0].media.as_ref().unwrap().height, 6);
}

#[test]
fn a_bad_question_is_refused_with_everything_that_is_wrong() {
    let world = World::new();
    let mut bad = question();
    bad["title"] = json!("");
    bad["blocked"] = json!("yes");
    world.write("question.json", &bad);
    let text = refused(&world.run(&["ask", "question.json"]));
    assert!(
        text.contains("- `title`") && text.contains("- `blocked`"),
        "{text}"
    );
    assert!(world.store.threads(Timestamp::now()).unwrap().is_empty());

    assert!(refused(&world.run(&["ask", "nothing.json"])).contains("Check the path"));
    assert_eq!(world.run(&["wait", "pip"]).status.code(), Some(2));
}

#[test]
fn update_reply_and_show_tell_the_story() {
    let world = World::new();
    let p = world.ask();
    out(&world.run(&["update", &p, "question.json", "--change", "B is shorter"]));
    let text = out(&world.run(&["show", "p1"]));
    assert!(
        text.contains("waiting for the user") && text.contains("B is shorter"),
        "{text}"
    );
    assert_eq!(world.thread(&p).state, State::Waiting);

    world.answer(&p, "smaller", 0);
    let picked_up = out(&world.run(&["wait", &p]));
    assert!(picked_up.contains("smaller"));
    assert_eq!(
        out(&world.run(&["ask", "question.json", "--reply-to", &p])),
        "P1\n"
    );
    let text = out(&world.run(&["show", &p]));
    assert!(text.contains("The user: Use A, \"smaller\""), "{text}");

    let missing = refused(&world.run(&["show", "P99"]));
    assert!(missing.contains("There is no question P99"));
}

/// A slow reader must get all of a long answer.
#[test]
fn a_long_question_is_printed_completely() {
    let world = World::new();
    let mut long = question();
    long["details"] = json!("word ".repeat(40_000) + "the end");
    world.write("question.json", &long);
    out(&world.run(&["ask", "question.json"]));
    world.answer("P1", "ok", 0);
    let mut waiting = world.other(&["wait", "P1"]).spawn().unwrap();
    sleep(Duration::from_millis(300));
    let mut text = String::new();
    waiting
        .stdout
        .take()
        .unwrap()
        .read_to_string(&mut text)
        .unwrap();
    assert!(waiting.wait().unwrap().success());
    assert!(text.contains("the end"));
}

/// The reader sleeps, so the text doesn't fit into the pipe.
#[test]
fn an_answer_nobody_reads_does_not_hold_up_the_others() {
    let world = World::new();
    let mut long = question();
    long["details"] = json!("word ".repeat(40_000));
    world.write("long.json", &long);
    out(&world.run(&["ask", "long.json"]));
    world.answer("P1", "ok", 0);
    let mut stuck = world.other(&["wait", "P1"]).spawn().unwrap();
    sleep(Duration::from_millis(500));

    world.write("question.json", &question());
    let mut other = world.pigeon(&["ask", "question.json"]).spawn().unwrap();
    let start = Instant::now();
    while other.try_wait().unwrap().is_none() && start.elapsed() < Duration::from_secs(5) {
        sleep(Duration::from_millis(20));
    }
    let asked = other.try_wait().unwrap().is_some();
    // Meanwhile nobody else gets the same answer.
    let second = asked.then(|| out(&world.run(&["answers", "--work", "pip-hat"])));
    stuck.kill().unwrap();
    stuck.wait().unwrap();
    other.wait().unwrap();
    assert!(asked, "another session had to wait for the reader");
    assert!(second.unwrap().contains("No answers are waiting"));
    assert_eq!(world.thread("P1").state, State::Delivered);
    assert!(out(&world.run(&["answers", "--work", "pip-hat"])).contains("ok"));
}

#[test]
fn an_answer_that_can_not_be_marked_is_not_printed_and_does_not_stop_the_others() {
    let world = World::new();
    for note in ["first", "second"] {
        let mut question = question();
        question["title"] = json!(note);
        world.write("question.json", &question);
        let p = out(&world.run(&["ask", "question.json"])).trim().to_string();
        world.answer(&p, note, 0);
    }
    let log = world.temp.path().join("home/questions/1/log.jsonl");
    let mode = |mode| fs::set_permissions(&log, fs::Permissions::from_mode(mode)).unwrap();
    mode(0o400);
    let output = world.run(&["answers", "--work", "pip-hat"]);
    let text = String::from_utf8_lossy(&output.stdout).into_owned();
    assert!(!text.contains("first") && text.contains("second"), "{text}");
    assert!(problems(&output).contains("Permission denied"));
    assert_eq!(output.status.code(), Some(1));

    mode(0o600);
    assert!(out(&world.run(&["answers", "--work", "pip-hat"])).contains("first"));
}

#[test]
fn a_clock_that_was_set_back_does_not_keep_the_answer_away() {
    let world = World::new();
    let p = world.ask();
    let mut waiting = world.wait(&p);
    let in_an_hour = Timestamp::from_second(Timestamp::now().as_second() + 3600).unwrap();
    let input = AnswerInput {
        number: number(&p),
        revision: 1,
        option: Some("A".into()),
        options: None,
        parts: Vec::new(),
        note: None,
    };
    world.store.answer(input, in_an_hour, 1).unwrap();
    sleep(Duration::from_millis(700));
    assert!(waiting.try_wait().unwrap().is_none(), "it can still be undone");

    let start = Instant::now();
    while waiting.try_wait().unwrap().is_none() && start.elapsed() < Duration::from_secs(5) {
        sleep(Duration::from_millis(20));
    }
    let _ = waiting.kill();
    assert!(out(&waiting.wait_with_output().unwrap()).contains("Chosen: Use A"));
    assert_eq!(world.thread(&p).state, State::Done);
}

#[test]
fn codex_threads_have_their_own_session_ids() {
    let world = World::new();
    world.write("question.json", &question());
    let output = world.pigeon(&["ask", "question.json"])
        .env_remove("CLAUDE_CODE_SESSION_ID")
        .env("CODEX_THREAD_ID", "session-1")
        .output().unwrap();
    let thread = world.thread(out(&output).trim());
    assert_eq!(thread.question.session_id.as_deref(), Some("codex:session-1"));
}

#[test]
fn codex_start_requires_the_switch_and_skips_unattended_runs() {
    let world = World::new();
    let run = |event: &str, unattended: bool| {
        let mut child = world.pigeon(&["codex-start"])
            .env_remove("CI").env_remove("CODEX_CI")
            .env("PIGEON_UNATTENDED", if unattended { "1" } else { "0" })
            .stdin(Stdio::piped()).spawn().unwrap();
        let _ = child.stdin.take().unwrap().write_all(json!({"hook_event_name":event, "source":"startup"}).to_string().as_bytes());
        out(&child.wait_with_output().unwrap())
    };
    assert!(run("SessionStart", false).is_empty());
    fs::write(world.temp.path().join("home/codex-hook.json"), "{}").unwrap();
    assert!(run("SessionStart", true).is_empty());
    assert!(run("Other", false).is_empty());
    let json: Value = serde_json::from_str(&run("SessionStart", false)).unwrap();
    assert_eq!(json["hookSpecificOutput"]["hookEventName"], "SessionStart");
    let context = json["hookSpecificOutput"]["additionalContext"].as_str().unwrap();
    assert!(context.contains("$pigeon off"));
    assert!(context.contains("keep the turn open"), "{context}");
}

/// What a Codex chat reads when it starts or comes back. Without `CODEX_THREAD_ID`: a hook doesn't get it.
fn codex_hears(world: &World, start: &Value) -> String {
    let mut child = world.pigeon(&["codex-start"])
        .env_remove("CI").env_remove("CODEX_CI").env_remove("CODEX_THREAD_ID").env_remove("CLAUDE_CODE_SESSION_ID")
        .env("PIGEON_UNATTENDED", "0")
        .stdin(Stdio::piped()).spawn().unwrap();
    child.stdin.take().unwrap().write_all(start.to_string().as_bytes()).unwrap();
    let json: Value = serde_json::from_str(&out(&child.wait_with_output().unwrap())).unwrap();
    json["hookSpecificOutput"]["additionalContext"].as_str().unwrap().to_string()
}

#[test]
fn a_codex_chat_that_comes_back_hears_of_its_open_questions() {
    let world = World::new();
    fs::write(world.temp.path().join("home/codex-hook.json"), "{}").unwrap();
    let start = |chat: &str, cwd: &Path| json!({"hook_event_name": "SessionStart", "source": "resume", "session_id": chat, "cwd": cwd, "transcript_path": null});
    let desk = world.desk();
    let here = desk.as_path();
    let nothing_open = codex_hears(&world, &start("pip", here));
    assert!(nothing_open.ends_with("Keep tool approvals in Codex."), "{nothing_open}");

    world.write("question.json", &question());
    let codex = |args: &[&str]| {
        let mut command = world.pigeon(args);
        command.env_remove("CLAUDE_CODE_SESSION_ID").env("CODEX_THREAD_ID", "pip");
        command
    };
    let p = out(&codex(&["ask", "question.json"]).output().unwrap()).trim().to_string();

    let own = codex_hears(&world, &start("pip", here));
    assert!(own.starts_with(&nothing_open), "{own}");
    assert!(own.contains("Open questions of this chat"), "{own}");
    assert!(own.contains(&format!("~/.local/bin/pigeon wait {p}")), "{own}");
    assert!(!own.contains("other sessions"), "{own}");

    // Another chat in the same folder may take it over, one somewhere else hears nothing.
    let other = codex_hears(&world, &start("fox", here));
    assert!(other.contains("from other sessions in this folder") && other.contains("not answered yet"), "{other}");
    assert!(!other.contains("pigeon wait"), "{other}");
    let elsewhere = tempfile::tempdir().unwrap();
    assert_eq!(codex_hears(&world, &start("fox", elsewhere.path())), nothing_open);

    // While something waits, there is no second `wait` to start.
    let mut waiting = codex(&["wait", &p]).stdout(Stdio::piped()).spawn().unwrap();
    until(|| world.thread(&p).listening);
    let waited_for = codex_hears(&world, &start("pip", here));
    assert!(waited_for.contains("a `pigeon wait` runs for it") && !waited_for.contains("pigeon wait P"), "{waited_for}");
    assert_eq!(codex_hears(&world, &start("fox", here)), nothing_open);
    waiting.kill().unwrap();
    waiting.wait().unwrap();

    // An answer that came in the meantime is still to be collected.
    world.answer(&p, "The yellow one", 0);
    assert!(codex_hears(&world, &start("pip", here)).contains(&format!("~/.local/bin/pigeon wait {p}")));
    out(&codex(&["wait", &p]).output().unwrap());
    assert_eq!(codex_hears(&world, &start("pip", here)), nothing_open);
}

#[test]
fn a_codex_chat_hears_how_to_ask_also_if_its_questions_cant_be_read() {
    let world = World::new();
    fs::write(world.temp.path().join("home/codex-hook.json"), "{}").unwrap();
    let without_an_id = codex_hears(&world, &json!({"hook_event_name": "SessionStart"}));
    assert!(without_an_id.contains("$pigeon off"), "{without_an_id}");

    let questions = world.temp.path().join("home/questions");
    fs::remove_dir_all(&questions).unwrap();
    fs::write(&questions, "").unwrap();
    let start = json!({"hook_event_name": "SessionStart", "source": "startup", "session_id": "pip", "cwd": world.desk(), "transcript_path": null});
    assert_eq!(codex_hears(&world, &start), without_an_id);
}

#[test]
fn codex_skill_distinguishes_a_running_command_from_an_answer() {
    let skill = include_str!("../../../codex/SKILL.md");
    for instruction in ["session_id", "write_stdin", "Do not send a final response", "show P42"] {
        assert!(skill.contains(instruction), "Missing Codex wait guidance: {instruction}");
    }
}

#[test]
fn codex_resumes_numbered_waits_after_interruption_and_out_of_order_answers() {
    let world = World::new();
    let codex = |args: &[&str]| {
        let mut cmd = world.pigeon(args);
        cmd.env_remove("CLAUDE_CODE_SESSION_ID").env("CODEX_THREAD_ID", "callouts");
        cmd
    };
    world.write("question.json", &question());
    let ask = || out(&codex(&["ask", "question.json"]).output().unwrap()).trim().to_owned();
    let first = ask();
    let mut other = question();
    other["title"] = json!("Which scarf should Pip get?");
    world.write("question.json", &other);
    let second = ask();
    assert_ne!(first, second);
    let wait = |id: &str| {
        let child = codex(&["wait", id]).spawn().unwrap();
        until(|| world.thread(id).listening);
        child
    };
    let mut interrupted = wait(&first);
    let later = wait(&second);
    world.answer(&second, "second reply", 0);
    until(|| world.thread(&second).state == State::Done);
    assert!(out(&later.wait_with_output().unwrap()).contains("second reply"));
    assert_eq!(world.thread(&first).state, State::Waiting);

    world.answer(&first, "first reply", 1);
    assert!(interrupted.try_wait().unwrap().is_none());
    interrupted.kill().unwrap();
    interrupted.wait().unwrap();
    let provisional = out(&codex(&["show", &first]).output().unwrap());
    assert!(provisional.contains("the user can still undo it"));
    until(|| world.thread(&first).state == State::Delivered);
    let mut resumed = codex(&["wait", &first]).spawn().unwrap();
    until(|| world.thread(&first).state == State::Done);
    // If Codex lost the tool output after pickup, show recovers it without asking again.
    assert!(resumed.wait().unwrap().success());
    let recovered = out(&codex(&["show", &first]).output().unwrap());
    assert!(recovered.contains("answered and picked up") && recovered.contains("first reply"));
    assert!(!recovered.contains("second reply"));
    assert_eq!(world.thread(&first).picked_up.unwrap().session_id.as_deref(), Some("codex:callouts"));
}

#[test]
fn oversized_question_json_is_refused_from_stdin_and_file() {
    let world = World::new();
    let mut big = question();
    big["details"] = json!("x".repeat(600 * 1024));
    let body = big.to_string();
    world.write("big.json", &big);

    let from_file = world.pigeon(&["ask", "big.json"]).output().unwrap();
    assert_eq!(from_file.status.code(), Some(1));
    assert!(problems(&from_file).contains("larger than 512 KB"), "{}", problems(&from_file));

    let mut child = world
        .pigeon(&["ask", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let _ = child.stdin.take().unwrap().write_all(body.as_bytes());
    let from_stdin = child.wait_with_output().unwrap();
    assert_eq!(from_stdin.status.code(), Some(1));
    assert!(problems(&from_stdin).contains("larger than 512 KB"), "{}", problems(&from_stdin));
}

#[test]
fn a_folder_instead_of_the_question_is_named() {
    let world = World::new();
    let output = world.pigeon(&["ask", "."]).output().unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(problems(&output).contains(". can't be read (Is a directory"), "{}", problems(&output));
}

#[test]
fn explicit_session_id_overrides_environment_and_supports_wait_new() {
    let world = World::new();
    world.write("question.json", &question());
    let p = out(
        &world
            .pigeon(&["--session-id", "agy:conv-42", "ask", "question.json"])
            .env("CLAUDE_CODE_SESSION_ID", "stale-claude")
            .env("CODEX_THREAD_ID", "stale-codex")
            .output()
            .unwrap(),
    )
    .trim()
    .to_owned();
    assert_eq!(world.thread(&p).question.session_id.as_deref(), Some("agy:conv-42"));

    let child = world
        .pigeon(&["--session-id", "agy:conv-42", "wait", "new"])
        .env("CLAUDE_CODE_SESSION_ID", "stale-claude")
        .spawn()
        .unwrap();
    until(|| world.thread(&p).listening);
    world.answer(&p, "short reply", 0);
    let reply = out(&child.wait_with_output().unwrap());
    assert!(reply.contains("short reply") && !reply.contains("You wanted Pip to look fancier."), "{reply}");
    assert_eq!(world.thread(&p).picked_up.unwrap().session_id.as_deref(), Some("agy:conv-42"));

    // PIGEON_SESSION_ID overrides CLAUDE_CODE_SESSION_ID/CODEX_THREAD_ID, while --session-id overrides PIGEON_SESSION_ID.
    let p_env = out(
        &world
            .pigeon(&["ask", "question.json"])
            .env("CLAUDE_CODE_SESSION_ID", "claude-id")
            .env("CODEX_THREAD_ID", "codex-id")
            .env("PIGEON_SESSION_ID", "pigeon-env-id")
            .output()
            .unwrap(),
    )
    .trim()
    .to_owned();
    assert_eq!(world.thread(&p_env).question.session_id.as_deref(), Some("pigeon-env-id"));

    let p_flag = out(
        &world
            .pigeon(&["--session-id", "flag-id", "ask", "question.json"])
            .env("PIGEON_SESSION_ID", "pigeon-env-id")
            .output()
            .unwrap(),
    )
    .trim()
    .to_owned();
    assert_eq!(world.thread(&p_flag).question.session_id.as_deref(), Some("flag-id"));
}

#[test]
fn antigravity_start_respects_setting_subagents_unattended_and_reports_open_questions() {
    let world = World::new();
    let artifact_dir = world.temp.path().join("brain/conv-1");
    let transcript = artifact_dir.join("transcript_full.jsonl");
    fs::create_dir_all(&artifact_dir).unwrap();
    fs::write(&transcript, "").unwrap();

    let run = |payload: Value, unattended: bool| -> Value {
        let mut child = world
            .pigeon(&["antigravity-start"])
            .env_remove("CI")
            .env("PIGEON_UNATTENDED", if unattended { "1" } else { "0" })
            .stdin(Stdio::piped())
            .spawn()
            .unwrap();
        let _ = child.stdin.take().unwrap().write_all(payload.to_string().as_bytes());
        serde_json::from_str(&out(&child.wait_with_output().unwrap())).unwrap()
    };

    let base = json!({
        "hookEventName": "SessionStart",
        "conversationId": "conv-1",
        "rootConversationId": "conv-1",
        "cwd": world.desk(),
        "workspacePaths": [world.desk()],
        "transcriptPath": transcript,
        "artifactDirectoryPath": artifact_dir,
    });

    // Setting is off by default and no questions exist.
    assert_eq!(run(base.clone(), false), json!({}));

    // Enable antigravity_ask in store settings.
    world.store.change_settings(|s| s.antigravity_ask = true).unwrap();

    // Subagent (conversationId != rootConversationId) is skipped.
    let mut subagent = base.clone();
    subagent["conversationId"] = json!("sub-1");
    assert_eq!(run(subagent, false), json!({}));

    // Wrong hookEventName is skipped.
    let mut other_event = base.clone();
    other_event["hookEventName"] = json!("Stop");
    assert_eq!(run(other_event, false), json!({}));

    // Unattended run omits the auto-ask instruction.
    assert_eq!(run(base.clone(), true), json!({}));

    // Create one open question for this conversation, one unread picked-up answer, and one from another session here.
    world.write("question.json", &question());
    let own_open = out(&world.pigeon(&["--session-id", "agy:conv-1", "ask", "question.json"]).output().unwrap())
        .trim()
        .to_owned();
    let mut second = question();
    second["title"] = json!("Which scarf?");
    world.write("question.json", &second);
    let own_unread = out(&world.pigeon(&["--session-id", "agy:conv-1", "ask", "question.json"]).output().unwrap())
        .trim()
        .to_owned();
    world.answer(&own_unread, "blue scarf", 0);
    out(&world.pigeon(&["--session-id", "agy:conv-1", "wait", &own_unread]).output().unwrap());

    let mut third = question();
    third["title"] = json!("Which boots?");
    third["work"] = json!("pip-boots");
    world.write("question.json", &third);
    let other_open = out(&world.pigeon(&["--session-id", "other-session", "ask", "question.json"]).output().unwrap())
        .trim()
        .to_owned();

    let res = run(base.clone(), false);
    let msg = res["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(msg.contains("read the `pigeon` skill"), "{msg}");
    assert!(msg.contains("ask_question"), "{msg}");
    assert!(msg.contains(&own_open) && msg.contains("nothing waits for the answer") && msg.contains("--session-id 'agy:conv-1'"), "{msg}");
    assert!(msg.contains(&own_unread) && msg.contains("never reached you"), "{msg}");
    assert!(msg.contains(&other_open) && msg.contains("pip-boots") && msg.contains("--session-id 'agy:conv-1' answers --work <work>"), "{msg}");

    // Multi-root workspacePaths matches questions from another workspace folder even when cwd differs.
    let other_cwd = world.temp.path().join("other-root");
    fs::create_dir_all(&other_cwd).unwrap();
    let mut multi_root = base.clone();
    multi_root["cwd"] = json!(other_cwd);
    multi_root["workspacePaths"] = json!([other_cwd, world.desk()]);
    let multi_res = run(multi_root, false);
    let multi_msg = multi_res["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(multi_msg.contains(&other_open) && multi_msg.contains("pip-boots"), "{multi_msg}");

    // With antigravity_ask turned off, open questions are still reported without ASK_ANTIGRAVITY and without writing state.
    let off_artifact_dir = world.temp.path().join("brain/conv-off");
    fs::create_dir_all(&off_artifact_dir).unwrap();
    world.store.change_settings(|s| s.antigravity_ask = false).unwrap();
    let mut off_payload = base.clone();
    off_payload["artifactDirectoryPath"] = json!(off_artifact_dir);
    let off_res = run(off_payload, false);
    let off_msg = off_res["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(!off_msg.contains("read the `pigeon` skill"), "{off_msg}");
    assert!(off_msg.contains(&own_open) && off_msg.contains(&other_open), "{off_msg}");
    assert!(!off_artifact_dir.join("scratch").exists(), "should not write PreInvocation state when antigravity_ask is off");
    world.store.change_settings(|s| s.antigravity_ask = true).unwrap();

    // Unattended run returns {} even when open questions exist in the workspace.
    assert_eq!(run(base.clone(), true), json!({}));

    // Active listener on own open question reports `pigeon show` instead of `wait`.
    let mut active_wait = world
        .pigeon(&["--session-id", "agy:conv-1", "wait", &own_open])
        .spawn()
        .unwrap();
    until(|| world.thread(&own_open).listening);
    let listening_res = run(base.clone(), false);
    let listening_msg = listening_res["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(listening_msg.contains(&own_open) && listening_msg.contains("a `pigeon wait` runs for it"), "{listening_msg}");
    let _ = active_wait.kill();
    let _ = active_wait.wait();

    // Once the picked-up answer appears in the transcript, it is no longer reported as unread.
    let read_title = answer_title(&world.thread(&own_unread));
    fs::write(&transcript, format!("{{\"type\":\"GENERIC\",\"content\":\"{read_title}blue scarf\"}}\n")).unwrap();
    let after_read = run(base, false);
    let msg_after = after_read["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(!msg_after.contains("never reached you"), "{msg_after}");
}

#[test]
fn antigravity_pre_invocation_reinjects_once_after_compaction() {
    let world = World::new();
    world.store.change_settings(|s| s.antigravity_ask = true).unwrap();
    let artifact_dir = world.temp.path().join("brain/conv-compact");
    let transcript = artifact_dir.join("transcript_full.jsonl");
    fs::create_dir_all(&artifact_dir).unwrap();
    fs::write(&transcript, "{\"type\":\"USER_INPUT\",\"content\":\"hi\"}\n").unwrap();

    let run_hook = |cmd: &str, payload: Value| -> Value {
        let mut child = world
            .pigeon(&[cmd])
            .env_remove("CI")
            .env("PIGEON_UNATTENDED", "0")
            .stdin(Stdio::piped())
            .spawn()
            .unwrap();
        let _ = child.stdin.take().unwrap().write_all(payload.to_string().as_bytes());
        serde_json::from_str(&out(&child.wait_with_output().unwrap())).unwrap()
    };

    let pre = |invocation_num: u64| {
        json!({
            "hookEventName": "PreInvocation",
            "invocationNum": invocation_num,
            "conversationId": "conv-compact",
            "rootConversationId": "conv-compact",
            "transcriptPath": transcript,
            "artifactDirectoryPath": artifact_dir,
        })
    };

    // Before SessionStart recorded state, PreInvocation does not hijack the session.
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));

    // Run SessionStart to seed state.
    let start_res = run_hook(
        "antigravity-start",
        json!({
            "hookEventName": "SessionStart",
            "conversationId": "conv-compact",
            "rootConversationId": "conv-compact",
            "cwd": world.desk(),
            "transcriptPath": transcript,
            "artifactDirectoryPath": artifact_dir,
        }),
    );
    assert!(start_res["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().is_some());

    // Normal turns without compaction produce no re-injection.
    fs::OpenOptions::new().append(true).open(&transcript).unwrap()
        .write_all(b"{\"type\":\"PLANNER_RESPONSE\",\"content\":\"ok\"}\n").unwrap();
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));

    // Append a compaction checkpoint entry.
    fs::OpenOptions::new().append(true).open(&transcript).unwrap()
        .write_all(b"{\"type\":\"CHECKPOINT\",\"content\":\"compacted\"}\n").unwrap();

    // Non-zero invocationNum is always skipped.
    assert_eq!(run_hook("antigravity-pre-invocation", pre(1)), json!({}));

    // Next user turn (invocationNum == 0) re-injects once.
    let reinjected = run_hook("antigravity-pre-invocation", pre(0));
    let msg = reinjected["injectSteps"][0]["systemMessage"]["systemMessage"].as_str().unwrap();
    assert!(msg.contains("pigeon off"), "{msg}");

    // Subsequent turn does not re-inject again.
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));

    // A partial (non-newline-terminated) compaction line is not skipped; once completed, it triggers once.
    fs::OpenOptions::new().append(true).open(&transcript).unwrap()
        .write_all(b"{\"type\":\"COMPACTION\",\"content\":\"half").unwrap();
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));
    fs::OpenOptions::new().append(true).open(&transcript).unwrap()
        .write_all(b"\"}\n").unwrap();
    assert!(
        run_hook("antigravity-pre-invocation", pre(0))["injectSteps"][0]["systemMessage"]["systemMessage"]
            .as_str()
            .is_some()
    );
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));

    // Truncating the transcript to 0 bytes resets the persisted offset so later compaction is detected.
    fs::write(&transcript, "").unwrap();
    assert_eq!(run_hook("antigravity-pre-invocation", pre(0)), json!({}));
    fs::write(&transcript, "{\"type\":\"CHECKPOINT\",\"content\":\"after-truncate\"}\n").unwrap();
    assert!(
        run_hook("antigravity-pre-invocation", pre(0))["injectSteps"][0]["systemMessage"]["systemMessage"]
            .as_str()
            .is_some()
    );

    // Another conversation sharing the same artifactDirectoryPath keeps independent state.
    let transcript_b = artifact_dir.join("transcript_b.jsonl");
    fs::write(&transcript_b, "{\"type\":\"USER_INPUT\"}\n").unwrap();
    let _ = run_hook(
        "antigravity-start",
        json!({
            "hookEventName": "SessionStart",
            "conversationId": "conv-other",
            "rootConversationId": "conv-other",
            "cwd": world.desk(),
            "transcriptPath": transcript_b,
            "artifactDirectoryPath": artifact_dir,
        }),
    );
    fs::OpenOptions::new().append(true).open(&transcript).unwrap()
        .write_all(b"{\"type\":\"CHECKPOINT\",\"content\":\"still-tracked\"}\n").unwrap();
    assert!(
        run_hook("antigravity-pre-invocation", pre(0))["injectSteps"][0]["systemMessage"]["systemMessage"]
            .as_str()
            .is_some()
    );
}

#[test]
fn antigravity_skill_uses_reactive_background_wait_and_forbids_ask_question() {
    let skill = include_str!("../../../antigravity/skills/pigeon/SKILL.md");
    for instruction in ["ask_question", "WaitMsBeforeAsync: 500", "Do not poll", "--session-id", "BypassSandbox"] {
        assert!(skill.contains(instruction), "Missing Antigravity guidance: {instruction}");
    }
    assert!(!skill.contains("write_stdin"));
}
