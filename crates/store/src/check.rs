//! Reads a question as a session wrote it and finds everything that is wrong with
//! it in one go, so the session can fix it in one go.

use std::path::{Path, PathBuf};

use serde_json::{Map, Value};

use crate::media;
use crate::types::{Choice, Confirm, Media, Part, Question, Recommend};

const TITLE_MAX: usize = 90;
const CONTEXT_MAX: usize = 500;
const OPTIONS_MAX: usize = 7;
const FACTS_MAX: usize = 6;
const EXPLANATION_MAX: usize = 300;
const TEXT_MAX: usize = 4000;
const PART_CONTEXT_MAX: usize = 300;
const PARTS: std::ops::RangeInclusive<usize> = 2..=4;

/// `folder` is where relative media paths start. In the result they are
/// absolute and still point to the session's own files.
pub fn check_question(json: &str, folder: &Path) -> Result<Question, Vec<String>> {
    let value: Value = serde_json::from_str(json)
        .map_err(|error| vec![format!("This isn't valid JSON: {error}. Fix the syntax")])?;
    let Value::Object(fields) = value else {
        return Err(vec![
            "The question must be one JSON object, {\"session\": ...}".to_string(),
        ]);
    };
    let mut check = Check {
        folder,
        problems: Vec::new(),
    };
    let question = check.question(&fields);
    if check.problems.is_empty() {
        Ok(question)
    } else {
        Err(check.problems)
    }
}

/// `today` is on the key T and so on. `None` for an id Pigeon doesn't know.
fn key(id: &str) -> Option<&str> {
    match id {
        "today" => Some("T"),
        "yes" => Some("Y"),
        "no" => Some("X"),
        "comments" | "change" => Some("C"),
        "done" => Some("D"),
        "show" => Some("S"),
        "A" | "B" | "C" | "D" | "E" | "F" | "G" => Some(id),
        _ => None,
    }
}

/// The methods note a problem and return something harmless, so that checking
/// goes on. Nobody sees that value: with a problem there is no question.
struct Check<'a> {
    folder: &'a Path,
    problems: Vec<String>,
}

type Fields = Map<String, Value>;

