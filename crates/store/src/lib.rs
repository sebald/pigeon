//! Pigeon's files: every question is a folder with a log, everything else is worked
//! out from it. See ARCHITECTURE.md. Nobody else touches these files.

mod check;
mod error;
mod log;
mod media;
mod store;
mod text;
mod thread;
mod types;

pub use check::check_question;
pub use error::Error;
pub use jiff::Timestamp;
pub use store::{Listening, Store, default_home};
pub use text::{ANSWERED, answer_text, answer_title, short_answer_text, thread_text};
pub use thread::answer_in_words;
pub use types::*;
