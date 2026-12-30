//! What the app and the command see. `src/types.gen.ts` is generated from this
//! file, see the test at the bottom.

use jiff::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum MediaKind {
    Image,
    Video,
}

/// In a [`Thread`], `path` is the absolute path of Pigeon's own copy.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Media {
    pub path: String,
    pub alt: String,
    #[cfg_attr(test, ts(inline))]
    pub kind: MediaKind,
    pub width: u32,
    pub height: u32,
    /// Content digest computed outside the global lock for O(1) retry deduplication.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(test, ts(skip))]
    pub sha256: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Confirm {
    pub title: String,
    pub text: String,
}

// Called `Option` in TypeScript. Here that name would hide Rust's own.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[cfg_attr(test, ts(rename = "Option"))]
#[serde(rename_all = "camelCase")]
pub struct Choice {
    pub id: String,
    pub button: String,
    /// Under a picture.
    pub caption: Option<String>,
    /// What it means to take this one. Only for options without a picture.
    pub explanation: Option<String>,
    /// The answer itself, if one chooses between texts. Never together with a picture.
    pub text: Option<String>,
    pub media: Option<Media>,
    pub confirm: Option<Confirm>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Recommend {
    /// null if several can be chosen, then `options` has them.
    pub option: Option<String>,
    #[serde(default)]
    pub options: Vec<String>,
    pub short: String,
    pub reason: String,
}

/// One of a few questions that belong together and are answered together.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Part {
    pub title: String,
    pub context: Option<String>,
    pub options: Vec<Choice>,
    pub recommend: Recommend,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Question {
    pub session: String,
    pub project: String,
    pub work: String,
    pub title: String,
    pub context: String,
    /// A draft the user should read, like a reply that is to be sent.
    pub text: Option<String>,
    pub options: Vec<Choice>,
    /// Any number of the options can be chosen, also none.
    #[serde(default)]
    pub several: bool,
    pub recommend: Option<Recommend>,
    /// Then the question itself has no options.
    #[serde(default)]
    pub parts: Vec<Part>,
    pub blocked: bool,
    pub visual: bool,
    pub media: Vec<Media>,
    pub facts: Vec<(String, String)>,
    pub pull_request: Option<String>,
    pub details: Option<String>,
    /// Added by the command, needed to reopen the session. The page has no use for it.
    #[cfg_attr(test, ts(skip))]
    pub session_id: Option<String>,
    /// The folder the session runs in.
    #[cfg_attr(test, ts(skip))]
    pub cwd: Option<String>,
    /// Optional caller-supplied correlation token for deterministic `ask --token` / `wait --token` pairing.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(test, ts(skip))]
    pub token: Option<String>,
}

impl Question {
    pub fn choice(&self, id: &str) -> Option<&Choice> {
        self.options.iter().find(|choice| choice.id == id)
    }

