//! Earlier rounds of a thread: every question with the answer it got.

mod common;

use std::fs;

use common::*;
use pigeon_store::*;

/// Three rounds, word for word as 0.3.0 wrote them: updated before it was answered, undone once,
/// answered in own words, and asked again.
const LOG: &str = include_str!("rounds-0.3.0.jsonl");

fn old_thread(world: &World) -> Thread {
    let p = world.ask(&question(), at(0));
    fs::write(world.log(p), LOG).unwrap();
    world.store.thread(p, at(1000)).unwrap()
}

#[test]
fn an_old_log_is_printed_as_before() {
    let world = World::new();
    let thread = old_thread(&world);
    let folder = world.log(1).with_file_name("media");
    let text = thread_text(&thread).replace(folder.to_str().unwrap(), "MEDIA");
    assert_eq!(text, include_str!("rounds-0.3.0.txt"));
}

#[test]
fn a_round_is_the_question_as_it_was_answered() {
    let world = World::new();
    let thread = old_thread(&world);
    let [second, first] = &thread.rounds[..] else {
        panic!("{:?}", thread.rounds)
    };

    // The updated version with its own pictures, and the answer that stayed.
    assert_eq!(first.question.options[0].caption.as_deref(), Some("tall, darker"));
    let picture = first.question.options[0].media.as_ref().unwrap();
    assert!(picture.path.ends_with("/questions/1/media/r2-A.png"), "{}", picture.path);
    assert_eq!((picture.width, picture.height), (78, 118));
    assert_eq!(first.answer.option.as_deref(), Some("B"));
    assert_eq!(first.answer.note.as_deref(), Some("but wider"));
    assert_eq!(first.asked_at.to_string(), "2026-12-27T00:00:00Z");
    assert_eq!(first.answer.at.to_string(), "2026-12-27T00:00:30Z");

    assert_eq!(second.question.title, "What bothers you about Pip?");
    assert_eq!(second.answer.option, None);
    assert_eq!(second.answer.note.as_deref(), Some("I lose him\nin the dark."));
}

#[test]
fn a_question_asked_once_has_no_rounds() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    assert!(world.store.thread(p, at(1)).unwrap().rounds.is_empty());
    world.store.answer(pick(p, 1, "A"), at(2), 0).unwrap();
    assert!(world.store.thread(p, at(3)).unwrap().rounds.is_empty());
}

#[test]
fn an_earlier_round_can_not_point_outside_of_its_folder() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let log = LOG
        .replace("r2-A.png", "../../../../secret.png")
        .replace("r2-B.png", "/etc/secret.png");
    fs::write(world.log(p), log).unwrap();
    let thread = world.store.thread(p, at(1000)).unwrap();
    let media = world.log(p).with_file_name("media").join("secret.png");
    let options = &thread.rounds[1].question.options;
    assert_eq!(options.len(), 2);
    for option in options {
        assert_eq!(option.media.as_ref().unwrap().path, media.to_str().unwrap());
    }
}

#[test]
fn reading_changes_nothing_in_the_folder() {
    let world = World::new();
    old_thread(&world);
    world.store.inbox(at(1000)).unwrap();
    assert_eq!(fs::read_to_string(world.log(1)).unwrap(), LOG);
}
