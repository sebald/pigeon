//! Works out a thread from its events. No files, no clock: the same function
//! decides whether a new event may be written and what an old log means.

use jiff::Timestamp;

use crate::error::Error;
use crate::log::{Event, What};
use crate::types::{Answer, Author, Choice, Question, Message, PickedUp, Round, State, Thread};

/// `None` for a log without a complete event: the question was never sent.
pub(crate) fn replay(
    number: u32,
    events: Vec<Event>,
    now: Timestamp,
) -> Result<Option<Thread>, Error> {
    let mut thread = None;
    for event in events {
        thread = Some(apply(number, thread, event)?);
    }
    if let Some(thread) = &mut thread {
        let_time_pass(thread, now);
    }
    Ok(thread)
}

fn let_time_pass(thread: &mut Thread, now: Timestamp) {
    let due = thread
        .answer
        .as_ref()
        .is_some_and(|answer| now >= answer.deliver_at);
    if thread.state == State::Answered && due {
        thread.state = State::Delivered;
    }
}

pub(crate) fn apply(number: u32, before: Option<Thread>, event: Event) -> Result<Thread, Error> {
    let Event { at, what } = event;
    let Some(mut thread) = before else {
        return match what {
            What::Asked { question, revision: 1 } => Ok(first(number, question, at)),
            _ => Err(Error::Broken(format!(
                "The log of P{number} doesn't start with a question."
            ))),
        };
    };
    let_time_pass(&mut thread, at);

    match what {
        What::Asked { question, revision } => {
            allow(&thread, &[State::Delivered, State::Done])?;
            next_revision(&mut thread, revision)?;
            remember(&mut thread, question);
            thread.state = State::Waiting;
            thread.asked_at = at;
            thread.change = None;
        }
        What::Updated {
            question,
            revision,
            change,
        } => {
            allow(&thread, &[State::Waiting])?;
            next_revision(&mut thread, revision)?;
            thread.question = question;
            thread.change = Some(change);
        }
        What::Withdrawn { reason } => {
            allow(&thread, &[State::Waiting])?;
            thread.state = State::Withdrawn;
            let message = Message {
                from: Author::Session,
                at,
                text: format!("Withdrawn: {reason}"),
                media: Vec::new(),
            };
            thread.history.insert(0, message);
        }
        What::Answered {
            revision,
            option,
            options,
            parts,
            note,
            deliver_at,
        } => {
            allow(&thread, &[State::Waiting])?;
            if revision != thread.revision {
                return Err(Error::Stale(number));
            }
            thread.state = State::Answered;
            thread.answer = Some(Answer {
                revision,
                option,
                options,
                parts,
                note,
                at,
                deliver_at,
            });
        }
        What::Undone => {
            if thread.state != State::Answered {
                return Err(Error::NotNow(format!(
                    "There is nothing to undo, the answer to P{number} is already on its way or was never given."
                )));
            }
            thread.state = State::Waiting;
            thread.answer = None;
        }
        What::PickedUp { session_id } => {
            if thread.state != State::Delivered {
                return Err(Error::NotNow(format!(
                    "P{number} has no answer that is waiting to be picked up."
                )));
            }
            thread.state = State::Done;
            thread.reached_asker = session_id.is_some() && session_id == thread.question.session_id;
            thread.picked_up = Some(PickedUp { at, session_id });
        }
    }
    Ok(thread)
}

fn first(number: u32, question: Question, at: Timestamp) -> Thread {
    Thread {
        number,
        revision: 1,
        state: State::Waiting,
        question,
        asked_at: at,
        change: None,
        answer: None,
        history: Vec::new(),
        rounds: Vec::new(),
        listening: false,
        reached_asker: false,
        picked_up: None,
    }
}

fn next_revision(thread: &mut Thread, revision: u32) -> Result<(), Error> {
    if revision != thread.revision + 1 {
        return Err(Error::Broken(format!(
            "The log of P{} jumps from revision {} to {revision}.",
            thread.number, thread.revision
        )));
    }
    thread.revision = revision;
    Ok(())
}

/// Puts the next question in the place of the finished one, which moves into the history with its answer.
fn remember(thread: &mut Thread, next: Question) {
    let asked = Message {
        from: Author::Session,
        at: thread.asked_at,
        text: format!("{} {}", thread.question.title, thread.question.context),
        media: thread.question.all_media().cloned().collect(),
    };
    thread.history.insert(0, asked);
    if let Some(answer) = thread.answer.take() {
        let message = Message {
            from: Author::User,
            at: answer.at,
            text: answer_in_words(&thread.question, &answer),
            media: Vec::new(),
        };
        thread.history.insert(0, message);
        let question = std::mem::replace(&mut thread.question, next);
        thread.rounds.insert(0, Round { question, asked_at: thread.asked_at, answer });
    } else {
        thread.question = next;
    }
}

/// `Use A`, `Use A, "a bit darker"` or `Neither, start over`, like the page does it.
pub fn answer_in_words(question: &Question, answer: &Answer) -> String {
    if !answer.parts.is_empty() {
        let parts = question.parts.iter().zip(&answer.parts);
        let mut lines: Vec<String> = parts
            .map(|(part, answer)| {
                let button = answer.option.as_deref().map(|id| button(&part.options, id));
                let words = with_note(button, answer.note.as_deref());
                format!("{} {words}", part.title)
            })
            .collect();
        lines.extend(answer.note.as_ref().map(|note| format!("\"{note}\"")));
        return lines.join("\n");
    }
    let chosen = match &answer.options {
        Some(ids) if ids.is_empty() => Some("None of them".to_string()),
        Some(ids) => {
            let buttons: Vec<_> = ids.iter().map(|id| button(&question.options, id)).collect();
            Some(buttons.join(", "))
        }
        None => answer.option.as_deref().map(|id| button(&question.options, id)),
    };
    with_note(chosen, answer.note.as_deref())
}

pub(crate) fn button(options: &[Choice], id: &str) -> String {
    let choice = options.iter().find(|choice| choice.id == id);
    choice.map_or(id, |choice| &choice.button).to_string()
}

fn with_note(button: Option<String>, note: Option<&str>) -> String {
    match (button, note) {
        (Some(button), Some(note)) => format!("{button}, \"{note}\""),
        (Some(button), None) => button,
        (None, note) => note.unwrap_or_default().to_string(),
    }
}

/// The error says what a session should do instead.
fn allow(thread: &Thread, states: &[State]) -> Result<(), Error> {
    if states.contains(&thread.state) {
        return Ok(());
    }
    let p = format!("P{}", thread.number);
    Err(Error::NotNow(match thread.state {
        State::Waiting => format!(
            "{p} is still waiting for an answer. Change it with: pigeon update {p} question.json --change \"...\""
        ),
        State::Answered | State::Delivered => {
            format!("{p} has just been answered. Read the answer first: pigeon wait {p}")
        }
        State::Done => format!(
            "{p} is finished. Ask again in the same thread with: pigeon ask question.json --reply-to {p}"
        ),
        State::Withdrawn => {
            format!("{p} was withdrawn. Send a new question with: pigeon ask question.json")
        }
    }))
}
