//! What can happen to a question, and what can't.

mod common;

use common::*;
use pigeon_store::*;

fn picked_up(world: &World, number: u32, now: Timestamp) -> Result<Thread, Error> {
    world.store.mark_picked_up(number, None, now, |_| Ok(()))
}

#[test]
fn a_question_goes_from_waiting_to_done() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    assert_eq!(p, 1);
    assert_eq!(world.state(p, at(1)), State::Waiting);

    let mut input = pick(p, 1, "A");
    input.note = Some("  a bit darker ".into());
    let answered = world.store.answer(input, at(10), 10).unwrap();
    assert_eq!(answered.state, State::Answered);
    let answer = answered.answer.unwrap();
    assert_eq!(answer.option.as_deref(), Some("A"));
    assert_eq!(answer.note.as_deref(), Some("a bit darker"));
    assert_eq!((answer.at, answer.deliver_at), (at(10), at(20)));

    assert_eq!(world.state(p, at(19)), State::Answered);
    assert_eq!(world.state(p, at(20)), State::Delivered);

    picked_up(&world, p, at(21)).unwrap();
    let done = world.store.thread(p, at(22)).unwrap();
    assert_eq!(done.state, State::Done);
    assert!(done.answer.is_some());
}

#[test]
fn only_the_session_that_asked_counts_as_reached() {
    let world = World::new();
    let taken_by = |asked: Option<&str>, taker: Option<&str>| {
        let mut question = world.check(&question()).unwrap();
        question.session_id = asked.map(Into::into);
        let p = world.store.ask(question, None, at(0)).unwrap();
        world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();
        assert!(!world.store.thread(p, at(10)).unwrap().reached_asker);
        world.store.mark_picked_up(p, taker.map(Into::into), at(10), |_| Ok(())).unwrap();
        world.store.thread(p, at(11)).unwrap().reached_asker
    };
    assert!(taken_by(Some("one"), Some("one")));
    assert!(!taken_by(Some("one"), Some("two")));
    // Nobody knows who it was.
    assert!(!taken_by(Some("one"), None));
    assert!(!taken_by(None, None));
}

#[test]
fn undo_works_only_until_the_answer_is_delivered() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    assert!(matches!(world.store.undo(p, at(1)), Err(Error::NotNow(_))));

    world.store.answer(pick(p, 1, "A"), at(10), 10).unwrap();
    let undone = world.store.undo(p, at(19)).unwrap();
    assert_eq!((undone.state, undone.answer), (State::Waiting, None));
    assert_eq!(undone.asked_at, at(0));

    world.store.answer(pick(p, 1, "B"), at(30), 10).unwrap();
    assert!(matches!(world.store.undo(p, at(40)), Err(Error::NotNow(_))));
    assert_eq!(world.state(p, at(40)), State::Delivered);
}

#[test]
fn an_answer_is_never_both_undone_and_picked_up() {
    let world = World::new();
    let p = world.ask(&question(), at(0));

    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();
    assert!(picked_up(&world, p, at(9)).is_err());

    // The click on "Undo" came in time, but the session got the lock first.
    picked_up(&world, p, at(10)).unwrap();
    assert!(world.store.undo(p, at(9)).is_err());
    assert_eq!(world.state(p, at(10)), State::Done);

    // The other way round.
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();
    world.store.undo(p, at(9)).unwrap();
    assert!(picked_up(&world, p, at(10)).is_err());
    assert_eq!(world.state(p, at(10)), State::Waiting);
}

#[test]
fn nobody_can_undo_while_an_answer_is_handed_over() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();

    let store = world.store.clone();
    let mut undo = None;
    world
        .store
        .mark_picked_up(p, None, at(10), |_| {
            undo = Some(std::thread::spawn(move || store.undo(p, at(9))));
            std::thread::sleep(std::time::Duration::from_millis(100));
            Ok(())
        })
        .unwrap();
    assert!(undo.unwrap().join().unwrap().is_err());
    assert_eq!(world.state(p, at(10)), State::Done);
}

#[test]
fn an_answer_that_could_not_be_handed_over_stays() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();
    let result = world.store.mark_picked_up(p, None, at(10), |_| {
        Err(std::io::ErrorKind::BrokenPipe.into())
    });
    assert!(result.is_err());
    assert_eq!(world.state(p, at(11)), State::Delivered);
}

#[test]
fn an_update_makes_older_answers_stale() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let newer = with(question(), "context", "B is shorter now.".into());
    let newer = world.check(&newer).unwrap();
    let updated = world
        .store
        .update(p, newer, "B is a bit shorter", at(5))
        .unwrap();
    assert_eq!(updated.revision, 2);
    assert_eq!(updated.state, State::Waiting);
    assert_eq!(updated.change.as_deref(), Some("B is a bit shorter"));
    assert_eq!(updated.question.context, "B is shorter now.");
    assert_eq!(updated.asked_at, at(0));
    assert!(updated.history.is_empty());

    let old = world.store.answer(pick(p, 1, "A"), at(6), 10);
    assert_eq!(old.unwrap_err(), AnswerError::Stale);
    // Even if the option is gone by now.
    let gone = world.store.answer(pick(p, 1, "G"), at(6), 10);
    assert_eq!(gone.unwrap_err(), AnswerError::Stale);
    assert_eq!(world.state(p, at(6)), State::Waiting);

    world.store.answer(pick(p, 2, "A"), at(7), 10).unwrap();
}

