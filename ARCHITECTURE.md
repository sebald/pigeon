# How Pigeon is built

## The idea

**Every question is a folder with a log. The log is the truth, everything on screen is worked out from it.**

```
~/.pigeon/           PIGEON_HOME overrides it, tests always do
  counter            last number given out
  lock               held while anything is written, never while waiting for somebody
  last-cleanup       when finished questions were last looked through
  settings.json      { "theme": "system", "acceptWith": "commandReturn", "letterKeys": true, "undoSeconds": 10, "deleteAfterDays": 14, "sidebarOpen": true, "listPictures": true, "inboxOrder": "blockedFirst", "pigeonPopsUp": true, "recommendedStandsOut": false, "textsToChoose": "sideBySide", "notifications": true, "automaticUpdates": true, "allSessionsAsk": false, "antigravityAsk": false, "zoom": 100 }
  questions/42/
    log.jsonl        one event per line, only ever appended
    media/r1-A.png   an APFS clone, made when the question is sent, r1 = revision
    listening        locked (flock) by a running `pigeon wait 42`, names the process of its session
    reader           the conversation that gets the answer now, if the session was cleared while it waits
    handover         locked while its answer is printed, so nobody can undo it or get it twice
  deleted/42/        on its way out. The highest one stays as an empty folder, so its number stays used
```

Why this and not a server inside the app: a session can ask while the app is closed, nothing is lost in a crash, nothing listens on a port. A lock on a file ends with its process, so a dead session is noticed without any heartbeat.

`~/.pigeon` has to be on a disk of this Mac. Not on a network drive, where locks may not work, and not in iCloud Drive or Dropbox, which can replace or remove files while Pigeon writes them.

One Rust crate (`crates/store`) reads and writes this. The command and the app both use it. **Nobody else touches the files**.

Media is cloned, not copied: `fs::copy` uses APFS clones on macOS. Measured on 2026-12-26: 1.4 GB in 25 ms, no space used, still there after the original was deleted. Only files on another disk are really copied.

## Parts

| Folder | What | Knows about |
|---|---|---|
| `crates/store` | Types, checks, log, reducer | Nothing else. No Tauri |
| `crates/cli` | The command `pigeon` for sessions | store |
| `src-tauri` | The Mac app: window, Dock number, jump, menu | store |
| `src` | The page: React, Base UI, Tailwind | `src/bridge.ts` only |
| `plugin` | The skill and the hooks for Claude Code | the command |
| `codex` | The skill for Codex | the command |
| `antigravity` | The plugin (skill and hooks) for Antigravity | the command |

## Events

`{"at": "<UTC, RFC 3339>", "type": "...", ...}`

| type | Fields | Written by |
|---|---|---|
| `asked` | `question` (see below), `revision` | `ask`, `ask --reply-to` |
| `updated` | `question`, `revision`, `change` (one sentence) | `update` |
| `withdrawn` | `reason` | `withdraw` |
| `answered` | `revision`, `option?`, `options?` (several), `parts?`, `note?`, `deliverAt` | app |
| `undone` | | app, only before `deliverAt` |
| `pickedUp` | `sessionId?` | `wait`, `answers` |

`revision` counts up from 1 per question. An answer names the revision it was given to. If a newer one exists, the store refuses it (`stale`), so a click never counts for something the user hasn't seen.

## States

`waiting` → `answered` (undo still possible) → `delivered` (after `deliverAt`, not picked up) → `done` (picked up). Also `withdrawn`. `undone` goes back to `waiting`. A new `asked` on a `done` question goes back to `waiting`. On a `delivered` one it is refused, the answer has to be read first (older logs may still have it). Anything else is an error, never silently ignored.

"Not picked up yet" is `delivered`, once 5 seconds have passed since `deliverAt`.

**Earlier rounds** come from the same log, nothing extra is stored: `history` has them in words, for what the command prints, `rounds` as the whole question with its answer, for the page. A round is the question as it was answered, so its last revision, with that revision's pictures. Every thread in the inbox has its rounds with it. Measured on 2026-12-28 with 20 questions of 10 rounds each: 1 MB with 4,000 characters per round, 6 MB with 28,000, read and written in 11 ms at most.

