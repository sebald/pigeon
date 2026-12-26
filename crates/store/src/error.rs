use std::fmt;
use std::io;

#[derive(Debug)]
pub enum Error {
    /// Everything that is wrong with the question, one sentence each.
    Question(Vec<String>),
    NoSuchQuestion(u32),
    /// The answer was given to an older version of the question.
    Stale(u32),
    /// The question is in a state where this can't happen. Says what to do instead.
    NotNow(String),
    /// A `pigeon wait` is already running for the question.
    AlreadyListening(u32),
    /// A file of Pigeon can't be understood.
    Broken(String),
    Io(io::Error),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Error::Question(problems) => {
                write!(f, "The question was not sent. Fix this and send it again:")?;
                problems
                    .iter()
                    .try_for_each(|problem| write!(f, "\n- {problem}."))
            }
            Error::NoSuchQuestion(number) => write!(f, "There is no question P{number}."),
            Error::Stale(number) => write!(
                f,
                "P{number} was updated in the meantime. Look at the new version and answer again."
            ),
            Error::NotNow(text) | Error::Broken(text) => f.write_str(text),
            Error::AlreadyListening(number) => write!(
                f,
                "Another `pigeon wait P{number}` is already running. It gets the answer, so don't start a second one."
            ),
            Error::Io(error) => write!(f, "Pigeon can't read or write its files: {error}"),
        }
    }
}

impl std::error::Error for Error {}

impl From<io::Error> for Error {
    fn from(error: io::Error) -> Self {
        Error::Io(error)
    }
}
