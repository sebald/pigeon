# How Pigeon is built

## The idea

**Every question is a folder with a log. The log is the truth, everything on screen is worked out from it.**

```
~/.pigeon/           PIGEON_HOME overrides it, tests always do
  counter            last number given out
  lock               held while anything is written
  settings.json      { "theme": "system", "acceptWith": "commandReturn", "letterKeys": true, "undoSeconds": 10, "deleteAfterDays": 14, "sidebarOpen": true }
  questions/42/
    log.jsonl        one event per line, only ever appended
    media/r1-A.png   an APFS clone, made when the question is sent, r1 = revision
    listening        locked (flock) by a running `pigeon wait 42`
  crews/snowfall/  team list and handovers of a crew. Written by the sessions, Pigeon itself ignores it
```

Why this and not a server inside the app: a session can ask while the app is closed, nothing is lost in a crash, nothing listens on a port. A lock on a file ends with its process, so a dead session is noticed without any heartbeat.

One Rust crate (`crates/store`) reads and writes this. The command and the app both use it. **Nobody else touches the files** (except `crews/`).

Media is cloned, not copied: `fs::copy` uses APFS clones on macOS. Measured on 2026-12-26: 1.4 GB in 25 ms, no space used, still there after the original was deleted. Only files on another disk are really copied.

## Parts

| Folder | What | Knows about |
|---|---|---|
| `crates/store` | Types, checks, log, reducer | Nothing else. No Tauri |
| `crates/cli` | The command `pigeon` for sessions | store |
| `src-tauri` | The Mac app: window, Dock number, jump, menu | store |
| `src` | The page: React, Base UI, Tailwind | `src/bridge.ts` only |
| `plugin` | Skills for Claude Code | the command |

## Events

`{"at": "<UTC, RFC 3339>", "type": "...", ...}`

| type | Fields | Written by |
|---|---|---|
| `asked` | `question` (see below), `revision` | `ask`, `ask --reply-to` |
| `updated` | `question`, `revision`, `change` (one sentence) | `update` |
| `withdrawn` | `reason` | `withdraw` |
| `answered` | `revision`, `option?`, `note?`, `deliverAt` | app |
| `undone` | | app, only before `deliverAt` |
| `pickedUp` | `sessionId?` | `wait`, `answers` |

`revision` counts up from 1 per question. An answer names the revision it was given to. If a newer one exists, the store refuses it (`stale`), so a click never counts for something the user hasn't seen.

## States

`waiting` → `answered` (undo still possible) → `delivered` (after `deliverAt`, not picked up) → `done` (picked up). Also `withdrawn`. `undone` goes back to `waiting`. A new `asked` on a `done` or `delivered` question goes back to `waiting`. Anything else is an error, never silently ignored.

"Not picked up yet" is `delivered`, once 5 seconds have passed since `deliverAt`.

## A question, as a session sends it

```jsonc
{
  "session": "Pip's hat", "project": "Snowfall",
  "work": "pip-hat",                      // the piece of work, so a later session finds the answer
  "title": "Which hat should Pip get?",     // one line, at most 90 characters
  "context": "...",                          // at most 500 characters
  "options": [                               // 0 to 7, keys are unique
    { "id": "today", "button": "Keep today's", "media": { "path": "today.png", "alt": "Pip with his small red cap" } },
    { "id": "A", "button": "Use A", "caption": "Tall top hat", "media": { "path": "a.png", "alt": "..." } },
    { "id": "yes", "button": "Yes, merge it", "confirm": { "title": "Merge #12 into main?", "text": "You can't undo this from here." } }
  ],
  "recommend": { "option": "A", "short": "I'd take A.", "reason": "..." },  // or null only if there are no options
  "blocked": true,
  "visual": true,                            // then at least one media is a must
  "media": [],                               // pictures that belong to no option
  "facts": [["Checks", "All passed"]],       // small table, at most 6 rows
  "pullRequest": "https://github.com/o/r/pull/12",  // optional
  "details": "..."                           // optional, folded away
}
```

`id` decides the key: `today` T, `yes` Y, `no` X, `comments` C, `show` S, `A` to `G` themselves. The recommended one also has ⌘ Return. Two options with the same key are refused. `sessionId` (from `CLAUDE_CODE_SESSION_ID`) and `cwd` are added by the command. Allowed media: png, jpg, gif, webp, mp4, mov, webm. No SVG, because it can carry scripts.

Every text is plain text. Nothing from a question is ever put into the page as HTML.

## The command

| Command | Does |
|---|---|
| `pigeon ask question.json` | Checks it, prints `P42`. Everything that is wrong at once, each with what to do. `--reply-to P42` puts it into an existing thread |
| `pigeon wait P42` | Blocks until the answer is there, prints it with the whole question, exits 0. A session runs it in the background |
| `pigeon update P42 question.json --change "..."` | New revision |
| `pigeon withdraw P42 --reason "..."` | |
| `pigeon show P42` | The thread as text |
| `pigeon answers --work pip-hat` | Answers nobody has picked up |

`pigeon wait` marks the answer as picked up only after it was printed completely.

## The page and the app

The page knows Rust only through `src/bridge.ts`: `inbox()`, `answer()`, `undo()`, `settings()`, `saveSettings()` (always all of them), and the events `changed`, `open-settings` (from the Mac menu) and `swipe` (from `src-tauri/src/swipe.rs`, because only macOS knows when the fingers touch and lift). In a normal browser the bridge uses made-up questions (`src/demo.ts`), so every screen can be looked at and tested without the app.

Types are written once in Rust and generated for TypeScript into `src/types.gen.ts`. Never edit that file.

## First version

In: inbox, one question with pictures, answers by click and key, note, undo, the confirmation before merging and so on, full size with zoom, closing the list, empty inbox, light and dark, number and jump, "Not picked up yet" with "Copy answer".

Next: "Done", Codiff, videos, "Reopen session", start at login, deleting after 14 days, `/crew`.