## Deleting

Only `done` and `withdrawn` questions are deleted, `deleteAfterDays` after the latest event in their log. The app looks at its start and then every hour (`Store::delete_finished`). Everything in doubt stays: a damaged question, one a session listens to, a link, all of them if the settings can't be read.

- **Never half a question.** Under the lock it is checked again and moved to `deleted/` in one step, then its files are removed. What a crash leaves there goes at the next run.
- **Asking again at the same moment** either comes first and the question stays, or the session is told that there is no such question.
- **A number is never used again**, even if `counter` is lost: `deleted/` keeps the highest one.
- **A wrong clock:** if it is more than a day away from `last-cleanup`, nothing is deleted in that run. If the next run finds the same time, it counts. So after a few days without the app, deleting starts an hour later. A question with an event in the future stays.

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
  "text": "...",                             // optional, a draft to read, at most 4000 characters
  "several": false,                          // optional. true: any number of the options, also none
  "parts": [],                               // optional, see below
  "blocked": true,
  "visual": true,                            // then at least one media is a must
  "media": [],                               // pictures that belong to no option
  "facts": [["Checks", "All passed"]],       // small table, at most 6 rows
  "pullRequest": "https://github.com/o/r/pull/12",  // optional
  "details": "..."                           // optional, folded away
}
```

All kinds of questions are in `SPEC.md`. What the less common ones need:

- **Words with an explanation:** `"explanation"` in an option, at most 300 characters. Only for options without a picture, those have `caption`.
- **Texts to choose between:** `"text"` in at least two of the options, each at most 4000 characters, with an `explanation` if one is needed. Not together with any picture of the question, with `several` or `parts`, or with the question's own `text`. A Pigeon up to 0.3.0 refuses it by name, and if one is in the log already it shows the question without the texts.
- **Several:** `"several": true`, and `recommend` has `"options": ["A", "B"]` instead of `option`. `[]` means none.
- **A text to check:** `text`, and an option `change`. That one can only be sent with a note.
- **Something only the user can do:** an option `done`. Then `recommend` may be missing.
- **A few that belong together:** `"parts": [{ "title", "context"?, "options", "recommend" }]`, 2 to 4 of them, and no `options` beside it. They are answered together or not at all.
- Options with a picture or a `confirm` don't go into `several` or `parts`. They need a question of their own.

`id` decides the key: `today` T, `yes` Y, `no` X, `comments` and `change` C, `show` S, `done` D, `A` to `G` themselves. The recommended one also has ⌘ Return. Two options with the same key are refused. `sessionId` and `cwd` are added by the command. The id comes from `CLAUDE_CODE_SESSION_ID`, `CODEX_THREAD_ID` or `ANTIGRAVITY_CONVERSATION_ID`, in this order. Allowed media: png, jpg, gif, webp, mp4, mov, webm. No SVG, because it can carry scripts.

Every text is plain text. Nothing from a question is ever put into the page as HTML.

## The command

| Command | Does |
|---|---|
| `pigeon ask question.json` | Checks it, prints `P42`. Everything that is wrong at once, each with what to do. Texts come back on stderr as they arrived, so that a lost apostrophe is seen without `show`, except where a hook has looked for one already. In Claude Code without the hooks it also says to run `pigeon wait P42`. `-` reads it from stdin. `--reply-to P42` puts it into an existing thread |
| `pigeon wait P42` | Blocks until the answer is there, prints it, exits 0. A session runs it in the background |
| `pigeon wait new` | The same for the question this session has just asked and nothing waits for. Only sessions with an older skill send it, in the same step as `ask` |
| `pigeon update P42 question.json --change "..."` | New revision |
| `pigeon withdraw P42 --reason "..."` | |
| `pigeon show P42` | The thread as text. With `--if "Yes, merge it"` nothing: it succeeds only if the user chose the button with these words, wrote no note and can't undo it any more. For `… && gh pr merge` and the like, before something that can't be taken back |
| `pigeon answers --work pip-hat` | Answers nobody has picked up, with the whole question. Then, one line each, the last 5 that were |
| `pigeon session-start` | Only for the hook of the Claude plugin, see below |
| `pigeon hook-check`, `hook-wait`, `hook-step` | Only for the hooks of the Claude plugin, see "Asking in one step" |
| `pigeon codex-start` | Only for the Codex `SessionStart` hook |
| `pigeon antigravity-start` | Only for the hook of the Antigravity plugin, see below |

`pigeon wait` marks the answer as picked up only after it was printed completely. If it is killed in between, the answer is printed a second time: better twice than lost.

## How an answer finds its session

What could go wrong, and what is done about it. Each has a test in `crates/cli/tests/connection.rs`.

1. **The session is killed while it waits.** `pigeon wait` lives on and would take an answer that nobody reads. So it remembers the process of the session (`crates/cli/src/session.rs`): the nearest one above it that is called `claude`, `codex` or `agy`, or that Claude Code named in `CLAUDE_PID`. It looks every half second whether that one still runs, and ends with it. If none is found, it waits as long as it can: stopping too early would be worse. Codex can run its commands below a process that outlives the chat. So `wait` also ends once its output is a pipe that nobody reads any more.
2. **The answer was printed, but the session died before it read it.** `answers` also names the last answers that were picked up. A session that comes back hears of an answer that isn't in its transcript. The hook looks for the title every printed answer has (`answer_title`).
3. **Two projects call their work the same.** `answers` hands out nothing and asks for `--project`.
4. **`answers` while another session waits.** The one that waits gets it.
5. **`ask` was cut off, and the session sends it again.** The same words and pictures from the same session (`sessionId`) get the number they already have, until that answer is picked up.
6. **An update of Pigeon while a session waits.** If a running `wait` can't understand the log and its own file was replaced, it goes on as the new version, in the same process.
7. **The tab was closed, or the Mac restarted.** Nobody can be woken then. The hook tells the session when it comes back. A new session in the same folder or repository hears of it too, to take over if it wants.
8. **`/clear`.** The session has a new id and forgot the question, but `wait` runs on. The hook finds it through the process named in `listening`, and writes the new id into `reader`. So the whole question comes with the answer.

9. **`wait new` starts before its question is there, or finds another one.** It looks for 10 seconds, only at questions of its own session from the last 10 seconds. After that also at an older one that lost its `wait`, else it says that nothing was asked. Several at once each take another question. After an update of Pigeon it goes on with the number. If a hook waits already (`listening` ends with "hook"), it ends and says so.

### Asking in one step

In Claude Code a question costs one step, and the answer is in the message that wakes the session. Three hooks around `pigeon ask` do that (`plugin/hooks/hooks.json`, `crates/cli/src/hooks.rs`), tried with Claude Code 2.1.358 on 2027-01-01:

- **`hook-check`, before the command** (`PreToolUse`): refuses a question in which the shell would drop an apostrophe, so nothing wrong is sent and no text has to be printed back. Only the command still shows it, `ask` can't know. A question from a file or a variable it can't see: then `hook-step` shows the session the texts that arrived.
- **`hook-wait`, after it** (`PostToolUse`, `asyncRewake`): is `pigeon wait` with the number that `ask` printed. All of the list above holds for it too. What it prints wakes the session, as "Stop hook feedback". If the question was withdrawn, the session is gone or something else waits, it ends and wakes nobody. A subagent's answer brings the whole question, because the main conversation may get it.
  - It exits with 10 to wake, and the line in `hooks.json` makes 2 of it, which is what Claude Code wants. An older `pigeon` that doesn't know the command exits with 2 by itself: then the session is told to wait with the number.
  - Claude Code ends it after 7 days (`timeout`). Half a day before, it wakes the session to run `pigeon wait`. After an update the new version goes on with the same start (`PIGEON_WAITS_SINCE`). **So `hook-wait P42` has to stay in later versions.**
- **`hook-step`, after every step of every session** (`PostToolBatch`): ends the turn (`continue: false`) and shows "P42 is waiting in Pigeon: <title>". Only if the step had nothing but `pigeon ask`, nothing else was printed, all of them were sent and at least one is `blocked`: that one says that nothing useful is left. With anything else in the step the session goes on: nobody has read yet what came out of it, and Claude Code doesn't say there whether it failed. Never in a subagent. It takes about 10 ms, 12 with 200 KB of results, 6 of them for the shell (2027-01-01).

**Who waits is decided by `ask` alone.** Either it prints only the number, then the hook waits, or also "Nothing waits for the answer yet … pigeon wait P42", then the session does, and the hook reads that and ends. It knows by `PIGEON_HOOKS`, which `session-start` sets for the commands of the session through `CLAUDE_ENV_FILE`:

- only if the plugin has the hooks (`PIGEON_PLUGIN_WAKES` in `hooks.json`; an older plugin may run a newer command), in a terminal, with somebody there, and from Claude Code 2.1.358 on. An older one may not know `asyncRewake` and would stand still until the answer comes, so `hook-wait` looks at the same things itself.
- It names the process of the session. A session that another one starts inherits the variable, but is another process. After a resume the hook runs again.
- **If the hook doesn't start although it should**, `hook-step` notices: after a step whose commands name `pigeon` and `ask`, it looks at all open questions of the session, and nothing holds `listening` within a second. Then it tells the session to wait. Not noticed is a `pigeon ask` inside a script, whose command doesn't say so.

Claude Code may stop waking a session if a hook "keeps exiting quickly", 8 times in a row (its changelog, 2.1.333). 11 answers in a row, each about 4 s after its question, all arrived.

**The hook at the start** (`SessionStart`) runs `pigeon session-start` whenever a session starts, comes back, was cleared or compacted. It prints nothing if nothing is open, because every session pays for each word. An older command doesn't know it and stays silent too.

**Codex has its own**, `pigeon codex-start`, only with its switch on. It always says how to ask, and after that which questions are open: the chat's own, with the command to wait again, and those of other sessions in the same folder or repository that nothing waits for. Which chat it is stands only in what the hook is given (`session_id`), `CODEX_THREAD_ID` is there just for the commands of a chat. The process says nothing either, all chats of the app share one. If the questions can't be read, how to ask is still said.

**Antigravity has its own too**, `pigeon antigravity-start` (`antigravity/hooks.json`). With `antigravityAsk` it says how to ask, and in any case which questions of other sessions wait in the folders of the chat.
- Antigravity runs it only for a new chat, never for one that goes on, so it can't name a chat's own questions.
- It calls the skill `pigeon:pigeon`, as Antigravity does with the skills of a plugin. Just `pigeon` is the one for Codex: Antigravity reads `~/.agents/skills` too.
- Nothing is said to subagents (`conversationId` isn't `rootConversationId`), with `CI` or `PIGEON_UNATTENDED`, and below an `agy` that was started with `-p`, `--print` or `--prompt`. That is read from the real arguments of the process, `ps` can't tell a space in one from the space between two.
- After a long chat was shortened it isn't said again (the user, 2026-12-31).

**Send questions to Pigeon automatically** (`allSessionsAsk`, off until the user turns it on): then the hook also tells each session to load the skill before its first question (`ASK_HERE` in `crates/cli/src/start.rs`). So Pigeon writes no rule into anybody's CLAUDE.md, and without the switch, the command or the plugin nothing is left of it. Tried with real sessions on 2026-12-28: it held after compacting as well as a line in a CLAUDE.md, 3 of 3 each.
- It comes again after compacting, so its words give way to an earlier `/pigeon off` or "ask me in the chat".
- **Not in a script.** `claude -p` in auto mode asked, and then waited for the answer without end. So nothing is said if Claude Code says that nobody is there (`CLAUDE_CODE_SESSION_ATTENDED=0`), or, if it says nothing about that, if it was started as `sdk-cli`. Neither was found in its docs.
- Outside auto mode Claude Code asks the user before a session loads the skill.

**What it costs:** each step of a session reads its whole conversation again, often 100,000 tokens, so steps count more than words (measured on 2026-12-29). That is why the hooks above do the waiting, and `ask` stays in the foreground: its number and its mistakes are there at once. Without the hooks it takes two more steps: `pigeon wait P42`, and reading what it printed. `wait` gives the session that asked only the answer, and says how to see the question again. Any other session gets the whole question with it. The skill has the common kinds in one line each. What can't be taken back, texts and `parts` are files of their own, read only when needed.

## The page and the app

A question whose log can't be understood never hides the others. `inbox()` names it in `damaged`, and the page says so once.

The page knows Rust only through `src/bridge.ts`: `inbox()`, `answer()`, `undo()`, `settings()`, `saveSettings()` (always all of them), what updates and notifications need (below), and the events `changed`, `open-settings` (from the Mac menu) and `swipe` (from `src-tauri/src/swipe.rs`, because only macOS knows when the fingers touch and lift). In a normal browser the bridge uses made-up questions (`src/demo.ts`), so every screen can be looked at and tested without the app.

New controls are built on `src/components/ui`, which comes from shadcn/ui (`base-nova`) and Base UI. A new look of such a part is a variant there, so it is changed once. Some rows, small buttons and fields are still plain elements with their own look.

A command of the app that reads files, starts something or waits is `#[tauri::command(async)]`. Without that it runs on the main thread, and the window stands still until it is done.

