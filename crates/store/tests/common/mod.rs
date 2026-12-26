#![allow(dead_code)] // Every test file uses another part of this.

use std::path::{Path, PathBuf};

use pigeon_store::*;
use serde_json::{Value, json};
use tempfile::TempDir;

/// A home for Pigeon and a folder for the session, both gone after the test.
pub struct World {
    pub temp: TempDir,
    pub store: Store,
}

impl World {
    pub fn new() -> World {
        let temp = tempfile::tempdir().unwrap();
        let store = Store::open(temp.path().join("home")).unwrap();
        let world = World { temp, store };
        std::fs::create_dir(world.desk()).unwrap();
        world
    }

    /// Where the session keeps its pictures.
    pub fn desk(&self) -> PathBuf {
        self.temp.path().join("desk")
    }

    pub fn file(&self, name: &str, content: &[u8]) -> PathBuf {
        let path = self.desk().join(name);
        std::fs::write(&path, content).unwrap();
        path
    }

    pub fn log(&self, number: u32) -> PathBuf {
        self.temp
            .path()
            .join(format!("home/questions/{number}/log.jsonl"))
    }

    pub fn check(&self, question: &Value) -> Result<Question, Vec<String>> {
        check_question(&question.to_string(), &self.desk())
    }

    pub fn ask(&self, question: &Value, now: Timestamp) -> u32 {
        self.store
            .ask(self.check(question).unwrap(), None, now)
            .unwrap()
    }

    pub fn state(&self, number: u32, now: Timestamp) -> State {
        self.store.thread(number, now).unwrap().state
    }
}

/// Seconds after some fixed morning.
pub fn at(seconds: i64) -> Timestamp {
    Timestamp::from_second(1_798_300_800 + seconds).unwrap()
}

pub fn question() -> Value {
    json!({
        "session": "Pip's hat", "project": "Snowfall", "work": "pip-hat",
        "title": "Which hat should Pip get?",
        "context": "You wanted Pip to look fancier.",
        "options": [
            { "id": "A", "button": "Use A", "caption": "Tall" },
            { "id": "B", "button": "Use B" }
        ],
        "recommend": { "option": "A", "short": "I'd take A.", "reason": "He looks happier." },
        "blocked": false, "visual": false
    })
}

pub fn with(mut question: Value, field: &str, value: Value) -> Value {
    question[field] = value;
    question
}

pub fn pick(number: u32, revision: u32, option: &str) -> AnswerInput {
    AnswerInput {
        number,
        revision,
        option: Some(option.into()),
        options: None,
        parts: Vec::new(),
        note: None,
    }
}

pub fn png(width: u32, height: u32) -> Vec<u8> {
    let mut file = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();
    file.extend(width.to_be_bytes());
    file.extend(height.to_be_bytes());
    file.extend(b"\x08\x06\0\0\0\0\0\0\0");
    file
}

fn mp4_box(name: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut out = (body.len() as u32 + 8).to_be_bytes().to_vec();
    out.extend(name);
    out.extend(body);
    out
}

/// A video with a sound track first, as real ones often have.
pub fn mp4(brand: &[u8; 4], width: u16, height: u16, turned: bool) -> Vec<u8> {
    let track = |width: u16, height: u16| {
        let mut header = vec![0; 40];
        let one = 0x0001_0000u32;
        let (a, b, c, d) = if turned {
            (0, one, one, 0)
        } else {
            (one, 0, 0, one)
        };
        for value in [a, b, 0, c, d, 0, 0, 0, 0x4000_0000] {
            header.extend(value.to_be_bytes());
        }
        header.extend((u32::from(width) << 16).to_be_bytes());
        header.extend((u32::from(height) << 16).to_be_bytes());
        mp4_box(b"trak", &mp4_box(b"tkhd", &header))
    };
    let mut file = mp4_box(b"ftyp", brand);
    file.extend(mp4_box(b"mdat", &[7; 100]));
    file.extend(mp4_box(
        b"moov",
        &[track(0, 0), track(width, height)].concat(),
    ));
    file
}

/// Like a browser records it: the outer length is unknown.
pub fn webm(width: u16, height: u16) -> Vec<u8> {
    let element = |id: &[u8], body: &[u8]| [id, &[0x80 | body.len() as u8], body].concat();
    let video = element(
        &[0xE0],
        &[
            element(&[0xB0], &width.to_be_bytes()),
            element(&[0xBA], &height.to_be_bytes()),
        ]
        .concat(),
    );
    let track = element(&[0xAE], &[element(&[0xD7], &[1]), video].concat());
    let mut file = element(&[0x1A, 0x45, 0xDF, 0xA3], &element(&[0x42, 0x82], b"webm"));
    file.extend([0x18, 0x53, 0x80, 0x67, 0x01]);
    file.extend([0xFF; 7]);
    file.extend(element(&[0x16, 0x54, 0xAE, 0x6B], &track));
    file
}

pub fn exists(path: &str) -> bool {
    Path::new(path).is_file()
}
