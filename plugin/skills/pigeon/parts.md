# Two to four questions that belong together

The fields that are not shown (`session`, `project`, `work`, `context`, `blocked`, `visual`) are needed too.

Only if the answers depend on each other, so that it makes no sense to decide one without the others. The same topic or the same piece of work isn't enough: what can be answered by itself is its own question, however small. So is one that has to be answered before the others.

They are asked one after the other and sent together. No `options`, `several` or `recommend` beside `parts`.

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
    "recommend": { "option": "A", "short": "I\u0027d take A.", "reason": "It makes people want the rest." }
  }
]
```

Options with a picture or a `confirm` can't be in `several` or `parts`. They need a question of their own.
