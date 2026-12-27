//! The examples in the skill `/pigeon` are what sessions copy, so each one has to
//! be a question that Pigeon takes.

mod common;

use std::path::Path;

use pigeon_store::check_question;
use serde_json::{Value, json};

fn examples(file: &str) -> Vec<Value> {
    let skill = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../plugin/skills/pigeon");
    let text = std::fs::read_to_string(skill.join(file)).unwrap();
    let blocks = text.split("```json\n").skip(1);
    let example = |block: &str| {
        let block = block.split("```").next().unwrap().trim();
        // Most of them show only what is special about them.
        let whole = if block.starts_with('{') { block.to_string() } else { format!("{{{block}}}") };
        serde_json::from_str(&whole).unwrap_or_else(|error| panic!("{file}: {error}\n{block}"))
    };
    blocks.map(example).collect()
}

#[test]
fn every_example_in_the_skill_is_a_question_pigeon_takes() {
    let folder = tempfile::tempdir().unwrap();
    let pictures = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../design/examples");
    for (name, picture) in [("today.png", "hat-today.png"), ("a.png", "hat-a.png"), ("b.png", "hat-b.png")] {
        std::fs::copy(pictures.join(picture), folder.path().join(name)).unwrap();
    }
    let video = common::mp4(b"isom", 640, 360, false);
    std::fs::write(folder.path().join("before-after.mp4"), video).unwrap();
    let files = ["SKILL.md", "final.md", "parts.md", "text.md"].map(examples);
    assert!(files.iter().all(|found| !found.is_empty()), "a file without an example");
    let all = files.concat();
    for example in all {
        let mut question = json!({
            "session": "Test", "project": "Test", "work": "test", "title": "Test?", "context": "Test.",
            "blocked": false, "visual": false,
        });
        for (name, value) in example.as_object().unwrap() {
            question[name] = value.clone();
        }
        // The example shows one part and says that two are needed.
        if let Some(parts) = question.get_mut("parts").and_then(Value::as_array_mut)
            && parts.len() == 1
        {
            parts.push(parts[0].clone());
        }
        if let Err(problems) = check_question(&question.to_string(), folder.path()) {
            panic!("{}: {problems:#?}", question["title"]);
        }
    }
}
