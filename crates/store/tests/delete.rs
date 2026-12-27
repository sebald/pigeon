//! Finished questions are deleted after some days. Everything else stays.

mod common;

use std::fs;
use std::os::unix::fs::symlink;
use std::path::PathBuf;
use std::sync::Barrier;
use std::thread::{scope, sleep};
use std::time::Duration;

use common::*;
use pigeon_store::*;
use serde_json::{Value, json};

const DAY: i64 = 24 * 60 * 60;

fn home(world: &World, path: &str) -> PathBuf {
    world.temp.path().join("home").join(path)
}

/// The app has been running for a while, so its clock is trusted.
fn clean(world: &World, now: Timestamp) -> Result<(), Error> {
    fs::write(home(world, "last-cleanup"), now.to_string()).unwrap();
    world.store.delete_finished(now)
}

fn is_there(world: &World, number: u32) -> bool {
    home(world, &format!("questions/{number}")).symlink_metadata().is_ok()
}

fn answer(world: &World, number: u32, revision: u32, now: Timestamp) {
    world.store.answer(pick(number, revision, "A"), now, 0).unwrap();
}

fn finish(world: &World, number: u32, revision: u32, now: Timestamp) {
    answer(world, number, revision, now);
    world.store.mark_picked_up(number, None, now, |_| Ok(())).unwrap();
}

/// Picked up at that moment.
fn done(world: &World, now: Timestamp) -> u32 {
    let number = world.ask(&question(), now);
    finish(world, number, 1, now);
    number
}

fn delete_after(world: &World, days: Option<u32>) {
    world.store.change_settings(|s| s.delete_after_days = days).unwrap();
}

fn with_picture(world: &World) -> Value {
    world.file("a.png", &png(4, 3));
    with(question(), "media", json!([{ "path": "a.png", "alt": "A hat" }]))
}

#[test]
fn a_finished_question_goes_with_all_its_files_after_exactly_14_days() {
    let world = World::new();
    let p = world.ask(&with_picture(&world), at(0));
    let withdrawn = world.ask(&question(), at(0));
    finish(&world, p, 1, at(100));
    world.store.withdraw(withdrawn, "Not needed.", at(100)).unwrap();
    let before = world.store.stamp().unwrap();

    clean(&world, at(100 + 14 * DAY - 1)).unwrap();
    assert!(is_there(&world, p) && is_there(&world, withdrawn));
    assert_eq!(world.store.stamp().unwrap(), before);

    clean(&world, at(100 + 14 * DAY)).unwrap();
    assert!(!is_there(&world, p) && !is_there(&world, withdrawn));
    assert!(!home(&world, "deleted/1").exists());
    assert_eq!(fs::read_dir(home(&world, "deleted/2")).unwrap().count(), 0);
    assert_ne!(world.store.stamp().unwrap(), before, "the app has to notice");
    let error = world.store.thread(p, at(15 * DAY)).unwrap_err();
    assert!(matches!(error, Error::NoSuchQuestion(1)));
}

#[test]
fn the_setting_decides() {
    let world = World::new();
    let p = done(&world, at(0));
    delete_after(&world, None);
    clean(&world, at(9999 * DAY)).unwrap();
    assert!(is_there(&world, p), "never");

    delete_after(&world, Some(30));
    clean(&world, at(30 * DAY - 1)).unwrap();
    assert!(is_there(&world, p));

    let settings = home(&world, "settings.json");
    let good = fs::read(&settings).unwrap();
    fs::write(&settings, "{ oops").unwrap();
    assert!(clean(&world, at(30 * DAY)).is_err());
    assert!(is_there(&world, p), "nobody knows what the user wants");

    fs::write(&settings, good).unwrap();
    clean(&world, at(30 * DAY)).unwrap();
    assert!(!is_there(&world, p));
}

