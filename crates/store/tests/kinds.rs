//! The kinds of questions besides "pick one": what may be sent, what counts as
//! an answer, and what the session gets to read. All kinds: SPEC.md.

mod common;

use common::*;
use pigeon_store::*;
use serde_json::{Value, json};

fn with(change: Value) -> Value {
    let mut question = question();
    for (name, value) in change.as_object().unwrap() {
        question[name] = value.clone();
    }
    question
}

fn problems(world: &World, question: &Value) -> String {
    world.check(question).unwrap_err().join("\n")
}

fn several() -> Value {
    with(json!({
        "several": true,
        "options": [
            { "id": "A", "button": "Contrast", "explanation": "Ten minutes." },
            { "id": "B", "button": "Focus" },
            { "id": "C", "button": "Long names" }
        ],
        "recommend": { "options": ["A", "B"], "short": "I'd fix A and B.", "reason": "Both are small." }
    }))
}

fn part(title: &str) -> Value {
    json!({
        "title": title, "context": "Only this one.",
        "options": [{ "id": "A", "button": "Yes, that" }, { "id": "B", "button": "No, this", "explanation": "Shorter." }],
        "recommend": { "option": "A", "short": "I'd take A.", "reason": "It is clearer." }
    })
}

fn together() -> Value {
    with(json!({ "options": null, "recommend": null, "parts": [part("Start?"), part("Length?")] }))
}

fn answer(number: u32) -> AnswerInput {
    AnswerInput { option: None, ..pick(number, 1, "A") }
}

fn told(world: &World, input: AnswerInput) -> String {
    answer_text(&world.store.answer(input, at(1), 10).unwrap())
}

#[test]
fn several_can_be_chosen_also_none() {
    let world = World::new();
    let p = world.ask(&several(), at(0));
    assert!(world.store.answer(pick(p, 1, "A"), at(1), 10).is_err());
    let wrong = AnswerInput { options: Some(vec!["A".into(), "G".into()]), ..answer(p) };
    assert!(world.store.answer(wrong, at(1), 10).is_err());

    let two = AnswerInput { options: Some(vec!["A".into(), "C".into()]), ..answer(p) };
    let text = told(&world, two);
    assert!(text.contains("Chosen: Contrast (option A)\nChosen: Long names (option C)\n"), "{text}");
    assert!(text.contains("- A: Contrast, Ten minutes."), "{text}");
    assert!(text.contains("Recommended by the session: A, B. I'd fix"), "{text}");

    world.store.undo(p, at(2)).unwrap();
    let none = AnswerInput { options: Some(Vec::new()), ..answer(p) };
    assert!(told(&world, none).contains("Chosen: none of them\n"));
}

#[test]
fn a_list_is_no_answer_where_only_one_can_be_chosen() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let list = AnswerInput { options: Some(vec!["A".into()]), ..answer(p) };
    assert!(world.store.answer(list, at(1), 10).is_err());
}

#[test]
fn parts_are_answered_together_or_not_at_all() {
    let world = World::new();
    let p = world.ask(&together(), at(0));
    let picked = |id: &str| PartAnswer { option: Some(id.into()), note: None };
    let own = |text: &str| PartAnswer { option: None, note: Some(text.into()) };
    for parts in [vec![picked("A")], vec![picked("A"), picked("G")], vec![picked("A"), own(" ")]] {
        assert!(world.store.answer(AnswerInput { parts, ..answer(p) }, at(1), 10).is_err());
    }
    let input = AnswerInput {
        parts: vec![picked("B"), own("Half of it")],
        note: Some("No hurry".into()),
        ..answer(p)
    };
    let text = told(&world, input);
    let wanted = "Part: Start?\n- Chosen: No, this (option B)\nPart: Length?\n- In the user's own words: Half of it\nNote from the user: No hurry\n";
    assert!(text.contains(wanted), "{text}");

    // It survives being written down, and becomes one message in the thread.
    let done = world.store.mark_picked_up(p, None, at(20), |_| Ok(())).unwrap();
    assert_eq!(done.answer.unwrap().parts.len(), 2);
    let again = world.check(&question()).unwrap();
    world.store.ask(again, Some(p), at(30)).unwrap();
    let thread = world.store.thread(p, at(31)).unwrap();
    assert_eq!(thread.history[0].text, "Start? No, this\nLength? Half of it\n\"No hurry\"");
}

