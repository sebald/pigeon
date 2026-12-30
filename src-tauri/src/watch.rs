//! Notices new questions and answers, shows them on the Dock icon and tells the user about the first one.
use std::collections::HashSet;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use pigeon_store::{Inbox, Store, Thread, Timestamp};
use tauri::{AppHandle, Emitter, Manager, UserAttentionType};

use crate::notify;

const CLEANUP_EVERY: Duration = Duration::from_secs(60 * 60);

/// A question that was asked: an undo or an update doesn't make it a new one.
type Asked = (u32, Timestamp);

/// The blocked questions the icon has already jumped for.
#[derive(Default)]
pub struct Jumped(Mutex<Option<HashSet<Asked>>>);

/// What was there at the last look. `None` before the first one.
#[derive(Default)]
pub struct Seen(Mutex<Option<Last>>);

/// Last store stamp that was already refreshed, shared between `watch::start` and `answer`/`undo`
/// so a command-triggered refresh does not cause a redundant second refresh on the next tick.
#[derive(Default)]
pub struct Watched(Mutex<Option<u64>>);

struct Last {
    empty: bool,
    /// Every question since the start.
    asked: HashSet<Asked>,
}

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let store = app.state::<Store>();
        let watched = app.state::<Watched>();
        let mut next: Option<Timestamp> = None;
        let mut shown = true;
        let mut cleaned: Option<Instant> = None;
        loop {
            let now = Timestamp::now();
            let stamp = store.stamp().ok();
            let changed = *watched.0.lock().unwrap_or_else(|broken| broken.into_inner()) != stamp;
            // What couldn't be read is shown as soon as it can be, also if nothing changes any more.
            let again = !shown && store.inbox(now).is_ok();
            if changed || again || next.is_some_and(|at| now >= at) {
                match refresh(&app) {
                    Some(upcoming) => {
                        shown = true;
                        next = upcoming;
                    }
                    None => shown = false,
                }
            }
            // The next round sees what is gone. What didn't work is tried again in an hour.
            if cleaned.is_none_or(|at| at.elapsed() >= CLEANUP_EVERY) {
                let _ = store.delete_finished(Timestamp::now());
                cleaned = Some(Instant::now());
            }
            let sleep_for = next
                .map(|at| {
                    let remaining = at.duration_since(Timestamp::now());
                    if remaining.is_negative() {
                        Duration::ZERO
                    } else {
                        remaining.unsigned_abs().saturating_add(Duration::from_millis(20))
                    }
                })
                .map_or(Duration::from_secs(1), |until| until.min(Duration::from_secs(1)));
            std::thread::sleep(sleep_for);
        }
    });
}

/// `None` if the questions couldn't be read (everything stays as it was).
/// `Some(next)` returns the next time-driven transition computed from the same `Inbox` snapshot.
pub fn refresh(app: &AppHandle) -> Option<Option<Timestamp>> {
    let store = app.state::<Store>();
    // Record the stamp before emitting so `watch::start` skips a duplicate refresh for this change.
    *app.state::<Watched>()
        .0
        .lock()
        .unwrap_or_else(|broken| broken.into_inner()) = store.stamp().ok();
    // First, so that the page says it if the questions can't be read.
    let _ = app.emit("changed", ());
    let Some(window) = app.get_webview_window("main") else {
        return Some(store.next_change(Timestamp::now()).ok().flatten());
    };
    let wanted = store.settings().is_ok_and(|now| now.notifications);
    let quiet = !wanted || window.is_focused().unwrap_or(false);
    let seen = app.state::<Seen>();
    // Before reading: two at the same time must not count in the wrong order.
    let mut seen = seen.0.lock().unwrap_or_else(|broken| broken.into_inner());
    let now = Timestamp::now();
    let Ok(inbox) = store.inbox(now) else {
        return None;
    };
    let next = Store::next_change_in(&inbox, now);
    let _ = window.set_badge_count(number(&inbox));
    if new_blocked(&app.state::<Jumped>(), &inbox) {
        let _ = window.request_user_attention(Some(UserAttentionType::Informational));
    }
    if let Some(thread) = first_question(&mut seen, &inbox, quiet) {
        notify::show(app, thread);
    }
    if inbox.waiting.is_empty() {
        notify::clear();
    }
    Some(next)
}

/// On the Dock icon: as many as the inbox shows. None instead of a zero.
fn number(inbox: &Inbox) -> Option<i64> {
    let waiting = inbox.waiting.len() as i64;
    (waiting > 0).then_some(waiting)
}

/// When Pigeon closes. After an update the new copy can only change its own number, not one that this one leaves behind.
pub fn take_number_off(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_badge_count(None);
    }
}

/// The new question if nobody was waiting before. Not if it should be `quiet`, because the
/// user looks at the inbox anyway or doesn't want to be told. Not for what was there at the start, and not for one that only came back.
fn first_question<'a>(seen: &mut Option<Last>, inbox: &'a Inbox, quiet: bool) -> Option<&'a Thread> {
    let empty = inbox.waiting.is_empty();
    let Some(last) = seen else {
        let asked = inbox.waiting.iter().map(|thread| (thread.number, thread.asked_at)).collect();
        *seen = Some(Last { empty, asked });
        return None;
    };
    let was_empty = std::mem::replace(&mut last.empty, empty);
    let new: Vec<_> = inbox
        .waiting
        .iter()
        .filter(|thread| last.asked.insert((thread.number, thread.asked_at)))
        .collect();
    // Of several the most urgent, wherever it stands in the list: blocked, then asked again, then the longest waiting.
    let first = new.into_iter().min_by_key(|thread| (!thread.question.blocked, thread.history.is_empty()));
    first.filter(|_| was_empty && !quiet)
}

