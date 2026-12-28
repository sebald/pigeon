# A text to check

The fields that are not shown (`session`, `project`, `work`, `context`, `blocked`, `visual`) are needed too.

`text` is the whole draft, at most 4000 characters. It is shown as plain text. `change` can only be sent with a note that says what should change. Then change it and ask again in the same thread.

Long texts too go into the one line of the command: `\n` for a line break, `\u0027` for every apostrophe. **Then compare the text with `pigeon show P42`, word by word**: a forgotten apostrophe can vanish without an error, and the user would say yes to a text that isn't yours. If something is missing, `pigeon update` it.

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