What is pressed in after an answer (`src/departure.ts`) is only a copy of the question. The next one is already there below it and has the keyboard, so an animation can never hold up or break anything. The toasts are React elements, but where they are is worked out in `src/toast-stack.ts`.

**The order of the inbox is made in one place on the page,** `src/order.ts`: for what was read, and for an answer that is taken back. The next question, the arrows and the numbers go by that list. The setting `inboxOrder` counts only there and sorts again at once. The store always gives the longest waiting first.

**An answer never counts for something the user hasn't seen:** the store refuses an old revision, and the page ignores answers for 0.7 seconds after it changed the open question by itself (`tooSoon` in `src/state.ts`), and the rest of a sentence whose note field went away. While the user looks at earlier answers there is no question to answer at all: everything that answers asks `answerable` in `src/state.ts`.

**The page sleeps while the window can't be seen.** macOS stops it a few seconds after that, also in the middle of loading something, and a video gives up after ten seconds without an answer. So a video loads only when the window can be seen, and again if the page slept in between (`src/components/Video.tsx`). We don't turn the sleeping off, it saves battery.

**The page draws as often as the display.** WebKit stops at 60 frames a second in an app, Chrome doesn't, so a toast flew up in 8 pictures instead of 17 (measured 2026-12-28 on a 120 Hz display; it takes as long, only the hop ends about 20 ms earlier). `src-tauri/src/frames.rs` turns that limit off. The switch isn't public: if a WebKit doesn't have it, Pigeon runs with 60 as before. A still window draws nothing either way.