#[test]
fn a_second_answer_is_refused() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(1), 10).unwrap();
    let again = world.store.answer(pick(p, 1, "B"), at(2), 10);
    assert_eq!(again.unwrap_err(), AnswerError::NotWaiting);
    let answer = world.store.thread(p, at(2)).unwrap().answer.unwrap();
    assert_eq!(answer.option.as_deref(), Some("A"));
}

#[test]
fn an_answer_needs_a_real_option_or_a_note() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let refused = |input| {
        let error = world.store.answer(input, at(1), 10).unwrap_err();
        matches!(error, AnswerError::Io { .. })
    };
    assert!(refused(pick(p, 1, "G")));
    let mut empty = pick(p, 1, "A");
    empty.option = None;
    empty.note = Some("  ".into());
    assert!(refused(empty.clone()));

    empty.note = Some("Neither, start over".into());
    world.store.answer(empty, at(1), 10).unwrap();
}

#[test]
fn a_withdrawn_question_is_over() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let gone = world.store.withdraw(p, "Found it myself", at(1)).unwrap();
    assert_eq!(gone.state, State::Withdrawn);
    assert_eq!(gone.history[0].text, "Withdrawn: Found it myself");

    let answer = world.store.answer(pick(p, 1, "A"), at(2), 10);
    assert_eq!(answer.unwrap_err(), AnswerError::NotWaiting);
    let again = world.check(&question()).unwrap();
    assert!(world.store.ask(again.clone(), Some(p), at(2)).is_err());
    assert!(world.store.update(p, again, "x", at(2)).is_err());
    assert!(world.store.withdraw(p, "x", at(2)).is_err());
    assert!(world.store.inbox(at(2)).unwrap().waiting.is_empty());
}

#[test]
fn a_session_can_not_change_a_question_that_was_just_answered() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(1), 10).unwrap();
    let next = world.check(&question()).unwrap();
    for now in [at(5), at(60)] {
        let error = world.store.update(p, next.clone(), "x", now).unwrap_err();
        assert!(error.to_string().contains("pigeon wait P1"), "{error}");
        assert!(world.store.withdraw(p, "x", now).is_err());
    }
    // While the user can still undo, a new question would take the ground from under it.
    assert!(world.store.ask(next, Some(p), at(5)).is_err());
}

#[test]
fn the_same_question_comes_back_with_its_history() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let next = with(question(), "title", "And the scarf?".into());
    let next = world.check(&next).unwrap();

    let early = world.store.ask(next.clone(), Some(p), at(1)).unwrap_err();
    assert!(early.to_string().contains("pigeon update P1"), "{early}");

    let mut input = pick(p, 1, "A");
    input.note = Some("but smaller".into());
    world.store.answer(input, at(10), 10).unwrap();
    picked_up(&world, p, at(20)).unwrap();
    assert_eq!(world.store.ask(next, Some(p), at(30)).unwrap(), p);

    let back = world.store.thread(p, at(31)).unwrap();
    assert_eq!(back.state, State::Waiting);
    assert_eq!((back.revision, back.asked_at), (2, at(30)));
    assert_eq!((back.answer, back.change), (None, None));
    let history: Vec<_> = back
        .history
        .iter()
        .map(|m| (m.from, m.text.as_str()))
        .collect();
    assert_eq!(
        history,
        [
            (Author::User, "Use A, \"but smaller\""),
            (
                Author::Session,
                "Which hat should Pip get? You wanted Pip to look fancier."
            ),
        ]
    );
}

#[test]
fn an_answer_has_to_be_read_before_the_question_comes_back() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();
    let next = world.check(&question()).unwrap();
    let error = world.store.ask(next.clone(), Some(p), at(11)).unwrap_err();
    assert!(error.to_string().contains("pigeon wait P1"), "{error}");
    assert_eq!(world.state(p, at(12)), State::Delivered);

    picked_up(&world, p, at(13)).unwrap();
    world.store.ask(next, Some(p), at(14)).unwrap();
    assert_eq!(world.state(p, at(14)), State::Waiting);
}

#[test]
fn unknown_questions_are_named() {
    let world = World::new();
    let error = world.store.thread(7, at(0)).unwrap_err();
    assert_eq!(error.to_string(), "There is no question P7.");
}

