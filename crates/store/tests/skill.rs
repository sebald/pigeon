//! The examples in the skill `/pigeon` are what sessions copy, so each one has to
//! be a question that Pigeon takes.

mod common;

use std::path::Path;

use pigeon_store::check_question;
use serde_json::{Value, json};

fn examples_at(path: &Path) -> Vec<Value> {
    let text = std::fs::read_to_string(path).unwrap();
    let blocks = text.split("```json\n").skip(1);
    let example = |block: &str| {
        let block = block.split("```").next().unwrap().trim();
        // Most of them show only what is special about them.
        let whole = if block.starts_with('{') { block.to_string() } else { format!("{{{block}}}") };
        serde_json::from_str(&whole).unwrap_or_else(|error| panic!("{}: {error}\n{block}", path.display()))
    };
    blocks.map(example).collect()
}

fn skill_files() -> Vec<std::path::PathBuf> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let claude = root.join("plugin/skills/pigeon");
    vec![
        claude.join("SKILL.md"),
        claude.join("final.md"),
        claude.join("parts.md"),
        claude.join("text.md"),
        root.join("antigravity/skills/pigeon/SKILL.md"),
    ]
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
    let files: Vec<_> = skill_files().iter().map(|path| examples_at(path)).collect();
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
        // They show whole paths, as sessions should give them. Here the pictures lie somewhere else.
        let folders = ["/tmp/pip", "/tmp/checkout"];
        let question_text = folders.iter().fold(question.to_string(), |text, made_up| text.replace(made_up, folder.path().to_str().unwrap()));
        assert_eq!(question_text.matches(r#""path":""#).count(), question_text.matches(r#""path":"/"#).count(), "a path that isn't whole");
        if let Err(problems) = check_question(&question_text, folder.path()) {
            panic!("{}: {problems:#?}", question["title"]);
        }
    }
}

/// Sessions put the question between two of them in a command. One inside would end it there,
/// and the shell would take what follows for commands.
#[test]
fn no_example_has_an_apostrophe_that_would_end_the_command() {
    for path in skill_files() {
        let text = std::fs::read_to_string(&path).unwrap();
        for block in text.split("```json\n").skip(1) {
            let block = block.split("```").next().unwrap();
            assert!(!block.contains('\''), "{}: write \\u0027 instead\n{block}", path.display());
        }
    }
}

/// These run without a prompt once the skill is loaded. The user agreed to exactly them (P30, 2026-12-28).
#[test]
fn the_skill_allows_only_the_commands_for_questions() {
    let skill = include_str!("../../../plugin/skills/pigeon/SKILL.md");
    let allowed = skill.lines().find_map(|line| line.strip_prefix("allowed-tools: ")).unwrap();
    let commands = ["ask", "wait", "update", "withdraw", "show", "answers"].map(|name| format!("Bash(pigeon {name} *)"));
    assert_eq!(allowed, commands.join(", "));
}

#[test]
fn antigravity_shared_skill_references_match_claude_and_bundle_conf_has_no_duplicate_keys() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let plugin: Value = serde_json::from_str(&std::fs::read_to_string(root.join("antigravity/plugin.json")).unwrap()).unwrap();
    assert_eq!(plugin["name"].as_str(), Some("pigeon"));
    assert!(plugin["version"].as_str().is_some_and(|v| !v.is_empty()));
    let hooks: Value = serde_json::from_str(&std::fs::read_to_string(root.join("antigravity/hooks.json")).unwrap()).unwrap();
    let start_cmd = hooks["pigeon"]["SessionStart"][0]["command"].as_str().unwrap();
    let pre_cmd = hooks["pigeon"]["PreInvocation"][0]["command"].as_str().unwrap();
    assert!(start_cmd.contains("antigravity-start") && start_cmd.contains("printf '{}'"), "{start_cmd}");
    assert!(pre_cmd.contains("antigravity-pre-invocation") && pre_cmd.contains("printf '{}'"), "{pre_cmd}");
    for file in ["text.md", "parts.md", "final.md"] {
        let claude = std::fs::read(root.join("plugin/skills/pigeon").join(file)).unwrap();
        let agy = std::fs::read(root.join("antigravity/skills/pigeon").join(file)).unwrap();
        assert_eq!(claude, agy, "antigravity/skills/pigeon/{file} drifted from plugin/skills/pigeon/{file}");
    }
    // Check raw JSON text so serde_json cannot silently overwrite duplicate resource keys.
    let conf = std::fs::read_to_string(root.join("src-tauri/bundle.conf.json")).unwrap();
    let resources_start = conf.find("\"resources\"").unwrap();
    let resources_block = &conf[resources_start..];
    let mut keys = std::collections::HashSet::new();
    for line in resources_block.lines().skip(1) {
        let trimmed = line.trim();
        if trimmed.starts_with('}') {
            break;
        }
        if let Some((key, _)) = trimmed.split_once(':') {
            assert!(keys.insert(key.trim().to_string()), "duplicate key in bundle.conf.json resources: {key}");
        }
    }
}
