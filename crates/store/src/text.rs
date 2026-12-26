//! A thread as plain text, for a session that may have forgotten everything.

use std::fmt::Write;

use crate::thread::answer_in_words;
use crate::types::{Author, Media, State, Thread};

/// The answer first, then the whole question it belongs to. `pigeon wait` prints
/// this and "Copy answer" copies it. Empty if there is no answer.
pub fn answer_text(thread: &Thread) -> String {
    let Some(answer) = &thread.answer else {
        return String::new();
    };
    let p = format!("P{}", thread.number);
    let question = &thread.question;
    let mut out = format!("The user answered {p}: {}\n\n", question.title);
    if let Some(id) = &answer.option {
        let button = question.choice(id).map_or("", |choice| &choice.button);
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
        "Go on with the piece of work \"{}\". If you need the user again, use the same thread: pigeon ask question.json --reply-to {p}",
        question.work
    );
    out.push_str("\n--- The question that was answered ---\n\n");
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
    let mut out = format!("P{}: {}\n\n", thread.number, thread.question.title);
    line(&mut out, "State", state);
    if let Some(answer) = &thread.answer {
        line(&mut out, "Answer", &answer_in_words(&thread.question, answer));
    }
    if thread.state == State::Waiting {
        let listening = if thread.listening { "yes" } else { "no" };
        line(&mut out, "A session is listening", listening);
    }
    describe(&mut out, thread);
    out
}

fn describe(out: &mut String, thread: &Thread) {
    let question = &thread.question;
    line(out, "Question", &question.title);
    line(out, "Context", &question.context);
    line(out, "Piece of work", &question.work);
    line(
        out,
        "Asked by",
        &format!("{} · {}", question.session, question.project),
    );
    if let Some(cwd) = &question.cwd {
        line(out, "Folder", cwd);
    }
    line(out, "Asked at", &thread.asked_at.to_string());
    line(out, "Version", &thread.revision.to_string());
    if let Some(change) = &thread.change {
        line(out, "Changed in this version", change);
    }
    if question.blocked {
        line(
            out,
            "Blocked",
            "yes, the session couldn't go on without the answer",
        );
    }
    if let Some(link) = &question.pull_request {
        line(out, "Pull request", link);
    }
    if !question.options.is_empty() {
        out.push_str("Options:\n");
    }
    for choice in &question.options {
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
    if let Some(recommend) = &question.recommend {
        let text = format!(
            "{}. {} {}",
            recommend.option, recommend.short, recommend.reason
        );
        line(out, "Recommended by the session", &text);
    }
    if !question.media.is_empty() {
        out.push_str("Pictures:\n");
        question.media
            .iter()
            .for_each(|media| picture(out, "- ", media));
    }
    if !question.facts.is_empty() {
        out.push_str("Facts:\n");
    }
    for (name, value) in &question.facts {
        let _ = writeln!(out, "- {name}: {value}");
    }
    if let Some(details) = &question.details {
        line(out, "Details", details);
    }
    if !thread.history.is_empty() {
        out.push_str("Earlier in this thread, newest first:\n");
    }
    for message in &thread.history {
        let from = match message.from {
            Author::Session => &question.session,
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