#[test]
fn a_text_to_check_goes_along_and_changing_it_needs_words() {
    let world = World::new();
    let question = with(json!({
        "text": "Good catch!\n\nI added a test.",
        "options": [{ "id": "yes", "button": "Yes, send it" }, { "id": "change", "button": "Change it" }],
        "recommend": { "option": "yes", "short": "I'd send it.", "reason": "It answers the question." }
    }));
    let p = world.ask(&question, at(0));
    assert!(world.store.answer(pick(p, 1, "change"), at(1), 10).is_err());
    let input = AnswerInput { note: Some("Friendlier".into()), ..pick(p, 1, "change") };
    let text = told(&world, input);
    assert!(text.contains("Chosen: Change it (option change)\nNote from the user: Friendlier\n"), "{text}");
    assert!(text.contains("Text to check: Good catch!\n  \n  I added a test.\n"), "{text}");
}

#[test]
fn something_only_the_user_can_do_needs_no_recommendation() {
    let world = World::new();
    let question = with(json!({
        "options": [{ "id": "done", "button": "Done" }, { "id": "no", "button": "Can't right now" }], "recommend": null
    }));
    world.check(&question).unwrap();
}

#[test]
fn what_does_not_fit_together_is_refused() {
    let world = World::new();
    world.file("a.png", &png(8, 8));
    let pictured = json!([
        { "id": "A", "button": "Use A", "explanation": "x", "media": { "path": "a.png", "alt": "Pip" } },
        { "id": "B", "button": "Use B", "confirm": { "title": "Sure?", "text": "Gone." } }
    ]);
    assert!(problems(&world, &with(json!({ "options": pictured }))).contains("Use `caption` here"));

    let mut many = several();
    many["options"] = pictured.clone();
    assert_eq!(problems(&world, &many).matches("need a question of their own").count(), 2);
    many = several();
    many["recommend"] = json!({ "option": "A", "short": "s", "reason": "r" });
    let text = problems(&world, &many);
    assert!(text.contains("`recommend.options` must be a list") && text.contains("`recommend.option` isn't a field"), "{text}");

    let mut parts = together();
    parts["options"] = question()["options"].clone();
    parts["parts"][1]["options"] = pictured;
    parts["parts"][0]["recommend"]["option"] = json!("G");
    let text = problems(&world, &parts);
    assert!(text.contains("`options` can't stand beside `parts`"), "{text}");
    assert!(text.contains("`parts[1].options[0].`: options with a picture"), "{text}");
    assert!(text.contains("`parts[0].recommend.option` has \"G\""), "{text}");

    let alone = with(json!({ "options": null, "recommend": null, "parts": [part("Start?")] }));
    assert!(problems(&world, &alone).contains("There are 1 parts, 2 to 4 are allowed"));
}

#[test]
fn questions_from_before_can_still_be_read() {
    let world = World::new();
    let p = world.ask(&question(), at(0));
    let log = std::fs::read_to_string(world.log(p)).unwrap();
    let mut event: Value = serde_json::from_str(log.trim()).unwrap();
    let question = event["question"].as_object_mut().unwrap();
    for name in ["text", "several", "parts"] {
        question.remove(name).unwrap();
    }
    question["recommend"].as_object_mut().unwrap().remove("options");
    std::fs::write(world.log(p), format!("{event}\n")).unwrap();
    assert_eq!(world.state(p, at(1)), State::Waiting);
}
