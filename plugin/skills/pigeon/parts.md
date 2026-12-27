# Two to four questions that belong together

The fields that are not shown (`session`, `project`, `work`, `context`, `blocked`, `visual`) are needed too.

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
