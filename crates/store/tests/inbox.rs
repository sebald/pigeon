//! The inbox, what the app notices, settings and damaged files.

mod common;

use std::fs;
use std::io::Write;

use common::*;
use pigeon_store::*;
use serde_json::json;

fn numbers(threads: &[Thread]) -> Vec<u32> {
    threads.iter().map(|thread| thread.number).collect()
}

fn append(world: &World, number: u32, text: &str) {
    let mut file = fs::OpenOptions::new()
        .append(true)
        .open(world.log(number))
        .unwrap();
    file.write_all(text.as_bytes()).unwrap();
}

#[test]
fn the_longest_waiting_comes_first_blocked_or_not() {
    let world = World::new();
    let blocked = with(question(), "blocked", json!(true));
    let back = world.ask(&question(), at(0));
    let old = world.ask(&question(), at(10));
    let new = world.ask(&question(), at(20));
    let blocked_old = world.ask(&blocked, at(30));
    let blocked_new = world.ask(&blocked, at(40));

    world.store.answer(pick(back, 1, "A"), at(50), 0).unwrap();
    world.store.mark_picked_up(back, None, at(50), |_| Ok(())).unwrap();
    let again = world.check(&question()).unwrap();
    let same_moment = world.ask(&question(), at(60));
    world.store.ask(again, Some(back), at(60)).unwrap();

    let inbox = world.store.inbox(at(70)).unwrap();
    assert_eq!(
        numbers(&inbox.waiting),
        [old, new, blocked_old, blocked_new, back, same_moment]
    );
}

#[test]
fn an_answer_shows_as_not_picked_up_after_five_seconds() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    world.store.answer(pick(p, 1, "A"), at(0), 10).unwrap();

    let not_picked_up = |now| numbers(&world.store.inbox(now).unwrap().not_picked_up);
    assert!(not_picked_up(at(14)).is_empty());
    assert_eq!(not_picked_up(at(15)), [p]);

    let next = |now| world.store.next_change(now).unwrap();
    assert_eq!(next(at(3)), Some(at(10)));
    assert_eq!(next(at(10)), Some(at(15)));
    assert_eq!(next(at(15)), None);

    world
        .store
        .mark_picked_up(p, None, at(20), |_| Ok(()))
        .unwrap();
    assert!(not_picked_up(at(21)).is_empty());
}

#[test]
fn an_answered_question_is_in_exactly_one_list() {
    let world = World::new();
    let [first, second, withdrawn] = [0, 1, 2].map(|second| world.ask(&question(), at(second)));
    let lists = |now| {
        let inbox = world.store.inbox(now).unwrap();
        [inbox.waiting, inbox.not_picked_up, inbox.answered].map(|threads| numbers(&threads))
    };
    world.store.withdraw(withdrawn, "Not needed.", at(3)).unwrap();
    assert_eq!(lists(at(3)), [vec![first, second], vec![], vec![]]);

    // At once, while it can still be taken back.
    world.store.answer(pick(first, 1, "A"), at(4), 10).unwrap();
    assert_eq!(lists(at(5)), [vec![second], vec![], vec![first]]);
    world.store.undo(first, at(6)).unwrap();
    assert_eq!(lists(at(6)), [vec![first, second], vec![], vec![]]);

    world.store.answer(pick(first, 1, "A"), at(7), 0).unwrap();
    world.store.answer(pick(second, 1, "A"), at(8), 0).unwrap();
    assert_eq!(lists(at(9)), [vec![], vec![], vec![second, first]], "newest first");
    assert_eq!(lists(at(20)), [vec![], vec![first, second], vec![]]);
    world.store.mark_picked_up(first, None, at(21), |_| Ok(())).unwrap();
    assert_eq!(lists(at(22)), [vec![], vec![second], vec![first]]);

    // The session asks again in the same thread.
    let again = world.check(&question()).unwrap();
    world.store.ask(again, Some(first), at(30)).unwrap();
    assert_eq!(lists(at(31)), [vec![first], vec![second], vec![]]);
}

