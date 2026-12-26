//! Reads a question as a session wrote it and finds everything that is wrong with
//! it in one go, so the session can fix it in one go.

use std::path::{Path, PathBuf};

use serde_json::{Map, Value};

use crate::media;
use crate::types::{Choice, Confirm, Question, Media, Recommend};

const TITLE_MAX: usize = 90;
const CONTEXT_MAX: usize = 500;
const OPTIONS_MAX: usize = 7;
const FACTS_MAX: usize = 6;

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
        "comments" => Some("C"),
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
                "options",
                "recommend",
                "blocked",
                "visual",
                "media",
                "facts",
                "pullRequest",
                "details",
            ],
        );
        let question = Question {
            session: self.line(fields, "", "session"),
            project: self.line(fields, "", "project"),
            work: self.line(fields, "", "work"),
            title: self.line(fields, "", "title"),
            context: self.text(fields, "", "context"),
            options: self.options(fields),
            recommend: self.recommend(fields),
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
        };
        self.not_too_long("title", &question.title, TITLE_MAX);
        self.not_too_long("context", &question.context, CONTEXT_MAX);
        // Media that was tried but is broken has its own problem already.
        if question.visual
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

    fn is_list(&mut self, fields: &Fields, name: &str) {
        if !matches!(fields.get(name), None | Some(Value::Null | Value::Array(_))) {
            self.problem(format!("`{name}` must be a list. Put it in [ ]"));
        }
    }

    fn options(&mut self, fields: &Fields) -> Vec<Choice> {
        self.is_list(fields, "options");
        let given = list(fields, "options");
        if given.len() > OPTIONS_MAX {
            self.problem(format!(
                "There are {} options, at most {OPTIONS_MAX} are allowed. Drop the weakest ones",
                given.len()
            ));
        }
        let mut options: Vec<Choice> = Vec::new();
        for (index, option) in given.iter().enumerate() {
            let place = format!("options[{index}].");
            let Value::Object(option) = option else {
                self.problem(format!(
                    "`options[{index}]` must be an object with `id` and `button`"
                ));
                continue;
            };
            self.known(
                option,
                &place,
                &["id", "button", "caption", "media", "confirm"],
            );
            let id = self.line(option, &place, "id");
            if !id.is_empty() && key(&id).is_none() {
                self.problem(format!(
                    "`{place}id` is \"{id}\". Use one of: today, yes, no, comments, show, A to G"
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
                confirm: self.confirm(option, &place),
            };
            options.push(choice);
        }
        options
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

    fn recommend(&mut self, fields: &Fields) -> Option<Recommend> {
        let ids: Vec<&str> = list(fields, "options")
            .iter()
            .filter_map(|option| option.get("id")?.as_str())
            .collect();
        let has_options = !list(fields, "options").is_empty();
        let recommend = match fields.get("recommend") {
            None | Some(Value::Null) => {
                if has_options {
                    self.problem(
                        "`recommend` is missing. Name the option you would take, with `option`, `short` and `reason`"
                            .to_string(),
                    );
                }
                return None;
            }
            Some(Value::Object(recommend)) => recommend,
            Some(_) => {
                self.problem(
                    "`recommend` must be an object with `option`, `short` and `reason`".to_string(),
                );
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
        self.known(recommend, "recommend.", &["option", "short", "reason"]);
        let option = self.line(recommend, "recommend.", "option");
        if !option.is_empty() && !ids.contains(&option.as_str()) {
            self.problem(format!(
                "`recommend.option` is \"{option}\", but there is no such option. Use one of: {}",
                ids.join(", ")
            ));
        }
        Some(Recommend {
            option,
            short: self.line(recommend, "recommend.", "short"),
            reason: self.text(recommend, "recommend.", "reason"),
        })
    }

    fn loose_media(&mut self, fields: &Fields) -> Vec<Media> {
        self.is_list(fields, "media");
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
            }),
            Err(problem) => {
                self.problem(format!("`{place}path`: \"{given}\" {problem}"));
                None
            }
        }
    }

    fn facts(&mut self, fields: &Fields) -> Vec<(String, String)> {
        self.is_list(fields, "facts");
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