**A video starts without sound**, because a web view may refuse sound that nobody asked for. The page still has to cope with a refused `play()`: then it is paused. While the one in full size loads, a canvas behind it shows the frame from the question, so it doesn't fly in empty.

## What was looked at

The rules are in `src/looked.ts`, pure and part of the state. Per question it keeps the **revision** that was looked at. A question is new if it has a later one, so an update or being asked again makes it new without anybody having to think of it.

- **What the user does with a question is read from the actions in the state** (`isDeed` in `src/state.ts`): ticking, answering a part, writing, full size. So it doesn't matter whether it came from a key, a click, dictation or a screen reader.
- What isn't an action comes from `src/use-looking.ts`: the second in front of the user, scrolling, clicks, and the keys that move through a question. Those keys are passed on by `src/use-keys.ts` **before** they do anything. 
- Neither counts in the first 0.7 seconds after Pigeon opened or updated a question. The rest of a sentence never does, however long it is: only after a pause of 0.7 seconds is it a new one. Keys that are held down don't count either.
- It is kept in `looked-at.json` in the app's own folder (`~/Library/Application Support/me.sebald.pigeon`), not in `~/.pigeon` (`src-tauri/src/looked.rs`). The store doesn't know it, and no command shows it: sessions never learn what the user has looked at. With `PIGEON_HOME` it lies there, because the numbers are other ones.
- What is gone for good is forgotten at the next start. If the file can't be read, every question is new once more. That does no harm, so nothing is said.