#[test]
fn a_line_cut_off_by_a_crash_never_happened() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    append(
        &world,
        p,
        "{\"at\":\"2026-12-26T10:00:00Z\",\"type\":\"withdr",
    );
    assert_eq!(world.state(p, at(1)), State::Waiting);

    world.store.answer(pick(p, 1, "A"), at(2), 10).unwrap();
    assert_eq!(world.state(p, at(3)), State::Answered);
    let log = fs::read_to_string(world.log(p)).unwrap();
    assert_eq!(log.lines().count(), 2);
}

#[test]
fn a_damaged_question_does_not_hide_the_others() {
    let world = World::new();
    let good = world.ask(&question(), at(0));
    let damaged = world.ask(&question(), at(1));
    let impossible = world.ask(&question(), at(2));
    append(&world, damaged, "nonsense\n");
    append(
        &world,
        impossible,
        "{\"at\":\"2026-12-26T10:00:00Z\",\"type\":\"pickedUp\"}\n",
    );
    let questions = world.temp.path().join("home/questions");
    fs::create_dir(questions.join("9")).unwrap(); // crashed before the first event
    fs::write(questions.join(".DS_Store"), "x").unwrap();
    fs::create_dir(questions.join("007")).unwrap();

    fs::write(questions.join("12"), "a file, not a folder").unwrap();

    let inbox = world.store.inbox(at(3)).unwrap();
    assert_eq!(numbers(&inbox.waiting), [good]);
    // Only what was a question once is reported.
    let reported: Vec<_> = inbox.damaged.iter().map(|damaged| damaged.number).collect();
    assert_eq!(reported, [damaged, impossible]);
    assert!(inbox.damaged[0].problem.contains("line 2"));
    let error = world.store.thread(damaged, at(3)).unwrap_err();
    assert!(error.to_string().contains("line 2"), "{error}");
    assert!(matches!(
        world.store.thread(9, at(3)),
        Err(Error::NoSuchQuestion(9))
    ));
}

#[test]
fn a_number_is_never_used_again() {
    let world = World::new();
    world.ask(&question(), at(0));
    let last = world.ask(&question(), at(0));
    fs::remove_dir_all(world.temp.path().join(format!("home/questions/{last}"))).unwrap();
    assert_eq!(world.ask(&question(), at(1)), last + 1);

    // Without its counter Pigeon still sees the questions that are there.
    fs::remove_file(world.temp.path().join("home/counter")).unwrap();
    assert_eq!(world.ask(&question(), at(2)), last + 2);

    fs::write(world.temp.path().join("home/counter"), "?").unwrap();
    let error = world
        .store
        .ask(world.check(&question()).unwrap(), None, at(3))
        .unwrap_err();
    assert!(error.to_string().contains("counter"), "{error}");
}

#[test]
fn a_foreign_folder_with_the_highest_number_is_no_crash() {
    let world = World::new();
    fs::create_dir(world.temp.path().join(format!("home/questions/{}", u32::MAX))).unwrap();
    let checked = world.check(&question()).unwrap();
    let error = world.store.ask(checked, None, at(0)).unwrap_err();
    assert!(error.to_string().contains("no numbers left"), "{error}");
}

#[test]
fn the_stamp_changes_with_every_change_and_only_then() {
    let world = World::new();
    let mut last = world.store.stamp().unwrap();
    let mut changed = |what: &str| {
        let now = world.store.stamp().unwrap();
        assert_ne!(now, last, "{what}");
        assert_eq!(now, world.store.stamp().unwrap());
        last = now;
    };
    let p = world.ask(&question(), at(0));
    changed("ask");
    let listening = world.store.listen(p, "", at(0)).unwrap();
    changed("a session listens");
    drop(listening);
    changed("the session is gone");
    world.store.answer(pick(p, 1, "A"), at(1), 10).unwrap();
    changed("answer");
    world
        .store
        .change_settings(|s| s.sidebar_open = false)
        .unwrap();
    changed("settings");
}

