//! The log of one question: one event per line. An event counts once its line
//! break is written, so a line cut off by a crash never happened.

use std::fs::{File, OpenOptions};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::path::Path;

use jiff::Timestamp;
use serde::{Deserialize, Serialize};

use crate::types::{PartAnswer, Question};

/// Current event log schema version. Older logs without `"v"` default to 1.
pub(crate) const SCHEMA_VERSION: u32 = 1;

fn default_version() -> u32 {
    SCHEMA_VERSION
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Event {
    #[serde(default = "default_version")]
    pub v: u32,
    pub at: Timestamp,
    #[serde(flatten)]
    pub what: What,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub(crate) enum What {
    Asked {
        question: Question,
        revision: u32,
    },
    Updated {
        question: Question,
        revision: u32,
        change: String,
    },
    Withdrawn {
        reason: String,
    },
    Answered {
        revision: u32,
        #[serde(skip_serializing_if = "Option::is_none")]
        option: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        options: Option<Vec<String>>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        parts: Vec<PartAnswer>,
        #[serde(skip_serializing_if = "Option::is_none")]
        note: Option<String>,
        deliver_at: Timestamp,
    },
    Undone,
    PickedUp {
        #[serde(skip_serializing_if = "Option::is_none")]
        session_id: Option<String>,
    },
}

pub(crate) fn read(path: &Path) -> io::Result<Vec<Event>> {
    let content = std::fs::read(path)?;
    content[..complete(&content)]
        .split_inclusive(|byte| *byte == b'\n')
        .enumerate()
        .map(|(index, line)| {
            let event: Event = serde_json::from_slice(line).map_err(|error| {
                let text = format!("line {} can't be understood: {error}", index + 1);
                io::Error::new(io::ErrorKind::InvalidData, text)
            })?;
            if event.v > SCHEMA_VERSION {
                let text = format!(
                    "line {} uses schema version {}, newer than supported version {SCHEMA_VERSION}",
                    index + 1,
                    event.v
                );
                return Err(io::Error::new(io::ErrorKind::InvalidData, text));
            }
            Ok(event)
        })
        .collect()
}

/// Only call this while holding the store's lock.
pub(crate) fn append(path: &Path, event: &Event) -> io::Result<()> {
    let mut file = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path)?;
    drop_cut_off_line(&mut file)?;
    let mut line = serde_json::to_vec(event)?;
    line.push(b'\n');
    file.write_all(&line)?;
    file.sync_data()
}

/// Leaves the file positioned at its end.
fn drop_cut_off_line(file: &mut File) -> io::Result<()> {
    let mut content = Vec::new();
    file.read_to_end(&mut content)?;
    let complete = complete(&content);
    if complete < content.len() {
        file.set_len(complete as u64)?;
        file.seek(SeekFrom::Start(complete as u64))?;
    }
    Ok(())
}

/// How many bytes belong to complete lines.
fn complete(content: &[u8]) -> usize {
    content
        .iter()
        .rposition(|byte| *byte == b'\n')
        .map_or(0, |at| at + 1)
}
