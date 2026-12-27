//! Many real processes at once, and some that are killed in the middle. Nothing
//! may be lost, doubled, or delivered after it was taken back.

use std::fs;
use std::io::Read;
use std::path::PathBuf;
use std::process::{Child, Command, Output, Stdio};
use std::thread::{scope, sleep};
use std::time::Duration;

use pigeon_store::*;
use serde_json::json;
use tempfile::TempDir;

struct World {
    temp: TempDir,
    store: Store,
}

impl World {
    fn new() -> World {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::open(temp.path().join("home")).unwrap();
        World { temp, store }
    }

    fn pigeon(&self, args: &[&str]) -> Command {
        let mut command = Command::new(env!("CARGO_BIN_EXE_pigeon"));
        command
            .args(args)
            .env("PIGEON_HOME", self.temp.path().join("home"))
            // Also if a session runs these tests.
            .env_remove("CLAUDE_CODE_SESSION_ID")
            .env_remove("CLAUDE_PID")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command
    }

    fn question(&self, name: &str) -> PathBuf {
        let path = self.temp.path().join(format!("{name}.json"));
        let question = json!({
            "session": name, "project": "Many", "work": name, "title": format!("Is {name} okay?"),
            "context": "One of many.", "blocked": false, "visual": false,
            "options": [{ "id": "yes", "button": "Yes" }, { "id": "no", "button": "No" }],
            "recommend": { "option": "yes", "short": "I'd say yes.", "reason": "It works." }
        });
        fs::write(&path, question.to_string()).unwrap();
        path
    }

    fn ask(&self, name: &str) -> u32 {
        let output = self.pigeon(&["ask", self.question(name).to_str().unwrap()]).output().unwrap();
        printed(&output).trim()[1..].parse().unwrap()
    }

    fn answer(&self, number: u32, note: &str, undo_seconds: u32) -> Result<Thread, AnswerError> {
        let now = Timestamp::now();
        let revision = self.store.thread(number, now).unwrap().revision;
        let option = Some("yes".to_string());
        let input = AnswerInput { number, revision, option, options: None, parts: vec![], note: Some(note.into()) };
        self.store.answer(input, now, undo_seconds)
    }

    fn state(&self, number: u32) -> State {
        self.store.thread(number, Timestamp::now()).unwrap().state
    }
}

fn printed(output: &Output) -> String {
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    String::from_utf8(output.stdout.clone()).unwrap()
}

/// What it printed before it ended or was killed.
fn read(mut child: Child) -> String {
    child.wait().unwrap();
    let mut text = String::new();
    child.stdout.take().unwrap().read_to_string(&mut text).unwrap();
    text
}

#[test]
fn every_session_gets_exactly_its_own_last_answer() {
    let world = World::new();
    let mut numbers: Vec<u32> = scope(|threads| {
        let sessions: Vec<_> = (0..16)
            .map(|i| {
                let world = &world;
                threads.spawn(move || {
                    let name = format!("session-{i}");
                    let number = world.ask(&name);
                    let p = format!("P{number}");
                    let wait = world.pigeon(&["wait", &p]).spawn().unwrap();

                    // The user changes their mind while the session changes the question.
                    world.answer(number, "taken back", 60).unwrap();
                    world.store.undo(number, Timestamp::now()).unwrap();
                    let question = world.question(&name);
                    let update = world.pigeon(&["update", &p, question.to_str().unwrap(), "--change", "Clearer."]).spawn().unwrap();
                    // Whichever comes first: never an answer to a version that wasn't seen.
                    let last = format!("the last word for {name}");
                    while world.answer(number, &last, 1).is_err() {}
                    update.wait_with_output().unwrap();

                    let text = printed(&wait.wait_with_output().unwrap());
                    assert!(text.contains(&last), "{text}");
                    assert!(text.contains(&format!("Is {name} okay?")), "{text}");
                    assert!(!text.contains("taken back"), "{text}");
                    assert_eq!(text.matches("the last word").count(), 1, "{text}");
                    assert_eq!(world.state(number), State::Done);
                    number
                })
            })
            .collect();
        sessions.into_iter().map(|session| session.join().unwrap()).collect()
    });
    numbers.sort_unstable();
    assert_eq!(numbers, (1..=16).collect::<Vec<_>>());
}