#[test]
fn only_one_session_can_listen() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    assert!(!world.store.thread(p, at(0)).unwrap().listening);

    let first = world.store.listen(p, "", at(0)).unwrap();
    assert!(world.store.thread(p, at(0)).unwrap().listening);
    assert!(matches!(
        world.store.listen(p, "", at(0)),
        Err(Error::AlreadyListening(1))
    ));

    drop(first);
    assert!(!world.store.listening(p));
    world.store.listen(p, "", at(0)).unwrap();
    assert!(matches!(
        world.store.listen(5, "", at(0)),
        Err(Error::NoSuchQuestion(5))
    ));
}

#[test]
fn settings_have_defaults_and_keep_what_the_user_wrote() {
    let world = World::new();
    let file = world.temp.path().join("home/settings.json");
    assert_eq!(world.store.settings().unwrap(), Settings::default());

    fs::write(&file, r#"{ "deleteAfterDays": 30 }"#).unwrap();
    let settings = world
        .store
        .change_settings(|s| s.sidebar_open = false)
        .unwrap();
    assert_eq!(settings.delete_after_days, Some(30));
    assert!(settings.letter_keys);
    assert!(settings.list_pictures);
    assert!(settings.pigeon_pops_up, "a file from before this setting existed");
    assert!(!settings.recommended_stands_out);
    assert_eq!(settings.inbox_order, InboxOrder::BlockedFirst, "this one too");
    assert_eq!(settings.texts_to_choose, TextsToChoose::SideBySide, "and this one");
    assert!(settings.notifications && settings.automatic_updates);
    assert_eq!(world.store.settings().unwrap(), settings);

    fs::write(&file, r#"{ "inboxOrder": "oldestFirst" }"#).unwrap();
    assert_eq!(world.store.settings().unwrap().inbox_order, InboxOrder::OldestFirst);

    fs::write(&file, "{ oops").unwrap();
    assert!(world.store.settings().is_err());
    assert!(
        world
            .store
            .change_settings(|s| s.sidebar_open = true)
            .is_err()
    );
    assert_eq!(fs::read_to_string(&file).unwrap(), "{ oops");
}

#[test]
fn unchanged_logs_are_served_from_cache_while_time_transitions_still_apply() {
    let world = World::new();
    let p1 = world.ask(&question(), at(0));
    world.ask(&question(), at(1));
    world.ask(&question(), at(2));

    let before = world.store.parse_count();
    let first = world.store.inbox(at(3)).unwrap();
    assert_eq!(first.waiting.len(), 3);
    let after_first = world.store.parse_count();
    assert!(after_first >= before + 3);

    // Repeating inbox() without file mutations performs zero additional JSONL parses.
    let second = world.store.inbox(at(4)).unwrap();
    assert_eq!(second.waiting.len(), 3);
    assert_eq!(world.store.parse_count(), after_first);

    // Answering only P1 re-parses only P1 (not P2 or P3).
    world.store.answer(pick(p1, 1, "A"), at(5), 10).unwrap();
    let after_answer = world.store.parse_count();
    let inbox_at_6 = world.store.inbox(at(6)).unwrap();
    assert_eq!(world.store.parse_count(), after_answer + 1);
    assert_eq!(Store::next_change_in(&inbox_at_6, at(6)), Some(at(15)));
    assert_eq!(Store::next_change_in(&inbox_at_6, at(6)), world.store.next_change(at(6)).unwrap());

    // Time passing from Answered -> Delivered works directly from the cached base thread (0 parses).
    let parses_before_time = world.store.parse_count();
    let delivered = world.store.thread(p1, at(15)).unwrap();
    assert_eq!(delivered.state, State::Delivered);
    assert_eq!(world.store.parse_count(), parses_before_time);
}

#[test]
fn log_events_record_schema_version_and_reject_future_versions() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let raw = fs::read_to_string(world.log(p)).unwrap();
    assert!(raw.contains(r#""v":1"#), "{raw}");

    let future = raw.replacen(r#""v":1"#, r#""v":99"#, 1);
    fs::write(world.log(p), future).unwrap();
    let error = world.store.thread(p, at(1)).unwrap_err().to_string();
    assert!(error.contains("schema version 99"), "{error}");
}