## Updates

Tauri's updater plugin, only used from Rust (`src-tauri/src/update.rs`). It looks at the start and once a day, and after an hour again if that didn't work. The new version is loaded into memory, and that checks its signature. It is put in place only by `restart_to_update`, in one step, so there is never half an app. If anything fails, the old one is still there. Whenever Pigeon closes it takes its number off the Dock icon first, because the next copy can only change its own. The page is told how far it is (`Update` in `src/bridge.ts`) and says nothing about a look the user didn't ask for.

- **An answer that still waits for its undo time goes out the same.** Its `deliverAt` is in the log and `pigeon wait` reads it there, so it doesn't matter whether the app runs. Only the chance to undo is gone, and what is typed but not sent. `lostByRestart` in `src/state.ts` knows both, and then the page asks first.
- **The new version opens in front.** Tauri's own restart uses `open -g`, which leaves the window behind all others. So `reopen_in_front` opens it first when Pigeon closes, and Tauri's is only the fallback.
- The restart waits until the last answer is written. After that the page takes no more answers.
- **No key, no updates:** as long as `pubkey` in `tauri.conf.json` starts with `PLACEHOLDER`, and in `tauri dev`, nothing is looked for.
- `requireSignedVersion`: the signature also names the version, so nobody can offer an old one as new.
- `createUpdaterArtifacts` is only set in `.github/release.sh`. Otherwise every local build would need the private key.
- Pushing a version tag starts `.github/workflows/release.yml`. If GitHub has no Mac free, `.github/ship.mjs` cancels that run and builds on the Mac it runs on. For both [ways](.github/RELEASING.md), `.github/ship.mjs` ties the approved preview to a commit and the tested draft to its asset hashes. `.github/prepare.mjs` works in a disposable clone. `.github/verify.mjs` checks both app bundles and calls the Rust example `verify-update` to verify the archive and signed version with the previous release’s public key. `.github/release.mjs` writes the updater feed, and stops a release if the versions differ, or if the key isn't the one that installed Pigeons know.