#[test]
fn what_is_not_finished_stays() {
    let world = World::new();
    let waiting = world.ask(&question(), at(0));
    let undoable = world.ask(&question(), at(0));
    world.store.answer(pick(undoable, 1, "A"), at(0), u32::MAX).unwrap();
    let delivered = world.ask(&question(), at(0));
    answer(&world, delivered, 1, at(0));
    let listened = done(&world, at(0));

    let listening = {
        // `pigeon wait` can start before and still run after the answer was picked up.
        let listening = world.store.listen(listened, "", at(0)).unwrap();
        clean(&world, at(99 * DAY)).unwrap();
        listening
    };
    let states = [waiting, undoable, delivered, listened].map(|p| world.state(p, at(99 * DAY)));
    assert_eq!(states, [State::Waiting, State::Answered, State::Delivered, State::Done]);

    drop(listening);
    clean(&world, at(99 * DAY)).unwrap();
    assert!(!is_there(&world, listened));
}

#[test]
fn what_is_not_a_question_of_ours_stays() {
    let world = World::new();
    let damaged = done(&world, at(0));
    let log = fs::read_to_string(world.log(damaged)).unwrap();
    fs::write(world.log(damaged), format!("{log}nonsense\n")).unwrap();

    // A finished question, but outside of Pigeon's folder.
    let moved = done(&world, at(0));
    let outside = world.temp.path().join("outside");
    fs::rename(home(&world, "questions/2"), &outside).unwrap();
    symlink(&outside, home(&world, "questions/2")).unwrap();

    fs::create_dir(home(&world, "questions/9")).unwrap();
    fs::create_dir(home(&world, "questions/notes")).unwrap();
    fs::write(home(&world, "questions/12"), "a file").unwrap();

    clean(&world, at(99 * DAY)).unwrap();
    for name in ["1/log.jsonl", "2", "9", "notes", "12"] {
        assert!(home(&world, "questions").join(name).exists(), "{name}");
    }
    assert!(is_there(&world, moved) && outside.join("log.jsonl").exists());
}

#[test]
fn links_are_never_followed() {
    let world = World::new();
    let p = done(&world, at(0));
    let outside = world.temp.path().join("outside");
    fs::create_dir_all(outside.join("7")).unwrap();
    fs::write(outside.join("7/mine"), "x").unwrap();

    // Not into a folder somewhere else ...
    symlink(&outside, home(&world, "deleted")).unwrap();
    assert!(clean(&world, at(99 * DAY)).is_err());
    assert!(is_there(&world, p));
    fs::remove_file(home(&world, "deleted")).unwrap();

    // ... and not from inside a question.
    symlink(&outside, home(&world, "questions/1/link")).unwrap();
    clean(&world, at(99 * DAY)).unwrap();
    assert!(!is_there(&world, p));
    assert!(outside.join("7/mine").exists());
}

#[test]
fn a_thread_counts_from_its_last_event() {
    let world = World::new();
    let p = done(&world, at(0));
    let again = world.check(&question()).unwrap();
    world.store.ask(again, Some(p), at(10 * DAY)).unwrap();
    clean(&world, at(99 * DAY)).unwrap();
    assert_eq!(world.state(p, at(99 * DAY)), State::Waiting);

    finish(&world, p, 2, at(100 * DAY));
    clean(&world, at(114 * DAY - 1)).unwrap();
    assert!(is_there(&world, p));
    clean(&world, at(114 * DAY)).unwrap();
    assert!(!is_there(&world, p));
}

#[test]
fn what_a_crash_left_over_is_removed_and_never_shown() {
    let world = World::new();
    let [half, whole] = [0, 0].map(|second| done(&world, at(second)));
    fs::create_dir(home(&world, "deleted")).unwrap();
    for number in [half, whole] {
        let name = number.to_string();
        fs::rename(home(&world, "questions").join(&name), home(&world, "deleted").join(&name)).unwrap();
    }
    fs::remove_file(home(&world, "deleted/1/log.jsonl")).unwrap();

    let inbox = world.store.inbox(at(1)).unwrap();
    assert!(inbox.answered.is_empty() && inbox.damaged.is_empty());

    clean(&world, at(1)).unwrap();
    assert!(!home(&world, "deleted/1").exists());
    assert_eq!(fs::read_dir(home(&world, "deleted/2")).unwrap().count(), 0);
}

