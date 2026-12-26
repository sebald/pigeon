//! What a question must look like, and what happens to its pictures.

mod common;

use std::fs;
use std::os::unix::fs::symlink;

use common::*;
use pigeon_store::*;
use serde_json::{Value, json};

fn picture(path: &str) -> Value {
    json!([{ "path": path, "alt": "Pip" }])
}

/// The only problem with this question.
fn problem(world: &World, question: &Value) -> String {
    let problems = world.check(question).unwrap_err();
    assert_eq!(problems.len(), 1, "{problems:?}");
    problems.into_iter().next().unwrap()
}

#[test]
fn the_smallest_question_is_fine() {
    let world = World::new();
    let small = json!({
        "session": "s", "project": "p", "work": "w", "title": "Why?", "context": "c",
        "blocked": false, "visual": false
    });
    let question = world.check(&small).unwrap();
    assert_eq!(question.recommend, None);
    assert!(question.options.is_empty() && question.facts.is_empty());
}

#[test]
fn everything_wrong_is_said_at_once() {
    let world = World::new();
    let bad = json!({
        "session": "", "project": "a\nb", "title": "x".repeat(91), "context": "y".repeat(501),
        "options": [
            { "id": "C", "button": "Use C" },
            { "id": "comments", "button": "See my comments" },
            { "id": "Z", "button": "Use Z", "media": { "path": "no.png", "alt": "" } }
        ],
        "recommend": { "option": "A", "short": "s" },
        "visual": true,
        "facts": [["a", 1], ["b"]],
        "pullRequest": "https://evil.example/o/r/pull/12",
        "recomend": {}
    });
    let problems = world.check(&bad).unwrap_err();
    let expected = [
        "`recomend` isn't a field",
        "`session` is missing",
        "`project` must be one line",
        "`work` is missing",
        "share the key C",
        "`options[2].id` is \"Z\"",
        "`options[2].media.alt` is missing",
        "\"no.png\" doesn't exist",
        "there is no such option",
        "`recommend.reason` is missing",
        "`blocked` must be true or false",
        "`facts[0]`",
        "`facts[1]`",
        "`pullRequest`",
        "`title` has 91 characters",
        "`context` has 501 characters",
    ];
    for text in expected {
        let found = problems.iter().filter(|p| p.contains(text)).count();
        assert_eq!(found, 1, "{text} in {problems:#?}");
    }
    assert_eq!(problems.len(), expected.len(), "{problems:#?}");
}

#[test]
fn limits_count_characters_and_include_the_last_one() {
    let world = World::new();
    let longest = with(question(), "title", json!("ä".repeat(90)));
    world.check(&longest).unwrap();
}

#[test]
fn options_and_recommendation_belong_together() {
    let world = World::new();
    let without = with(question(), "recommend", Value::Null);
    assert!(problem(&world, &without).contains("`recommend` is missing"));
    let alone = with(question(), "options", json!([]));
    assert!(problem(&world, &alone).contains("needs options"));
    let button = |id: &str| json!({ "id": id, "button": "b" });
    let many = ["A", "B", "C", "D", "E", "F", "G", "yes"].map(button);
    assert!(problem(&world, &with(question(), "options", json!(many))).contains("at most 7"));
}

#[test]
fn a_visual_question_needs_a_picture() {
    let world = World::new();
    let visual = with(question(), "visual", json!(true));
    assert!(problem(&world, &visual).contains("no picture"));
    let empty = with(visual.clone(), "media", json!([]));
    assert!(problem(&world, &empty).contains("no picture"));
    // One problem is enough for a wrong path.
    let wrong = with(visual.clone(), "media", picture("no.png"));
    assert!(problem(&world, &wrong).contains("doesn't exist"));

    world.file("pip.png", &png(3, 4));
    world
        .check(&with(visual, "media", picture("pip.png")))
        .unwrap();
}

#[test]
fn broken_json_says_where() {
    let problems = check_question("{\n \"session\": }", &World::new().desk()).unwrap_err();
    assert!(problems[0].contains("line 2"), "{problems:?}");
}

#[test]
fn every_allowed_kind_is_recognised_with_its_size() {
    let world = World::new();
    let gif = b"GIF89a\x05\0\x06\0\0\0\0";
    let jpg = b"\xFF\xD8\xFF\xE0\0\x04\0\0\xFF\xC0\0\x11\x08\0\x06\0\x05\x03\0\0\0\0\0\0\0\0\0";
    let webp = b"RIFF\x1e\0\0\0WEBPVP8X\x0a\0\0\0\0\0\0\0\x04\0\0\x05\0\0\0\0\0\0";
    let files: [(&str, Vec<u8>, MediaKind); 7] = [
        ("png", png(5, 6), MediaKind::Image),
        ("gif", gif.to_vec(), MediaKind::Image),
        ("jpg", jpg.to_vec(), MediaKind::Image),
        ("webp", webp.to_vec(), MediaKind::Image),
        ("mp4", mp4(b"isom", 5, 6, false), MediaKind::Video),
        ("mov", mp4(b"qt  ", 6, 5, true), MediaKind::Video),
        ("webm", webm(5, 6), MediaKind::Video),
    ];
    for (extension, content, kind) in files {
        // The name lies on purpose, only the content counts.
        world.file("media.txt", &content);
        let p = world.ask(&with(question(), "media", picture("media.txt")), at(0));
        let media = world.store.thread(p, at(0)).unwrap().question.media.remove(0);
        assert_eq!((media.width, media.height), (5, 6), "{extension}");
        assert_eq!(media.kind, kind);
        assert!(
            media
                .path
                .ends_with(&format!("/questions/{p}/media/r1-1.{extension}"))
        );
        assert_eq!(fs::read(&media.path).unwrap(), content);
    }
}