- The page asks for a look each time the settings open (`look_for_update`), unless automatic updates are off.
- The setting counts at once: `save_settings` wakes the thread that looks (`update::wake`).

## Larger and smaller

The menu "View" zooms the page as a browser does (`src-tauri/src/zoom.rs`, `WKWebView.pageZoom`). The window and its three buttons stay. Tried on 2026-12-31 with a `WKWebView`: `innerWidth`, `dvh` and media queries follow, so the layouts for small windows apply by themselves.

- **The size is `zoom` in `settings.json`,** percent, and only the menu writes it. The page saves all settings from its own copy, so `save_settings` keeps the stored size. A Pigeon that doesn't know it leaves it out when it saves, then it is 100 again.
- **The page has to know it** for the room beside the window's buttons. CSS can't find it out, so `main.tsx` puts `settings.zoom` into `--zoom`.
- **What macOS counts in its own points is converted:** the swipe (`use-swipe.ts`) and moving a picture with two fingers (`deltaX` of a wheel event, `FullSize.tsx`). Dragging a picture goes by `clientX`, because `movementX` isn't necessarily counted in the page's pixels.
- **Tauri's own items "Zoom In" and "Zoom Out" don't work here:** they send `zoomIn:` and `zoomOut:`, and nothing in the window knows these. Its `zoomHotkeysEnabled` would take ⌘ 0 and forget the size.
- **The key "+"** can't be named in Tauri, it drops such a shortcut without a word. So `zoom.rs` sets it on the menu item itself, and a second, hidden item has ⌘ =.

## What only the Mac knows

Whether Pigeon opens at login and whether it may send notifications can be changed in the Mac's own settings. So neither is stored. `mac()` asks (`src-tauri/src/mac.rs`), when the settings open and whenever the window comes to the front.

