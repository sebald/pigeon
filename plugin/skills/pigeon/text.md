# Texts

Long texts too go into the one line of the command: `\n` for a line break, `\u0027` for every apostrophe. Did you get a text back? **Compare it word by word**: a forgotten apostrophe can vanish without an error, and the user would say yes to a text that isn't yours. If something is missing, `pigeon update` it. Only the number came back? In Claude Code the text was checked for you, unless you are told that Pigeon is older than its plugin. Then, and everywhere else, look with `pigeon show P42`.

## Texts to choose from

Each option brings its own `text`: the whole draft, at most 4000 characters, as plain text. The user reads them side by side, opens each large, and takes one right there. Two to five are good, more are hard to compare.

- `explanation` says in one short sentence what is different about this one. It stands below the text, so don't repeat the text.
- Only real alternatives, each ready to be used as it is. No letter, heading or remark of yours inside the text.
- `no` for "none of them" needs no `text`. The user can always write a note, like "B, but shorter".
- Not together with `caption`, `several`, `parts`, a `text` beside `options`, or any picture, also not beside them or in another option.

```json
"title": "Which post about Harbor should we go on with?",
"options": [
  { "id": "A", "button": "Go on with A", "explanation": "Says right away what it is.", "text": "I have made a small game about a lighthouse, and it is done.\n\nYou look after the light for one night ..." },
  { "id": "B", "button": "Go on with B", "explanation": "Starts with a story.", "text": "At four in the morning a fishing boat asks for the light.\n\nThat is night seven in Harbor ..." },
  { "id": "no", "button": "None of them yet" }
],
"recommend": { "option": "A", "short": "I\u0027d take A.", "reason": "It sounds most like you telling a friend about it." }
```

Taking one only chooses it. Sending or publishing it is a question of its own, see `final.md`.

If `pigeon ask` says that `text` in an option isn't a field it knows, the user's Pigeon is older. Then send all drafts in the one `text` beside `options`, each below its letter, and leave the options without a `text`.

## A text to check

The fields that are not shown (`session`, `project`, `work`, `context`, `blocked`, `visual`) are needed too.

`text` is the whole draft, at most 4000 characters. It is shown as plain text. `change` can only be sent with a note that says what should change. Then change it and ask again in the same thread.

```json
"title": "May I send this reply to the reviewer?",
"text": "Good catch! The first check only looks at the form ...",
"options": [
  { "id": "yes", "button": "Yes, send it", "confirm": { "title": "Send this reply?", "text": "It\u0027s posted on the pull request, where everybody can read it." } },
  { "id": "change", "button": "Change it" },
  { "id": "no", "button": "Don\u0027t send" }
],
"recommend": { "option": "yes", "short": "I\u0027d send it.", "reason": "It answers the question and names the next step." }
```