#[test]
fn one_that_can_not_be_deleted_does_not_stop_the_others() {
    let world = World::new();
    let [first, stuck, last] = [0, 0, 0].map(|second| done(&world, at(second)));
    fs::create_dir(home(&world, "deleted")).unwrap();
    fs::write(home(&world, "deleted/2"), "in the way").unwrap();

    assert!(clean(&world, at(14 * DAY)).is_err());
    assert_eq!([first, stuck, last].map(|p| is_there(&world, p)), [false, true, false]);
    assert_eq!(world.state(stuck, at(14 * DAY)), State::Done);
}

#[test]
fn the_number_of_a_deleted_question_is_never_used_again() {
    let world = World::new();
    let last = [0, 0, 0].map(|second| done(&world, at(second)))[2];
    // More than once, because every run also removes what is left over.
    for _ in 0..2 {
        clean(&world, at(14 * DAY)).unwrap();
        assert!(!is_there(&world, last));
        fs::remove_file(home(&world, "counter")).unwrap_or_default();
    }
    assert_eq!(world.ask(&question(), at(14 * DAY)), last + 1);
}

#[test]
fn a_wrong_clock_deletes_nothing() {
    let world = World::new();
    let p = done(&world, at(0));
    let run = |now| world.store.delete_finished(now).unwrap();

    run(at(0));
    run(at(400 * DAY));
    assert!(is_there(&world, p), "a year ahead, all of a sudden");
    run(at(-400 * DAY));
    run(at(-400 * DAY + 3600));
    assert!(is_there(&world, p), "a year behind");
    run(at(14 * DAY));
    assert!(is_there(&world, p), "right, but it jumped again");
    run(at(14 * DAY + 3600));
    assert!(!is_there(&world, p), "still the same an hour later");
}

#[test]
fn events_from_a_wrong_clock_count_from_the_latest() {
    let world = World::new();
    // Set back a year before the answer was picked up.
    let behind = world.ask(&question(), at(0));
    answer(&world, behind, 1, at(0));
    let then = at(-365 * DAY);
    let log = fs::read_to_string(world.log(behind)).unwrap();
    let line = format!("{{\"at\":\"{then}\",\"type\":\"pickedUp\"}}\n");
    // The state only allows it once the answer is delivered.
    let log = log.replace(&format!("\"deliverAt\":\"{}\"", at(0)), &format!("\"deliverAt\":\"{then}\""));
    fs::write(world.log(behind), log + &line).unwrap();
    assert_eq!(world.state(behind, at(1)), State::Done);
    let ahead = done(&world, at(365 * DAY));

    clean(&world, at(14 * DAY - 1)).unwrap();
    assert!(is_there(&world, behind));
    clean(&world, at(14 * DAY)).unwrap();
    assert!(!is_there(&world, behind));
    assert!(is_there(&world, ahead), "in the future");
}

#[test]
fn asking_again_while_it_is_deleted_wins_or_says_so() {
    let world = World::new();
    let asked = with_picture(&world);
    let now = at(14 * DAY);
    let (mut won, mut lost) = (0, 0);
    for round in 0..80 {
        let p = done(&world, at(0));
        let again = world.check(&asked).unwrap();
        let start = Barrier::new(2);
        let sent = scope(|threads| {
            threads.spawn(|| {
                start.wait();
                clean(&world, now).unwrap();
            });
            start.wait();
            // So that they meet at a different point each time.
            sleep(Duration::from_micros(round % 20 * 500));
            world.store.ask(again, Some(p), now)
        });
        match sent {
            Ok(_) => {
                won += 1;
                let thread = world.store.thread(p, now).unwrap();
                assert_eq!((thread.state, thread.revision), (State::Waiting, 2));
                assert!(exists(&thread.question.media[0].path));
                world.store.withdraw(p, "Next round.", now).unwrap();
            }
            Err(Error::NoSuchQuestion(_)) => {
                lost += 1;
                assert!(!is_there(&world, p), "nothing half is left");
            }
            Err(error) => panic!("{error}"),
        }
    }
    println!("asking won {won} times, deleting {lost} times");
}