#[test]
fn an_undo_at_the_last_moment_and_a_waiting_session_never_both_win() {
    let world = World::new();
    let mut taken_back = 0;
    scope(|threads| {
        let tries: Vec<_> = (0..12)
            .map(|i| {
                let world = &world;
                threads.spawn(move || {
                    let number = world.ask(&format!("race-{i}"));
                    let mut wait = world.pigeon(&["wait", &format!("P{number}")]).spawn().unwrap();
                    let deliver_at = world.answer(number, "in a hurry", 1).unwrap().answer.unwrap().deliver_at;
                    // From 30 ms before to 25 ms after it is delivered.
                    let at = deliver_at.as_millisecond() - 30 + i * 5;
                    while Timestamp::now().as_millisecond() < at {
                        std::hint::spin_loop();
                    }
                    let undone = world.store.undo(number, Timestamp::now()).is_ok();
                    if undone {
                        sleep(Duration::from_millis(1200));
                        assert!(wait.try_wait().unwrap().is_none(), "it still waits");
                        wait.kill().unwrap();
                        assert_eq!(read(wait), "");
                        assert_eq!(world.state(number), State::Waiting);
                    } else {
                        assert!(printed(&wait.wait_with_output().unwrap()).contains("in a hurry"));
                    }
                    undone
                })
            })
            .collect();
        taken_back = tries.into_iter().map(|one| one.join().unwrap()).filter(|undone| *undone).count();
    });
    assert!((1..12).contains(&taken_back), "the test has to hit both sides, not {taken_back} of 12");
}

#[test]
fn an_answer_survives_a_session_that_is_killed_while_it_picks_it_up() {
    let world = World::new();
    for i in 0..60 {
        let number = world.store.ask(check(&world, i), None, Timestamp::now()).unwrap();
        world.answer(number, "worth keeping", 0).unwrap();
        let mut wait = world.pigeon(&["wait", &format!("P{number}")]).spawn().unwrap();
        sleep(Duration::from_micros(i * 250));
        let _ = wait.kill();
        let text = read(wait);
        match world.state(number) {
            // Then the session has all of it.
            State::Done => assert!(text.contains("worth keeping") && text.ends_with('\n'), "{i}: {text:?}"),
            State::Delivered => {
                let again = world.pigeon(&["wait", &format!("P{number}")]).output().unwrap();
                assert!(printed(&again).contains("worth keeping"));
            }
            other => panic!("{i}: {other:?}"),
        }
    }
}

#[test]
fn a_session_that_is_killed_while_it_asks_breaks_nothing() {
    let world = World::new();
    let question = world.question("killed");
    let mut known = 0;
    for i in 0..60 {
        let mut ask = world.pigeon(&["ask", question.to_str().unwrap()]).spawn().unwrap();
        sleep(Duration::from_micros(i * 1000));
        let _ = ask.kill();
        let text = read(ask);
        // What was printed is there. What isn't there was never promised.
        if let Some(number) = text.trim().strip_prefix('P').and_then(|p| p.parse::<u32>().ok()) {
            assert_eq!(world.state(number), State::Waiting);
            known += 1;
        }
    }
    assert!((1..60).contains(&known), "the test has to hit both sides, not {known} of 60");
    let waiting = world.store.inbox(Timestamp::now()).unwrap().waiting;
    assert!(waiting.len() >= known);
    assert!(waiting.iter().all(|thread| thread.question.title == "Is killed okay?"));
    let next = world.ask("after");
    assert!(waiting.iter().all(|thread| thread.number < next), "no number is used twice");
}

fn check(world: &World, i: u64) -> Question {
    let path = world.question(&format!("kill-{i}"));
    check_question(&fs::read_to_string(path).unwrap(), world.temp.path()).unwrap()
}