/// A video from another disk can take long.
#[test]
fn nobody_waits_while_the_pictures_of_a_question_are_copied() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.file("pip.png", &png(1, 1));
    let media = serde_json::json!([{ "path": "pip.png", "alt": "Pip" }]);
    let next = world.check(&with(question(), "media", media)).unwrap();

    let lock = std::fs::File::open(world.temp.path().join("home/lock")).unwrap();
    lock.lock().unwrap();
    let store = world.store.clone();
    let update = std::thread::spawn(move || store.update(p, next, "With a picture", at(1)));
    let folder = world.temp.path().join(format!("home/questions/{p}/media"));
    let files = || std::fs::read_dir(&folder).unwrap().count();
    for _ in 0..100 {
        if files() == 0 {
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
    }
    let copied = files();
    lock.unlock().unwrap();
    let updated = update.join().unwrap().unwrap();
    assert_eq!(copied, 1, "it was only copied once it had the lock");
    assert!(exists(&updated.question.media[0].path));
    assert_eq!(files(), 1, "nothing is left over");
}

#[test]
fn an_answer_goes_out_the_same_if_pigeon_restarts_meanwhile() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(10), 10).unwrap();

    let restarted = Store::open(world.temp.path().join("home")).unwrap();
    assert_eq!(restarted.thread(p, at(19)).unwrap().state, State::Answered);
    let sent = restarted.thread(p, at(20)).unwrap();
    assert_eq!(sent.state, State::Delivered);
    assert_eq!(sent.answer.unwrap().option.as_deref(), Some("A"));
}

/// Comparing big videos can take long.
#[test]
fn nobody_waits_while_a_question_that_comes_back_twice_is_compared() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 0).unwrap();
    picked_up(&world, p, at(1)).unwrap();
    world.file("pip.png", &png(1, 1));
    let media = serde_json::json!([{ "path": "pip.png", "alt": "Pip" }]);
    let mut next = world.check(&with(question(), "media", media)).unwrap();
    next.session_id = Some("one".into());
    world.store.ask(next.clone(), Some(p), at(2)).unwrap();

    let lock = std::fs::File::open(world.temp.path().join("home/lock")).unwrap();
    lock.lock().unwrap();
    let store = world.store.clone();
    let again = std::thread::spawn(move || store.ask(next, Some(p), at(3)));
    for _ in 0..500 {
        if !again.is_finished() {
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
    }
    let without_the_lock = again.is_finished();
    lock.unlock().unwrap();
    assert_eq!(again.join().unwrap().unwrap(), p);
    assert!(without_the_lock, "it was only compared once it had the lock");
    assert_eq!(world.store.thread(p, at(4)).unwrap().revision, 2);
}

/// Both see that it isn't there yet, then one of them is first.
#[test]
fn a_question_that_comes_back_twice_at_once_is_asked_once() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 0).unwrap();
    picked_up(&world, p, at(1)).unwrap();
    world.file("pip.png", &png(1, 1));
    let media = serde_json::json!([{ "path": "pip.png", "alt": "Pip" }]);
    let mut next = world.check(&with(question(), "media", media)).unwrap();
    next.session_id = Some("one".into());

    let lock = std::fs::File::open(world.temp.path().join("home/lock")).unwrap();
    lock.lock().unwrap();
    let both = [next.clone(), next].map(|next| {
        let store = world.store.clone();
        std::thread::spawn(move || store.ask(next, Some(p), at(2)))
    });
    // They copy the picture after the first look and before they wait for the lock.
    let folder = world.temp.path().join(format!("home/questions/{p}/media"));
    let copies = || std::fs::read_dir(&folder).map_or(0, |files| files.count());
    for _ in 0..500 {
        if copies() < 2 {
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
    }
    let copied = copies();
    lock.unlock().unwrap();
    assert_eq!(both.map(|ask| ask.join().unwrap().unwrap()), [p, p]);
    assert_eq!(copied, 2, "one of them was already done");
    assert_eq!(world.store.thread(p, at(3)).unwrap().revision, 2);
}

#[test]
fn another_picture_of_the_same_size_makes_another_question() {
    let world = World::new();
    let ask = |bytes: &[u8], reply_to| {
        world.file("pip.png", bytes);
        let media = serde_json::json!([{ "path": "pip.png", "alt": "Pip" }]);
        let mut question = world.check(&with(question(), "media", media)).unwrap();
        question.session_id = Some("one".into());
        world.store.ask(question, reply_to, at(0))
    };
    let (red, blue) = ([png(2, 2), b"red!".to_vec()].concat(), [png(2, 2), b"blue".to_vec()].concat());
    let first = ask(&red, None).unwrap();
    assert_eq!(ask(&red, None).unwrap(), first);
    assert_eq!(ask(&blue, None).unwrap(), first + 1);

    assert_eq!(ask(&red, Some(first)).unwrap(), first);
    let error = ask(&blue, Some(first)).unwrap_err();
    assert!(error.to_string().contains("still waiting"), "{error}");
}