Open at login is Apple's `SMAppService`, not the autostart plugin. That one writes a file and only looks whether the file is there, so it would still say "on" after the user turned it off. `SMAppService` needs no permission, stands under "Login Items" with Pigeon's icon, and still knew the app after an update and after it was moved. It needs macOS 13.

It can't pass an argument, but the Mac names the reason in the event that opens the app (`opened_at_login`). The window starts hidden (`"visible": false`) and is shown unless that reason is the login.

## What Claude sessions need

`src-tauri/src/command_link.rs` and `skill_link.rs`, what both need in `claude.rs`, asked for together with the rest of `mac()`.

- **The command lies inside the app**, next to its own program, and `~/.local/bin/pigeon` is only a link to it. So an update of the app brings the new command along. The link is made when the user clicks, never by itself. No link is made to a disk image or to the place where macOS runs a fresh download, both go away.
  - **Only this app's command counts.** Another program called `pigeon` is the user's, whatever it does, and it is never started to find out. Connecting puts it aside as `pigeon-before`, if that name is free.
  - **Disconnecting only undoes what connecting did.** That stands in `command-link.json` in the app's own folder, written before the first change: which links Pigeon made, and what it put aside, known by its number on the disk or where it leads. A `pigeon-before` that isn't in there stays. After a stop in between, the next click goes on from the note. A link from before there was a note may go if it leads right to this app, but then nothing is brought back. The next "Connect" writes one for it.
  - **After a move to a new Mac** the command that was put aside has another number on the disk. Then "Disconnect" leaves it as `pigeon-before`, and doesn't say so.
  - **A gap that stays:** a file that something else puts there in the few milliseconds between the look and the last step is replaced.
- **Only built in with `--config src-tauri/bundle.conf.json`**, as `.github/release.sh` does. `src-tauri/command.mjs` builds it first. In `tauri.conf.json` it would have to be there for every `cargo check`. Without it the settings say that this copy has none.
- **The skill lies inside the app too** (`Contents/Resources/plugin`), and one link in `~/.claude/skills` leads to it (`src-tauri/src/skill_link.rs`). Claude Code loads a plugin that lies there by itself, with its hook, as `pigeon@skills-dir`. An update of the app brings the new skill along.
  - The app never runs `claude plugin install`: that writes the user's whole `settings.json` anew, in its own order, and uninstalling doesn't bring the old one back (tried with 2.1.358).
  - **Pigeon only changes or removes a link it made itself.** Which one that is stands in `skill-link` in the app's own folder: where it leads, its number on the disk and when it was made. So the same link made by hand counts as the user's. Anything else with that name stays, also a broken link that looks like Pigeon's. If the note is lost, the link counts as somebody else's.
  - If Claude Code has the plugin installed for all projects, no link is made: it wouldn't be loaded, also if that plugin is turned off. One that is only for single projects doesn't count, there the link works everywhere else.
  - If `~/.claude` or `skills` is a link to a disk that is away, adding and removing say so and change nothing. One at a time, also between two copies of the app, with one lock for both links (`links.lock`).
  - **`~/.local/bin` isn't on every Mac's `PATH`.** Then the sessions wouldn't find the command, and nobody would notice. So the hooks look there too, and `session-start` adds the folder to the end of the `PATH` of that one session, by the file that Claude Code gives a hook for this (`CLAUDE_ENV_FILE`). Tried in a real session on 2026-12-28. No file of the user's changes.
  - **Connecting** (`connect` in `src/pigeon.ts`) adds what is missing and then turns on `allSessionsAsk`, only if both are there. **Disconnecting** turns that off first, then takes away the links. If that can't be saved, the links stay: a session that is told to ask but can't is worse. "Disconnect" is there as long as one of the links is Pigeon's (`ours`), also if it leads nowhere. A `pigeon wait` that runs goes on without its link.
  - **With `PIGEON_HOME` the app leaves the real `~/.claude` alone** and refuses, unless `PIGEON_USER_HOME` names a home folder in full. The same for the command.
  - **Only `~/.claude`.** With `CLAUDE_CONFIG_DIR` Claude Code looks somewhere else, then the app says that it can't connect. Opened from the Dock it doesn't see that variable.
  - If the app was moved, the link leads nowhere and sessions start without the skill and say nothing. Then it is `moved`, and can be repaired.