/// True once per blocked question. The ones already there at the start don't count.
fn new_blocked(jumped: &Jumped, inbox: &Inbox) -> bool {
    let blocked = inbox.waiting.iter().filter(|thread| thread.question.blocked);
    let blocked = blocked.map(|thread| (thread.number, thread.asked_at));
    let mut jumped = jumped.0.lock().unwrap_or_else(|broken| broken.into_inner());
    match jumped.as_mut() {
        None => {
            *jumped = Some(blocked.collect());
            false
        }
        Some(known) => blocked.fold(false, |new, asked| known.insert(asked) || new),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use pigeon_store::{AnswerInput, check_question};

    fn at(second: i64) -> Timestamp {
        Timestamp::from_second(1_800_000_000 + second).unwrap()
    }

    fn question(blocked: bool) -> pigeon_store::Question {
        let json = format!(
            r#"{{"session":"S","project":"P","work":"w","title":"Go on?","context":"C.",
            "options":[{{"id":"yes","button":"Yes"}}],
            "recommend":{{"option":"yes","short":"I'd go on.","reason":"R."}},
            "blocked":{blocked},"visual":false}}"#
        );
        check_question(&json, std::path::Path::new("/")).unwrap()
    }

    #[test]
    fn jumps_once_for_a_blocked_question() {
        let home = tempfile::tempdir().unwrap();
        let store = Store::open(home.path()).unwrap();
        let jumped = Jumped::default();
        let look = |now| new_blocked(&jumped, &store.inbox(at(now)).unwrap());

        store.ask(question(true), None, at(0)).unwrap();
        assert!(!look(0), "was there when the app started");
        store.ask(question(false), None, at(1)).unwrap();
        assert!(!look(1), "not blocked");
        let number = store.ask(question(true), None, at(2)).unwrap();
        assert!(look(2));
        assert!(!look(3), "only once");

        let yes = AnswerInput { number, revision: 1, option: Some("yes".into()), options: None, parts: vec![], note: None };
        store.answer(yes, at(4), 10).unwrap();
        assert!(!look(4));
        store.undo(number, at(5)).unwrap();
        assert!(!look(5), "an undo is not a new question");

        store.update(number, question(true), "Shorter.", at(6)).unwrap();
        assert!(!look(6), "neither is an update");
    }

    #[test]
    fn counts_the_questions_that_wait() {
        let home = tempfile::tempdir().unwrap();
        let store = Store::open(home.path()).unwrap();
        let count = |now| number(&store.inbox(at(now)).unwrap());
        assert_eq!(count(0), None, "no zero on the icon");
        let one = store.ask(question(false), None, at(0)).unwrap();
        let two = store.ask(question(true), None, at(1)).unwrap();
        assert_eq!(count(1), Some(2));
        store.update(one, question(false), "Shorter.", at(2)).unwrap();
        assert_eq!(count(2), Some(2), "an update is still the same question");

        let yes = AnswerInput { number: two, revision: 1, option: Some("yes".into()), options: None, parts: vec![], note: None };
        store.answer(yes, at(3), 10).unwrap();
        assert_eq!(count(3), Some(1), "gone with the answer, not only when it is picked up");
        store.undo(two, at(4)).unwrap();
        assert_eq!(count(4), Some(2));
        for number in [one, two] {
            store.withdraw(number, "Done.", at(5)).unwrap();
        }
        assert_eq!(count(5), None);
    }

    #[test]
    fn tells_about_the_first_question_in_an_empty_inbox() {
        let home = tempfile::tempdir().unwrap();
        let store = Store::open(home.path()).unwrap();
        let mut seen = None;
        let mut look = |now, quiet| {
            let inbox = store.inbox(at(now)).unwrap();
            first_question(&mut seen, &inbox, quiet).map(|thread| thread.number)
        };
        let ask = |now| store.ask(question(false), None, at(now)).unwrap();
        let answer = |number, now| {
            let yes = AnswerInput { number, revision: 1, option: Some("yes".into()), options: None, parts: vec![], note: None };
            store.answer(yes, at(now), 10).unwrap();
        };

        let old = ask(0);
        assert_eq!(look(0, false), None, "was there when the app started");
        answer(old, 1);
        assert_eq!(look(1, false), None);
        store.undo(old, at(2)).unwrap();
        assert_eq!(look(2, false), None, "it only came back");
        answer(old, 3);
        assert_eq!(look(3, false), None);

        let first = ask(4);
        assert_eq!(look(4, false), Some(first));
        assert_eq!(look(5, false), None, "only once");
        store.update(first, question(false), "Shorter.", at(6)).unwrap();
        assert_eq!(look(6, false), None, "an update");
        let second = ask(7);
        assert_eq!(look(7, false), None, "somebody is waiting already");

        for number in [first, second] {
            store.withdraw(number, "Done.", at(8)).unwrap();
        }
        assert_eq!(look(8, false), None);
        let shown = ask(9);
        assert_eq!(look(9, true), None, "the user sees it arrive");
        assert_eq!(look(10, false), None, "and it is not told later");

        store.withdraw(shown, "Done.", at(11)).unwrap();
        assert_eq!(look(11, false), None);
        let together = ask(12);
        ask(12);
        assert_eq!(look(12, false), Some(together), "two at once: one notification");

        for number in [together, together + 1] {
            store.withdraw(number, "Done.", at(13)).unwrap();
        }
        assert_eq!(look(13, false), None);
        ask(14);
        let blocked = store.ask(question(true), None, at(15)).unwrap();
        assert_eq!(look(15, false), Some(blocked), "of several the blocked one, also if it came later");
    }
}
