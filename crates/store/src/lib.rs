//! Pigeon's files: every mail is a folder with a log, everything else is worked
//! out from it. See ARCHITECTURE.md. Nobody else touches these files.

mod check;
mod error;
mod log;
mod media;
mod store;
mod text;
mod thread;
mod types;

pub use check::check_mail;
pub use error::Error;
pub use jiff::Timestamp;
pub use store::{Listening, Store, default_home};
pub use text::{answer_text, thread_text};
pub use types::*;