#[test]
fn wrong_files_are_refused() {
    let world = World::new();
    world.file("text.png", b"I am not a picture");
    world.file(
        "drawing.svg",
        b"<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>",
    );
    world.file("empty.png", b"");
    world.file("cut.png", &png(5, 6)[..15]);
    world.file("photo.mp4", b"\0\0\0\x10ftypheic\0\0\0\0");
    fs::create_dir(world.desk().join("folder.png")).unwrap();
    symlink("text.png", world.desk().join("link.png")).unwrap();
    symlink("nowhere.png", world.desk().join("dangling.png")).unwrap();
    for name in [
        "text.png",
        "drawing.svg",
        "empty.png",
        "cut.png",
        "photo.mp4",
        "folder.png",
        "link.png",
        "dangling.png",
        "a\0b.png",
    ] {
        let text = problem(&world, &with(question(), "media", picture(name)));
        assert!(text.contains("media[0].path"), "{text}");
    }
}

#[test]
fn copies_stay_inside_the_question_whatever_the_file_is_called() {
    let world = World::new();
    let outside = world.temp.path().join("outside.png");
    fs::write(&outside, png(1, 1)).unwrap();
    world.file("..%2f..%2fcounter", &png(2, 2));
    world.file("real.png", &png(3, 3));
    symlink("real.png", world.desk().join("link.png")).unwrap();

    let mut tricky = question();
    tricky["options"][0]["media"] = json!({ "path": "../outside.png", "alt": "a" });
    tricky["options"][1]["media"] = json!({ "path": outside, "alt": "b" });
    tricky["media"] = json!([
        { "path": "..%2f..%2fcounter", "alt": "c" },
        { "path": "link.png", "alt": "d" }
    ]);
    let p = world.ask(&tricky, at(0));

    let folder = world.log(p).with_file_name("media");
    let mut names: Vec<_> = fs::read_dir(&folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    assert_eq!(names, ["r1-1.png", "r1-2.png", "r1-A.png", "r1-B.png"]);
    // A real copy: it stays when the session's file goes.
    assert!(!folder.join("r1-2.png").is_symlink());
    fs::remove_file(world.desk().join("real.png")).unwrap();
    assert_eq!(fs::read(folder.join("r1-2.png")).unwrap(), png(3, 3));
}

#[test]
fn a_log_can_not_point_outside_of_its_folder() {
    let world = World::new();
    world.file("pip.png", &png(1, 1));
    let p = world.ask(&with(question(), "media", picture("pip.png")), at(0));
    let log = fs::read_to_string(world.log(p)).unwrap();
    fs::write(
        world.log(p),
        log.replace("r1-1.png", "../../../../secret.png"),
    )
    .unwrap();
    let thread = world.store.thread(p, at(0)).unwrap();
    assert!(
        thread.question.media[0]
            .path
            .ends_with(&format!("/questions/{p}/media/secret.png"))
    );
}

#[test]
fn pictures_of_earlier_versions_stay_in_the_thread() {
    let world = World::new();
    world.file("pip.png", &png(1, 1));
    let mut first = question();
    first["options"][0]["media"] = json!({ "path": "pip.png", "alt": "Pip" });
    let p = world.ask(&first, at(0));

    world.file("pip.png", &png(2, 2));
    let second = world.check(&first).unwrap();
    world.store.update(p, second, "Bigger", at(1)).unwrap();
    world.store.answer(pick(p, 2, "A"), at(2), 0).unwrap();
    world.store.mark_picked_up(p, None, at(2), |_| Ok(())).unwrap();
    let third = world.check(&question()).unwrap();
    world.store.ask(third, Some(p), at(3)).unwrap();

    let thread = world.store.thread(p, at(4)).unwrap();
    let old = &thread.history[1].media[0];
    assert!(old.path.ends_with("/media/r2-A.png") && exists(&old.path));
    assert_eq!(old.width, 2);
}

#[test]
fn a_picture_that_vanished_after_the_check_leaves_no_question_behind() {
    let world = World::new();
    let file = world.file("pip.png", &png(1, 1));
    let checked = world
        .check(&with(question(), "media", picture("pip.png")))
        .unwrap();
    fs::remove_file(file).unwrap();
    assert!(matches!(
        world.store.ask(checked, None, at(0)),
        Err(Error::Question(_))
    ));
    assert!(world.store.threads(at(0)).unwrap().is_empty());
}

#[test]
fn a_video_that_ends_too_early_is_no_crash() {
    let world = World::new();
    let mut video = webm(50, 60);
    // The tracks say they are shorter than what is in them.
    let tracks = video.windows(4).position(|part| part == [0x16, 0x54, 0xAE, 0x6B]).unwrap();
    for length in 0..20 {
        video[tracks + 4] = 0x80 | length;
        world.file("pip.webm", &video);
        let _ = world.check(&with(question(), "media", picture("pip.webm")));
    }
}