- **A plugin that Claude Code has installed is only looked at.** Claude Code installs and updates it. Its version is in its `installed_plugins.json`, and it counts as old if the app came with a newer one or Claude Code has already heard of one. Nobody is asked over the internet, so a newer one that neither of them knows isn't noticed. That file isn't a promise of Claude Code: if it looks different one day, the settings say that they can't tell.

## The notification

`first_question` in `src-tauri/src/watch.rs` decides, `src-tauri/src/notify.rs` shows it. Not with the official plugin: on the Mac that uses an interface Apple gave up, always claims that notifications are allowed, and loses a click when Pigeon isn't running any more. So it is Apple's `UserNotifications` through `objc2`.

The number of the question is the name of the notification. A click keeps it in `Clicked` until the page asks for it (`clicked`), so it also works if the click starts Pigeon. macOS asks for permission with the first notification and remembers the answer. If the user says no, nothing else changes.

Types are written once in Rust and generated for TypeScript: those of the store into `src/types.gen.ts`, those of the app into `src/app-types.gen.ts`. Never edit these files, a failing test says how to write them again.

## First version

In: inbox, one question with pictures, answers by click and key, note, undo, the confirmation before merging and so on, full size with zoom, closing the list, empty inbox, light and dark, number and jump, "Not picked up yet" with "Copy answer".

Added since: updates, the notification, open at login, the command inside the app.

Next: Codiff, videos, "Reopen session".

## Playground

`pnpm storybook` (port 6060) shows the parts of the app and their motion with the questions from `src/demo.ts`. Stories: `stories/`, first the whole app, then four groups from the ground up: foundations, components (single parts), motion (its values, and the parts that are about movement), patterns (several parts for one task, like answering a question). The group is the first word of a story's `title`, not its folder; the order is in `.storybook/main.ts`. What has to be started to be seen moving is the story "In motion" of its part. Write every story as `meta.story({ ... })` itself: Storybook leaves out what a helper function returns. The toolbar slows everything down to a tenth: `clock.speed` in `src/spring.ts` for the springs, `playbackRate` for what the browser moves. Storybook's own keys are off, they would take the letters that answer a question.

"Foundations" shows the colours, type, shapes and icons, "Motion" the motion values. The pages read the values, and what their comments say, from `design/colors.css` and `src/app.css`. What the CSS doesn't say is in `stories/foundations/words.ts`; `tests/unit/foundations.test.ts` fails when something is missing there. "Design principles" quotes `DESIGN.md` and `SPEC.md`: the quotes are in `stories/foundations/principles.ts`, and the same test fails when a quote is no longer in its section.

## Tests

| Command | What |
|---|---|
| `pnpm test` | State, keys, sizes: everything pure in the page |
| `pnpm test:e2e` | The page in Chrome with made-up questions: keyboard, all kinds, motion, WCAG |
| `pnpm test:rust` | Store, command and the Mac part. `crates/cli/tests/many.rs` runs many real processes at once and kills some of them |
| `pnpm test:skill` | The skill `/pigeon` with real Claude sessions, the real command and made-up answers (`tests/skill/`). Costs usage, so only by hand, after a change to the skill. `--runs 3` because sessions differ, `--without` to see what the skill is good for. That its examples are valid questions is checked for free in `test:rust` |

GitHub runs all of them on every push, except the skill tests (`.github/workflows/test.yml`). The Rust tests need a Mac, and GitHub is often short of them. So they run before a push to `main` on the Mac that pushes, if something they read has changed (`.githooks/pre-push`, `.github/mac-needed.sh`). GitHub runs them again on `main` and for pull requests from others (`mac.yml`), but nothing waits for that. The storage tests also run on Linux every time. If GitHub has no machine free, a run starts again by itself, at most twice (`.github/try-again.sh`).