impl Check<'_> {
    fn problem(&mut self, text: String) {
        self.problems.push(text);
    }

    fn question(&mut self, fields: &Fields) -> Question {
        self.known(
            fields,
            "",
            &[
                "session",
                "project",
                "work",
                "title",
                "context",
                "text",
                "options",
                "several",
                "recommend",
                "parts",
                "blocked",
                "visual",
                "media",
                "facts",
                "pullRequest",
                "details",
            ],
        );
        let several = match fields.get("several") {
            None | Some(Value::Null) => false,
            _ => self.flag(fields, "several", "true if the user can choose any number of the options"),
        };
        let parts = self.parts(fields);
        // With parts, everything about options is in them.
        let recommend = if parts.is_empty() {
            self.recommend(fields, "", several)
        } else {
            None
        };
        let question = Question {
            session: self.line(fields, "", "session"),
            project: self.line(fields, "", "project"),
            work: self.line(fields, "", "work"),
            title: self.line(fields, "", "title"),
            context: self.text(fields, "", "context"),
            text: self.optional_text(fields, "", "text"),
            options: self.options(fields, "", !several),
            several,
            recommend,
            parts,
            blocked: self.flag(
                fields,
                "blocked",
                "true if you can't go on without the answer",
            ),
            visual: self.flag(fields, "visual", "true if it shows in the UI"),
            media: self.loose_media(fields),
            facts: self.facts(fields),
            pull_request: self.pull_request(fields),
            details: self.optional_text(fields, "", "details"),
            session_id: None,
            cwd: None,
            token: None,
        };
        self.not_too_long("title", &question.title, TITLE_MAX);
        self.not_too_long("context", &question.context, CONTEXT_MAX);
        if let Some(text) = &question.text {
            self.not_too_long("text", text, TEXT_MAX);
        }
        let texts = question.options.iter().filter(|choice| choice.text.is_some()).count();
        if texts > 0 && question.text.is_some() {
            self.problem(
                "`text` can't stand beside options with a `text`. Leave it out, each option brings its own".to_string(),
            );
        }
        // An option with both has its own problem already.
        let beside = list(fields, "options")
            .iter()
            .any(|option| option_gives_media(option) && !option.get("text").is_some_and(Value::is_string));
        if texts > 0 && (beside || gives_media(fields)) {
            self.problem(
                "A picture can't stand beside options with a `text`. Remove it, or ask about it in a question of its own".to_string(),
            );
        }
        if texts == 1 {
            self.problem(
                "Only one option has a `text`. To choose between texts, at least two need one. For a single draft use `text` of the question"
                    .to_string(),
            );
        }
        if several && question.options.len() < 2 {
            self.problem("`several` needs at least two options. Add some or remove it".to_string());
        }
        // Media that was tried but is broken has its own problem already.
        if question.visual
            && texts == 0
            && !gives_media(fields)
            && !list(fields, "options").iter().any(option_gives_media)
        {
            self.problem(
                "The question is visual but has no picture. Add `media` to the options or to the question, a rough wireframe is fine"
                    .to_string(),
            );
        }
        question
    }

    /// A misspelled field would otherwise be lost without a word.
    fn known(&mut self, fields: &Fields, place: &str, names: &[&str]) {
        for name in fields.keys().filter(|name| !names.contains(&name.as_str())) {
            self.problem(format!(
                "`{place}{name}` isn't a field Pigeon knows. Remove it or use one of: {}",
                names.join(", ")
            ));
        }
    }

    fn optional_text(&mut self, fields: &Fields, place: &str, name: &str) -> Option<String> {
        match fields.get(name) {
            None | Some(Value::Null) => None,
            Some(Value::String(text)) if !text.trim().is_empty() => Some(text.trim().to_string()),
            Some(Value::String(_)) => None,
            Some(_) => {
                self.problem(format!("`{place}{name}` must be text. Put it in quotes"));
                None
            }
        }
    }

    fn text(&mut self, fields: &Fields, place: &str, name: &str) -> String {
        let before = self.problems.len();
        let text = self.optional_text(fields, place, name);
        if text.is_none() && self.problems.len() == before {
            self.problem(format!("`{place}{name}` is missing or empty. Write one"));
        }
        text.unwrap_or_default()
    }

    fn line(&mut self, fields: &Fields, place: &str, name: &str) -> String {
        let text = self.text(fields, place, name);
        if text.chars().any(char::is_control) {
            self.problem(format!(
                "`{place}{name}` must be one line. Remove the line breaks"
            ));
        }
        text
    }

    fn flag(&mut self, fields: &Fields, name: &str, meaning: &str) -> bool {
        match fields.get(name) {
            Some(Value::Bool(value)) => *value,
            _ => {
                self.problem(format!("`{name}` must be true or false. Say {meaning}"));
                false
            }
        }
    }

    fn not_too_long(&mut self, name: &str, text: &str, max: usize) {
        let length = text.chars().count();
        if length > max {
            self.problem(format!(
                "`{name}` has {length} characters, at most {max} are allowed. Shorten it by {}",
                length - max
            ));
        }
    }

    fn is_list(&mut self, fields: &Fields, place: &str, name: &str) {
        if !matches!(fields.get(name), None | Some(Value::Null | Value::Array(_))) {
            self.problem(format!("`{place}{name}` must be a list. Put it in [ ]"));
        }
    }

    /// A few questions that belong together.
    fn parts(&mut self, fields: &Fields) -> Vec<Part> {
        self.is_list(fields, "", "parts");
        let given = list(fields, "parts");
        if given.is_empty() {
            return Vec::new();
        }
        if !PARTS.contains(&given.len()) {
            self.problem(format!(
                "There are {} parts, {} to {} are allowed. Send the others as their own question",
                given.len(),
                PARTS.start(),
                PARTS.end()
            ));
        }
        for name in ["options", "several", "recommend"] {
            if fields.get(name).is_some_and(|value| !value.is_null()) {
                self.problem(format!(
                    "`{name}` can't stand beside `parts`. Move it into one of the parts, or remove it"
                ));
            }
        }
        let mut parts = Vec::new();
        for (index, part) in given.iter().enumerate() {
            let place = format!("parts[{index}].");
            let Value::Object(part) = part else {
                self.problem(format!(
                    "`parts[{index}]` must be an object with `title`, `options` and `recommend`"
                ));
                continue;
            };
            self.known(part, &place, &["title", "context", "options", "recommend"]);
            let title = self.line(part, &place, "title");
            self.not_too_long(&format!("{place}title"), &title, TITLE_MAX);
            let context = self.optional_text(part, &place, "context");
            if let Some(context) = &context {
                self.not_too_long(&format!("{place}context"), context, PART_CONTEXT_MAX);
            }
            let options = self.options(part, &place, false);
            if options.is_empty() {
                self.problem(format!("`{place}options` is missing or empty. Add some"));
                continue;
            }
            if let Some(recommend) = self.recommend(part, &place, false) {
                parts.push(Part {
                    title,
                    context,
                    options,
                    recommend,
                });
            }
        }
        parts
    }

    /// `outer` is where the list stands. `one` is false where several answers
    /// go out together: there is no room for pictures and no confirmation then.
    fn options(&mut self, fields: &Fields, outer: &str, one: bool) -> Vec<Choice> {
        self.is_list(fields, outer, "options");
        let given = list(fields, "options");
        if given.len() > OPTIONS_MAX {
            self.problem(format!(
                "There are {} options, at most {OPTIONS_MAX} are allowed. Drop the weakest ones",
                given.len()
            ));
        }
        let mut options: Vec<Choice> = Vec::new();
        for (index, option) in given.iter().enumerate() {
            let place = format!("{outer}options[{index}].");
            let Value::Object(option) = option else {
                self.problem(format!(
                    "`{outer}options[{index}]` must be an object with `id` and `button`"
                ));
                continue;
            };
            self.known(
                option,
                &place,
                &["id", "button", "caption", "explanation", "text", "media", "confirm"],
            );
            let id = self.line(option, &place, "id");
            if !id.is_empty() && key(&id).is_none() {
                self.problem(format!(
                    "`{place}id` is \"{id}\". Use one of: today, yes, no, comments, change, show, done, A to G"
                ));
            }
            if let Some(other) = options
                .iter()
                .find(|other| key(&id).is_some() && key(&other.id) == key(&id))
            {
                self.problem(format!(
                    "The options \"{}\" and \"{id}\" would share the key {}. Give one of them another id",
                    other.id,
                    key(&id).unwrap_or_default()
                ));
            }
            let choice = Choice {
                id,
                button: self.line(option, &place, "button"),
                caption: self.optional_text(option, &place, "caption"),
                media: option
                    .get("media")
                    .filter(|media| !media.is_null())
                    .and_then(|media| self.media(media, &format!("{place}media"))),
                explanation: self.optional_text(option, &place, "explanation"),
                text: self.optional_text(option, &place, "text"),
                confirm: self.confirm(option, &place),
            };
            if let Some(text) = &choice.explanation {
                self.not_too_long(&format!("{place}explanation"), text, EXPLANATION_MAX);
                if choice.media.is_some() {
                    self.problem(format!(
                        "`{place}explanation` is for options without a picture. Use `caption` here"
                    ));
                }
            }
            self.option_text(option, &choice, &place);
            if !one && (choice.media.is_some() || choice.text.is_some() || choice.confirm.is_some()) {
                self.problem(format!(
                    "`{place}`: options with a picture, a text or a confirmation need a question of their own, not `several` or `parts`"
                ));
            }
            options.push(choice);
        }
        options
    }

    /// A text that is the answer itself, like one of three drafts.
    fn option_text(&mut self, option: &Fields, choice: &Choice, place: &str) {
        let Some(text) = &choice.text else {
            if option.get("text").is_some_and(Value::is_string) {
                self.problem(format!("`{place}text` is empty. Write the whole text, or remove it"));
            }
            return;
        };
        self.not_too_long(&format!("{place}text"), text, TEXT_MAX);
        if choice.media.is_some() {
            self.problem(format!(
                "`{place}text` can't stand beside a picture. Remove one of them"
            ));
        }
        if choice.caption.is_some() {
            self.problem(format!(
                "`{place}caption` is for options with a picture. Use `explanation` here"
            ));
        }
    }

    fn confirm(&mut self, option: &Fields, place: &str) -> Option<Confirm> {
        let place = format!("{place}confirm");
        match option.get("confirm") {
            None | Some(Value::Null) => None,
            Some(Value::Object(confirm)) => {
                let place = format!("{place}.");
                self.known(confirm, &place, &["title", "text"]);
                Some(Confirm {
                    title: self.line(confirm, &place, "title"),
                    text: self.text(confirm, &place, "text"),
                })
            }
            Some(_) => {
                self.problem(format!(
                    "`{place}` must be an object with `title` and `text`"
                ));
                None
            }
        }
    }

    fn recommend(&mut self, fields: &Fields, outer: &str, several: bool) -> Option<Recommend> {
        let ids: Vec<&str> = list(fields, "options")
            .iter()
            .filter_map(|option| option.get("id")?.as_str())
            .collect();
        let has_options = !list(fields, "options").is_empty();
        let recommend = match fields.get("recommend") {
            None | Some(Value::Null) => {
                // Whether something is done isn't a matter of advice.
                if has_options && !ids.contains(&"done") {
                    self.problem(format!(
                        "`{outer}recommend` is missing. Name the option you would take, with `option`, `short` and `reason`"
                    ));
                }
                return None;
            }
            Some(Value::Object(recommend)) => recommend,
            Some(_) => {
                self.problem(format!(
                    "`{outer}recommend` must be an object with `option`, `short` and `reason`"
                ));
                return None;
            }
        };
        if !has_options {
            self.problem(
                "`recommend` needs options to choose from. Add `options` or set it to null"
                    .to_string(),
            );
            return None;
        }
        let place = format!("{outer}recommend.");
        let (mut option, mut options) = (None, Vec::new());
        if several {
            self.known(recommend, &place, &["options", "short", "reason"]);
            match recommend.get("options") {
                Some(Value::Array(given)) if given.iter().all(Value::is_string) => {
                    options = given.iter().filter_map(Value::as_str).map(str::to_string).collect();
                }
                _ => self.problem(format!(
                    "`{place}options` must be a list with the ids you would choose, like [\"A\", \"C\"]. [] means none"
                )),
            }
        } else {
            self.known(recommend, &place, &["option", "short", "reason"]);
            option = Some(self.line(recommend, &place, "option")).filter(|id| !id.is_empty());
        }
        for id in option.iter().chain(&options) {
            if !ids.contains(&id.as_str()) {
                self.problem(format!(
                    "`{place}{}` has \"{id}\", but there is no such option. Use one of: {}",
                    if several { "options" } else { "option" },
                    ids.join(", ")
                ));
            }
        }
        Some(Recommend {
            option,
            options,
            short: self.line(recommend, &place, "short"),
            reason: self.text(recommend, &place, "reason"),
        })
    }

    fn loose_media(&mut self, fields: &Fields) -> Vec<Media> {
        self.is_list(fields, "", "media");
        list(fields, "media")
            .iter()
            .enumerate()
            .filter_map(|(index, media)| self.media(media, &format!("media[{index}]")))
            .collect()
    }

    fn media(&mut self, media: &Value, place: &str) -> Option<Media> {
        let Value::Object(media) = media else {
            self.problem(format!("`{place}` must be an object with `path` and `alt`"));
            return None;
        };
        let place = format!("{place}.");
        self.known(media, &place, &["path", "alt"]);
        let alt = self.line(media, &place, "alt");
        let given = self.text(media, &place, "path");
        if given.is_empty() {
            return None;
        }
        let path: PathBuf = self.folder.join(&given);
        match media::inspect(&path) {
            Ok(found) => Some(Media {
                path: path.to_string_lossy().into_owned(),
                alt,
                kind: found.kind,
                width: found.width,
                height: found.height,
                sha256: None,
            }),
            Err(problem) => {
                self.problem(format!("`{place}path`: \"{given}\" {problem}"));
                None
            }
        }
    }

    fn facts(&mut self, fields: &Fields) -> Vec<(String, String)> {
        self.is_list(fields, "", "facts");
        let given = list(fields, "facts");
        if given.len() > FACTS_MAX {
            self.problem(format!(
                "`facts` has {} rows, at most {FACTS_MAX} are allowed. Move the rest to `details`",
                given.len()
            ));
        }
        let mut facts = Vec::new();
        for (index, row) in given.iter().enumerate() {
            match row.as_array().map(Vec::as_slice) {
                Some([Value::String(name), Value::String(value)]) => {
                    facts.push((name.trim().to_string(), value.trim().to_string()));
                }
                _ => self.problem(format!(
                    "`facts[{index}]` must be two texts, like [\"Checks\", \"All passed\"]"
                )),
            }
        }
        facts
    }

    fn pull_request(&mut self, fields: &Fields) -> Option<String> {
        let link = self.optional_text(fields, "", "pullRequest")?;
        let parts: Vec<&str> = link
            .strip_prefix("https://github.com/")
            .unwrap_or_default()
            .split('/')
            .collect();
        let name = |part: &str| {
            !part.is_empty()
                && part
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
        };
        let fits = matches!(parts[..], [owner, repo, "pull", number]
            if name(owner) && name(repo) && number.parse::<u32>().is_ok());
        if !fits {
            self.problem(format!(
                "`pullRequest` is \"{link}\". Write it like https://github.com/owner/repo/pull/12"
            ));
        }
        Some(link)
    }
}

fn list<'a>(fields: &'a Fields, name: &str) -> &'a [Value] {
    fields
        .get(name)
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default()
}

fn gives_media(fields: &Fields) -> bool {
    match fields.get("media") {
        None | Some(Value::Null) => false,
        Some(Value::Array(media)) => !media.is_empty(),
        Some(_) => true,
    }
}

fn option_gives_media(option: &Value) -> bool {
    option.as_object().is_some_and(gives_media)
}