    pub(crate) fn all_media(&self) -> impl Iterator<Item = &Media> {
        let of_options = self
            .options
            .iter()
            .filter_map(|choice| choice.media.as_ref());
        of_options.chain(&self.media)
    }
}

/// The answer to one of the parts: an option, or the user's own words.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct PartAnswer {
    pub option: Option<String>,
    pub note: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Answer {
    pub revision: u32,
    pub option: Option<String>,
    /// Only if several could be chosen. Empty: none of them.
    pub options: Option<Vec<String>>,
    /// One for each part of the question.
    pub parts: Vec<PartAnswer>,
    pub note: Option<String>,
    #[cfg_attr(test, ts(type = "string"))]
    pub at: Timestamp,
    #[cfg_attr(test, ts(type = "string"))]
    pub deliver_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum Author {
    Session,
    User,
}

/// Earlier messages, newest first.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Message {
    #[cfg_attr(test, ts(inline))]
    pub from: Author,
    #[cfg_attr(test, ts(type = "string"))]
    pub at: Timestamp,
    pub text: String,
    pub media: Vec<Media>,
}

/// An earlier question of the thread, as it stood when it was answered, with its own pictures.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Round {
    pub question: Question,
    #[cfg_attr(test, ts(type = "string"))]
    pub asked_at: Timestamp,
    pub answer: Answer,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum State {
    Waiting,
    Answered,
    Delivered,
    Done,
    Withdrawn,
}

impl State {
    /// The session that asked still has to hear the answer.
    pub fn is_open(self) -> bool {
        match self {
            State::Waiting | State::Answered | State::Delivered => true,
            State::Done | State::Withdrawn => false,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Thread {
    pub number: u32,
    pub revision: u32,
    pub state: State,
    pub question: Question,
    /// When the current question was asked. Updates don't change it.
    #[cfg_attr(test, ts(type = "string"))]
    pub asked_at: Timestamp,
    /// What changed in the last update, if the user hasn't answered since.
    pub change: Option<String>,
    pub answer: Option<Answer>,
    /// In words, for the command.
    pub history: Vec<Message>,
    /// The same for the page, newest first.
    pub rounds: Vec<Round>,
    /// A `pigeon wait` is running for it.
    pub listening: bool,
    /// The last answer that was picked up went to the session that asked, not to another one.
    pub reached_asker: bool,
    /// The last time an answer in it was picked up. The page has no use for it.
    #[serde(skip)]
    #[cfg_attr(test, ts(skip))]
    pub picked_up: Option<PickedUp>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct PickedUp {
    pub at: Timestamp,
    pub session_id: Option<String>,
}

/// A question whose files can't be read. `problem` says why.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Damaged {
    pub number: u32,
    pub problem: String,
}

/// `waiting` has the longest waiting first, by `asked_at`. The page puts it in the order the user wants.
/// `answered` has the newest answer first, also those that can still be taken back.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Inbox {
    pub waiting: Vec<Thread>,
    pub not_picked_up: Vec<Thread>,
    pub answered: Vec<Thread>,
    pub damaged: Vec<Damaged>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub theme: Theme,
    /// What takes the recommendation. Merging and the like always ask again, with other keys.
    pub accept_with: AcceptWith,
    pub letter_keys: bool,
    pub undo_seconds: u32,
    /// null: never.
    pub delete_after_days: Option<u32>,
    pub sidebar_open: bool,
    /// The picture or icon left of each title in the list.
    pub list_pictures: bool,
    /// Of the questions that wait.
    pub inbox_order: InboxOrder,
    /// In the empty inbox. false: it is simply there.
    pub pigeon_pops_up: bool,
    /// The recommended row in a list of options is tinted, not only labelled.
    pub recommended_stands_out: bool,
    /// How the options are shown if they are texts.
    pub texts_to_choose: TextsToChoose,
    /// One when the first question comes into an empty inbox.
    pub notifications: bool,
    /// Looks for a new version by itself and loads it. It never restarts by itself.
    pub automatic_updates: bool,
    /// Every session is told at its start to ask here, without `/pigeon`. Only the user turns it on.
    pub all_sessions_ask: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum Theme {
    System,
    Light,
    Dark,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum AcceptWith {
    CommandReturn,
    Return,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum InboxOrder {
    /// The longest waiting on top.
    OldestFirst,
    /// Then those that were asked again, then the longest waiting.
    BlockedFirst,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum TextsToChoose {
    /// Like pictures, each opens large.
    SideBySide,
    /// One whole text, and a list to go through them.
    OneAtATime,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            theme: Theme::System,
            accept_with: AcceptWith::CommandReturn,
            letter_keys: true,
            undo_seconds: 10,
            delete_after_days: Some(14),
            sidebar_open: true,
            list_pictures: true,
            inbox_order: InboxOrder::BlockedFirst,
            pigeon_pops_up: true,
            recommended_stands_out: false,
            texts_to_choose: TextsToChoose::SideBySide,
            notifications: true,
            automatic_updates: true,
            all_sessions_ask: false,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AnswerInput {
    pub number: u32,
    pub revision: u32,
    pub option: Option<String>,
    #[serde(default)]
    pub options: Option<Vec<String>>,
    #[serde(default)]
    pub parts: Vec<PartAnswer>,
    pub note: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum AnswerError {
    /// The question was updated, the user answered an older version.
    Stale,
    NotWaiting,
    Io {
        message: String,
    },
}

#[cfg(test)]
mod tests {
    use super::*;
    use ts_rs::{Config, TS};

    fn declare<T: TS>(config: &Config, out: &mut String) {
        if let Some(docs) = T::docs() {
            out.push_str(&docs);
        }
        out.push_str(&format!("export {}\n", T::decl(config)));
    }

    /// `UPDATE_TYPES=1 cargo test -p pigeon-store types` writes the file.
    #[test]
    fn typescript_types_are_up_to_date() {
        let config = Config::default();
        let mut wanted = "// Generated from crates/store. Do not edit.\n".to_string();
        declare::<Media>(&config, &mut wanted);
        declare::<Confirm>(&config, &mut wanted);
        declare::<Choice>(&config, &mut wanted);
        declare::<Recommend>(&config, &mut wanted);
        declare::<Part>(&config, &mut wanted);
        declare::<Question>(&config, &mut wanted);
        declare::<PartAnswer>(&config, &mut wanted);
        declare::<Answer>(&config, &mut wanted);
        declare::<Message>(&config, &mut wanted);
        declare::<Round>(&config, &mut wanted);
        declare::<State>(&config, &mut wanted);
        declare::<Thread>(&config, &mut wanted);
        declare::<Damaged>(&config, &mut wanted);
        declare::<Inbox>(&config, &mut wanted);
        declare::<Theme>(&config, &mut wanted);
        declare::<AcceptWith>(&config, &mut wanted);
        declare::<InboxOrder>(&config, &mut wanted);
        declare::<TextsToChoose>(&config, &mut wanted);
        declare::<Settings>(&config, &mut wanted);
        declare::<AnswerInput>(&config, &mut wanted);
        declare::<AnswerError>(&config, &mut wanted);

        let file = concat!(env!("CARGO_MANIFEST_DIR"), "/../../src/types.gen.ts");
        if std::env::var_os("UPDATE_TYPES").is_some() {
            std::fs::write(file, &wanted).unwrap();
        }
        let found = std::fs::read_to_string(file).unwrap();
        assert!(
            found == wanted,
            "src/types.gen.ts is out of date. Run: UPDATE_TYPES=1 cargo test -p pigeon-store types"
        );
    }
}
