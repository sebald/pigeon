//! Notices new questions and answers and shows them on the Dock icon.
use std::collections::HashSet;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use pigeon_store::{Inbox, Store, Timestamp};
use tauri::{AppHandle, Emitter, Manager, UserAttentionType};

const CLEANUP_EVERY: Duration = Duration::from_secs(60 * 60);

/// A question that was asked: an undo or an update doesn't make it a new one.
type Asked = (u32, Timestamp);

/// The blocked questions the icon has already jumped for.
#[derive(Default)]
pub struct Jumped(Mutex<Option<HashSet<Asked>>>);

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let store = app.state::<Store>();
        let mut seen = None;
        let mut next = None;
        let mut cleaned: Option<Instant> = None;
        loop {
            let now = Timestamp::now();
            let stamp = store.stamp().ok();
            if stamp != seen || next.is_some_and(|at| now >= at) {
                seen = stamp;
                refresh(&app);
                next = store.next_change(now).ok().flatten();
            }
            // The next round sees what is gone. What didn't work is tried again in an hour.
            if cleaned.is_none_or(|at| at.elapsed() >= CLEANUP_EVERY) {
                let _ = store.delete_finished(Timestamp::now());
                cleaned = Some(Instant::now());
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

pub fn refresh(app: &AppHandle) {
    // First, so that the page says it if the questions can't be read.
    let _ = app.emit("changed", ());
    let Ok(inbox) = app.state::<Store>().inbox(Timestamp::now()) else {
        return;
    };
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let waiting = inbox.waiting.len() as i64;
    let _ = window.set_badge_count((waiting > 0).then_some(waiting));
    if new_blocked(&app.state::<Jumped>(), &inbox) {
        let _ = window.request_user_attention(Some(UserAttentionType::Informational));
    }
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
}
