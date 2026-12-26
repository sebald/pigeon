//! A thread as plain text, for a session that may have forgotten everything.

use std::fmt::Write;

use crate::thread::answer_in_words;
use crate::types::{Author, Media, State, Thread};

/// The answer first, then the whole mail it belongs to. `pigeon wait` prints
/// this and "Copy answer" copies it. Empty if there is no answer.
pub fn answer_text(thread: &Thread) -> String {
    let Some(answer) = &thread.answer else {
        return String::new();
    };
    let p = format!("P{}", thread.number);
    let mail = &thread.mail;
    let mut out = format!("The user answered {p}: {}\n\n", mail.question);
    if let Some(id) = &answer.option {
        let button = mail.choice(id).map_or("", |choice| &choice.button);
        line(&mut out, "Chosen", &format!("{button} (option {id})"));
    }
    if let Some(note) = &answer.note {
        let label = if answer.option.is_some() {
            "Note from the user"
        } else {
            "In the user's own words"
        };
        line(&mut out, label, note);
    }
    line(&mut out, "Answered at", &answer.at.to_string());
    out.push_str("\nThis answer covers exactly this question and nothing else.\n");
    let _ = writeln!(
        out,
        "Go on with the piece of work \"{}\". If you need the user again, use the same thread: pigeon ask mail.json --reply-to {p}",
        mail.work
    );
    out.push_str("\n--- The mail that was answered ---\n\n");
    describe(&mut out, thread);
    out
}

/// What `pigeon show` prints.
pub fn thread_text(thread: &Thread) -> String {
    let state = match thread.state {
        State::Waiting => "waiting for the user",
        State::Answered => "answered, the user can still undo it",
        State::Delivered => "answered, no session has picked it up yet",
        State::Done => "answered and picked up",
        State::Withdrawn => "withdrawn",
    };
    let mut out = format!("P{}: {}\n\n", thread.number, thread.mail.question);
    line(&mut out, "State", state);
    if let Some(answer) = &thread.answer {
        line(&mut out, "Answer", &answer_in_words(&thread.mail, answer));
    }
    if thread.state == State::Waiting {
        let listening = if thread.listening { "yes" } else { "no" };
        line(&mut out, "A session is listening", listening);
    }
    describe(&mut out, thread);
    out
}

fn describe(out: &mut String, thread: &Thread) {
    let mail = &thread.mail;
    line(out, "Question", &mail.question);
    line(out, "Context", &mail.context);
    line(out, "Piece of work", &mail.work);
    line(
        out,
        "Asked by",
        &format!("{} · {}", mail.session, mail.project),
    );
    if let Some(cwd) = &mail.cwd {
        line(out, "Folder", cwd);
    }
    line(out, "Asked at", &thread.asked_at.to_string());
    line(out, "Version", &thread.revision.to_string());
    if let Some(change) = &thread.change {
        line(out, "Changed in this version", change);
    }
    if mail.blocked {
        line(
            out,
            "Blocked",
            "yes, the session couldn't go on without the answer",
        );
    }
    if let Some(link) = &mail.pull_request {
        line(out, "Pull request", link);
    }
    if !mail.options.is_empty() {
        out.push_str("Options:\n");
    }
    for choice in &mail.options {
        let caption = choice.caption.as_ref().map(|text| format!(", {text}"));
        let _ = writeln!(
            out,
            "- {}: {}{}",
            choice.id,
            choice.button,
            caption.unwrap_or_default()
        );
        choice
            .media
            .iter()
            .for_each(|media| picture(out, "  ", media));
    }
    if let Some(recommend) = &mail.recommend {
        let text = format!(
            "{}. {} {}",
            recommend.option, recommend.short, recommend.reason
        );
        line(out, "Recommended by the session", &text);
    }
    if !mail.media.is_empty() {
        out.push_str("Pictures:\n");
        mail.media
            .iter()
            .for_each(|media| picture(out, "- ", media));
    }
    if !mail.facts.is_empty() {
        out.push_str("Facts:\n");
    }
    for (name, value) in &mail.facts {
        let _ = writeln!(out, "- {name}: {value}");
    }
    if let Some(details) = &mail.details {
        line(out, "Details", details);
    }
    if !thread.history.is_empty() {
        out.push_str("Earlier in this thread, newest first:\n");
    }
    for message in &thread.history {
        let from = match message.from {
            Author::Session => &mail.session,
            Author::User => "The user",
        };
        let _ = writeln!(out, "- {} {from}: {}", message.at, indented(&message.text));
        message
            .media
            .iter()
            .for_each(|media| picture(out, "  ", media));
    }
}

fn line(out: &mut String, label: &str, text: &str) {
    let _ = writeln!(out, "{label}: {}", indented(text));
}

/// Further lines are moved in, so none of them can look like a label.
fn indented(text: &str) -> String {
    text.replace('\n', "\n  ")
}

fn picture(out: &mut String, before: &str, media: &Media) {
    let _ = writeln!(out, "{before}{} ({})", media.path, media.alt);
}
