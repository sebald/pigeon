//! A thread as plain text, for a session that may have forgotten everything.

use std::fmt::Write;

use crate::thread::{answer_in_words, button};
use crate::types::{Author, Choice, Media, Recommend, State, Thread};

/// How [`answer_title`] always starts.
pub const ANSWERED: &str = "The user answered P";

/// How every printed answer starts. Different for each answer in a thread, so a
/// session's transcript shows whether it was read.
pub fn answer_title(thread: &Thread) -> String {
    match thread.revision {
        1 => format!("{ANSWERED}{}: ", thread.number),
        revision => format!("{ANSWERED}{}, version {revision}: ", thread.number),
    }
}

/// For the session that asked: it knows the question. Empty if there is no answer. Without the
/// last line sessions looked the answer up again to be sure, and that is a step (2027-01-02).
pub fn short_answer_text(thread: &Thread) -> String {
    let mut out = given(thread);
    if !out.is_empty() {
        let _ = writeln!(out, "This is the whole answer. Only if you forgot the question: pigeon show P{}", thread.number);
    }
    out
}

/// The answer first, then the whole question it belongs to, for a session that didn't
/// ask it. "Copy answer" copies it. Empty if there is no answer.
pub fn answer_text(thread: &Thread) -> String {
    let Some(answer) = &thread.answer else {
        return String::new();
    };
    let p = format!("P{}", thread.number);
    let question = &thread.question;
    let mut out = given(thread);
    line(&mut out, "Answered at", &answer.at.to_string());
    out.push_str("\nThis answer covers exactly this question and nothing else. This is all of it, no need to look it up.\n");
    let _ = writeln!(
        out,
        "Go on with the piece of work \"{}\". If you need the user again, use the same thread: pigeon ask question.json --reply-to {p}",
        question.work
    );
    out.push_str("\n--- The question that was answered ---\n\n");
    describe(&mut out, thread);
    out
}

/// What the user chose and wrote.
fn given(thread: &Thread) -> String {
    let Some(answer) = &thread.answer else {
        return String::new();
    };
    let question = &thread.question;
    let mut out = format!("{}{}\n\n", answer_title(thread), question.title);
    if let Some(id) = &answer.option {
        chosen(&mut out, "Chosen", &question.options, id);
    }
    if let Some(ids) = &answer.options {
        if ids.is_empty() {
            line(&mut out, "Chosen", "none of them");
        }
        for id in ids {
            chosen(&mut out, "Chosen", &question.options, id);
        }
    }
    for (part, answer) in question.parts.iter().zip(&answer.parts) {
        line(&mut out, "Part", &part.title);
        if let Some(id) = &answer.option {
            chosen(&mut out, "- Chosen", &part.options, id);
        }
        if let Some(note) = &answer.note {
            line(&mut out, "- In the user's own words", note);
        }
    }
    if let Some(note) = &answer.note {
        let own_words = answer.option.is_none() && answer.options.is_none() && answer.parts.is_empty();
        let label = if !own_words {
            "Note from the user"
        } else {
            "In the user's own words"
        };
        line(&mut out, label, note);
    }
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
        // The hook of the plugin looks for this title, to see whether a session has read it.
        let _ = writeln!(out, "{}{}", answer_title(thread), indented(&answer_in_words(&thread.question, answer)));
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
    if let Some(text) = &question.text {
        line(out, "Text to check", text);
    }
    if question.several {
        out.push_str("Any number of these can be chosen.\n");
    }
    options(out, &question.options);
    if let Some(recommend) = &question.recommend {
        recommended(out, recommend);
    }
    for (index, part) in question.parts.iter().enumerate() {
        line(out, &format!("Part {}", index + 1), &part.title);
        if let Some(context) = &part.context {
            line(out, "Context", context);
        }
        options(out, &part.options);
        recommended(out, &part.recommend);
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

fn chosen(out: &mut String, label: &str, options: &[Choice], id: &str) {
    line(out, label, &format!("{} (option {id})", button(options, id)));
}

fn options(out: &mut String, options: &[Choice]) {
    if !options.is_empty() {
        out.push_str("Options:\n");
    }
    for choice in options {
        let more = choice.caption.iter().chain(&choice.explanation);
        let more: String = more.map(|text| format!(", {}", indented(text))).collect();
        let _ = writeln!(out, "- {}: {}{more}", choice.id, choice.button);
        if let Some(text) = &choice.text {
            // One step further in than its label.
            let _ = writeln!(out, "  Text: {}", moved_in(text, "\n    "));
        }
        choice
            .media
            .iter()
            .for_each(|media| picture(out, "  ", media));
    }
}

fn recommended(out: &mut String, recommend: &Recommend) {
    let ids: Vec<&str> = recommend
        .option
        .iter()
        .chain(&recommend.options)
        .map(String::as_str)
        .collect();
    let ids = if ids.is_empty() {
        "none".to_string()
    } else {
        ids.join(", ")
    };
    let text = format!("{ids}. {} {}", recommend.short, recommend.reason);
    line(out, "Recommended by the session", &text);
}

fn line(out: &mut String, label: &str, text: &str) {
    let _ = writeln!(out, "{label}: {}", indented(text));
}

/// Further lines are moved in, so none of them can look like a label.
fn indented(text: &str) -> String {
    moved_in(text, "\n  ")
}

/// Everything that a terminal, an editor or a model may take for the end of a line counts as one.
fn moved_in(text: &str, start: &str) -> String {
    text.replace("\r\n", "\n")
        .replace(['\n', '\r', '\u{b}', '\u{c}', '\u{85}', '\u{2028}', '\u{2029}'], start)
}

fn picture(out: &mut String, before: &str, media: &Media) {
    let _ = writeln!(out, "{before}{} ({})", media.path, media.alt);
}
