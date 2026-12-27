# The less common kinds of questions

All fields that are not shown (`session`, `project`, `work`, `context`, `blocked`, `visual`) are needed here too. `P` numbers, `wait` and the rest work the same.

## Options made of words

No picture, but a line that says what the option means, at most 300 characters. Only for options without a picture; those have `caption`.

```json
"options": [
  { "id": "A", "button": "Above the field", "explanation": "Works at every width, and long labels have room. The form gets a bit taller." },
  { "id": "B", "button": "Beside the field", "explanation": "Saves height, but needs a second layout for the phone." }
],
"recommend": { "option": "A", "short": "I'd take A.", "reason": "It works on the phone too, so there is only one rule." }
```

## Something that can't be taken back

Merging, publishing, deleting, sending to other people, spending money. The button names the action, and that option needs `confirm`, so that Pigeon asks once more. Say what exactly happens and whether it can be undone. Never hide such an action in another question.

```json
"title": "Merge the date picker fix?",
"facts": [["Checks", "All passed"], ["Size", "3 files, +41 −12"], ["Visible change", "None"]],
"pullRequest": "https://github.com/owner/repo/pull/12",
"options": [
  { "id": "yes", "button": "Yes, merge it", "confirm": { "title": "Merge #12 into main?", "text": "I merge it right away. It can only be undone with another pull request." } },
  { "id": "no", "button": "Not yet" },
  { "id": "comments", "button": "See my comments" }
],
"recommend": { "option": "yes", "short": "I'd merge it.", "reason": "All checks passed, and it only touches the date picker." }
```

- `comments`: the user has written comments on GitHub. Read them there, work on them, then ask again in the same thread.
- The yes counts for exactly what was there when you asked. After new commits, update the question or ask again.
- `facts`: at most 6 rows, name and value, both text.

### After a big piece of work

The user can't read every change, so give them the evidence instead: before and after, what you ran, what you did **not** check, and what is hardest to undo. Only what you really ran and measured. If there is nothing to see, leave out `media` and let the numbers speak.

```json
"title": "Merge the faster checkout?",
"context": "The checkout now opens in 1.6 seconds on a cheap phone, the goal was 2. The payment code is unchanged. Not checked: a real iPhone.",
"media": [{ "path": "before-after.mp4", "alt": "Old and new checkout loading side by side, the new one is done first" }],
"facts": [
  ["Opens in", "4.2 s before, 1.6 s now"],
  ["Ran", "All 212 tests, 20 test orders"],
  ["Checked by", "A fresh Claude that tried to break it"],
  ["Not checked", "A real iPhone, slow hotel wifi"],
  ["Hardest to undo", "Saved addresses move to a new format"]
],
"pullRequest": "https://github.com/owner/repo/pull/34",
"options": [
  { "id": "yes", "button": "Yes, merge it", "confirm": { "title": "Merge #34 into main?", "text": "I merge it right away. The code can be taken back, the new address format only by hand." } },
  { "id": "no", "button": "Not yet" },
  { "id": "comments", "button": "See my comments" }
],
"recommend": { "option": "yes", "short": "I'd merge it.", "reason": "It beats the goal, and a second check found nothing that breaks." }
```

## Several answers

Any number of the options, also none. `recommend` has `options` instead of `option`, and those are ticked already. `[]` means none.

```json
"title": "Which of these should I fix now?",
"several": true,
"options": [
  { "id": "A", "button": "Contrast of the hints", "explanation": "Hard to read in dark mode. Ten minutes." },
  { "id": "B", "button": "Toast covers a button", "explanation": "Only in narrow windows. About an hour." }
],
"recommend": { "options": ["A"], "short": "I'd fix A.", "reason": "It's quick and everybody sees it." }
```

## Two to four questions that belong together

They are asked one after the other and sent together. No `options`, `several` or `recommend` beside `parts`. If one of them has to be answered before the others, or could be answered on another day, send it as its own question.

```json
"title": "Three things about the tutorial video",
"parts": [
  {
    "title": "What does the tutorial start with?",
    "context": "This decides how people get into it.",
    "options": [
      { "id": "A", "button": "The problem", "explanation": "Shows the slow way first. People see what they gain." },
      { "id": "B", "button": "The result", "explanation": "Shows the finished task first. Faster, but the benefit is less clear." }
    ],
    "recommend": { "option": "A", "short": "I'd take A.", "reason": "It makes people want the rest." }
  }
]
```

Options with a picture or a `confirm` can't be in `several` or `parts`. They need a question of their own.

## A text to check

`text` is the whole draft, at most 4000 characters. It is shown as plain text. `change` can only be sent with a note that says what should change. Then change it and ask again in the same thread.

```json
"title": "May I send this reply to the reviewer?",
"text": "Good catch! The first check only looks at the form ...",
"options": [
  { "id": "yes", "button": "Yes, send it", "confirm": { "title": "Send this reply?", "text": "It's posted on the pull request, where everybody can read it." } },
  { "id": "change", "button": "Change it" },
  { "id": "no", "button": "Don't send" }
],
"recommend": { "option": "yes", "short": "I'd send it.", "reason": "It answers the question and names the next step." }
```

## Something only the user can do

Signing in, plugging something in, giving a permission. Say exactly what to do and where. `recommend` may be missing.

```json
"title": "Please sign in to the image generator",
"context": "It opened in the browser, in the tab called Studio. I can't type passwords. After that I carry on by myself.",
"options": [
  { "id": "done", "button": "Done, I'm signed in" },
  { "id": "no", "button": "Can't right now" }
]
```

## Only their own words

`"options": []` and no `recommend`. For taste and direction, when options would only narrow it down. Say how much you need: "a few words are enough".

## Pictures that belong to no option

`"media": [{ "path": "...", "alt": "..." }]` in the question itself, for example one screenshot for a yes or no.

## More

- `details`: folded away, for the few who want to know more. Nothing that is needed to decide.
- Allowed files: png, jpg, gif, webp, mp4, mov, webm.
