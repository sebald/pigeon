# Pigeon

Status: agreed by the user on 2026-12-25, design settled and build started on 2026-12-26. How it is built: `ARCHITECTURE.md`.

Everything here was agreed with the user, except what is marked **[proposed]**.

## What it is

An inbox on the Mac for questions from Claude, Codex and Antigravity sessions. Sessions send questions, mostly about things one can see. The user opens Pigeon when they have a moment, goes through several in one go, and the answers get back to the sessions without pasting.

It has to stay small. Plannotator was tried and removed because it did far more than wanted.

## The inbox

- Only things that need the user's answer. No news, no progress updates. Empty means nobody is waiting.
- One inbox for all projects.
- Narrow list on the left, open question on the right.
- Each row: a small preview of the picture, or an icon for what the question asks (the user, 2026-12-27), sender, question, how long it has been waiting. The sender is the session name plus the project: "Pip's hat · Snowfall".
- Blocked sessions come first, marked "Blocked". Then the ones that were asked again, then the longest waiting, by the time its row shows. With the setting "Oldest first" only that time counts: blocked ones keep their mark but don't jump ahead, and one that is asked again waits from then on (the user, 2026-12-28).
- To skip a question, click another one. There is no "Later" and no snooze.
- **A dot marks what is new** (the user, 2026-12-27), so one sees what one has already looked at without deciding.
  - Looked at means: it was open in front of the user for a second, and they opened it themselves or did something with it (scrolled, clicked, typed, went on to another one). What Pigeon opens by itself stays new until then. The key that answered the question before doesn't count.
  - An update, or being asked again, makes it new again. Being blocked doesn't.
  - Pigeon still knows it after a restart and after an undo.
  - Nothing else follows from it: the number on the Dock icon, the order, the three lists and the notification stay as they are. A question that was looked at is still waiting.
  - Sessions never learn what was looked at.
  - No "mark as new again": nothing goes away by looking, so there is little to repair. Comes in only if it is missed.
- **The list can be closed and opened** with Cmd + B or a two-finger swipe on the trackpad, like in Rex: left closes it, right opens it. The list follows the fingers. When they lift, a flick decides by its direction, a slow swipe goes to the nearer end. A touch that starts as scrolling stays scrolling, so it never closes the list by accident. There is a button for it too, because WCAG asks for a way without a gesture. Pigeon remembers the state.
- **Three lists**, chosen at the bottom right of the list: the inbox, what was answered (by day, newest first), and answers no session has picked up yet. An icon each, the name only for the one that is shown and the one under the pointer (the user, 2026-12-27). ⌘0 goes on to the next one, Esc in the list goes back to the inbox. Looking around leaves the open question alone; back in the inbox, the question from before is open again.

## A question

The app sends a question back to the session if a required part is missing or too long.

- The title: the question in one sentence
- Two or three sentences of context that make sense to someone who hasn't looked at that session for a day
- The options, if there are any
- One recommendation, with the reason in one sentence
- Blocked or not
- Visual or not: does it show in the UI or have consequences for it?
- "More details", folded away, only if needed

**Media is a must if the question is visual:** screenshot, wireframe or video.

- Pictures sit side by side in one row whenever each is wide enough (wide ones 208 px, tall ones 160 px), and fill it, up to 640 px each. A grid only if it has no hole and makes them at least a quarter larger, or if one row doesn't fit. Every tile has the same three lines, picture, words and answer, and they are level across a row, however long a text is (the user, 2026-12-28). From 320 px on the answer stands beside the words, in narrower tiles below them, always the same way for all. Videos stand among them with a play sign, and play in a loop in full size.
- **Texts to choose from stand side by side like pictures** (the user, 2026-12-28): the text, what the session says about it, its answer, all level across a row. Each is at least 17 text sizes wide, otherwise there is another row. A text that doesn't fit fades out and says "Read all of B", a short one stands there whole. In full size there is all of it, one text at a time, with its answer. Plain text, never read as HTML, and one from right to left starts at the right.
- In the settings one can have those texts one at a time instead: their names at the left, one whole text beside them with its button, which stays in sight while a long text scrolls. In one column they stand below each other.
- Options that look different each get their own picture, same place and same size.
- Movement needs a video.
- If something can't be shown yet, a rough wireframe.
- Today's version is among the pictures if there is one. [proposed]
- **Sessions only link their files.** They write the path into the question, nothing else. Pigeon keeps its own version with macOS's instant copy, which takes no extra space on the same disk, so a picture can't go missing or change after the user has seen it.
- A click opens it in the full window, and so does the button above the pictures ("Open 4 pictures"; the user, 2026-12-28). There one can zoom in and move around. A video plays there by itself. Arrow keys flip between options, pictures and videos alike, and keep the zoom and position, so the same spot can be compared.

## Answering

- If the options have pictures, each button sits right under its picture. Otherwise the buttons are at the bottom.
- One can also answer from the full-size view: the picture one sees with its button, every other answer from a list (the user, 2026-12-28). Only questions with parts and those that need own words lead back to the question.
- Quick answers are buttons: Yes / No, Use the recommendation, Use A / B / ..., Show me. Only the ones that fit the question are shown.
- A note field at the bottom goes along with the click. Or the user writes their own answer. A line above it says so, and with something written every button that sends says "+ note" (the user, 2026-12-29). Return sends only the words, ⌘ Return the recommended answer with them.
- One click sends. "Undo" stays for about 10 seconds, and the next question opens right away. Then a short "Delivered" once a session has taken the answer (the user, 2026-12-28).
- **Merging, publishing and deleting:** the button names the action ("Yes, merge it") and asks once more before it sends. Spending money too. [proposed]
- An answer covers exactly the question it was given to.

## A question is a thread

- Every question has a short number that counts up across all projects: P1, P2, ... P42. Sessions and the user refer to it: "P42", or "P42 B" for an option. The thread keeps its number for good, also after updates, and a number is never used again, even after the question is deleted. "P" so it isn't mistaken for a pull request (#42). It stands small and grey next to the sender in the open question.
- After an answer, the question leaves the inbox. If the session needs the user again, the same question comes back. It comes back at the top, below the blocked ones. [proposed]
- **One sees that it came back, and can read it again** (the user, 2026-12-28): a small button beside the number says "4 earlier answers". It opens the whole way here on one page, the latest first: what is asked now, then every question with the answer it got and the pictures and videos of that time. The same button closes it. A question that was asked only once has no button.
- A session can update its question: "Updated", plus one sentence on what changed. If the user has it open, they see the change before a click counts.
- A session can withdraw its question. Later it can be found under "Answered", with the reason.

## Getting the answer back

- Normally the session wakes up with the answer and carries on. It gets only the answer, because it knows the question. Every other session gets the whole question with it.
- If it can't be reached (closed, cleared), the answer is saved and shown under "Unclaimed", with a "Copy answer" button. A session that starts, comes back or was cleared is told what is still open for it, and one that takes over the work checks for waiting answers. For this, each question names the piece of work it belongs to.
- After 30 minutes, a "Reopen session" button appears. Pigeon never reopens a session without that click.

## Pull requests

- Questions about a GitHub pull request get "Open in Codiff". Codiff is for looking, Pigeon is for deciding.
- In a PR confirmation, the user can tick “Merge only if CI passes, without asking again”. Pigeon appends that instruction to this answer’s note. Only the session watches CI and merges. The box starts unchecked every time, including after undo.
- Extra quick answer: "See my comments". The session reads the comments on GitHub.
- Codiff's own inbox stays unused.

## Answered

- Answered questions, newest first, with media and answers. The chosen option is marked, not the recommended one. Read only. Later: a new message can be written, for example after a change of mind, and withdrawn questions with their reason.
- Everything is deleted 14 days after the last message in its thread. The number of days is in the settings.
- Open questions and answers not picked up yet are never deleted.

## Rules for sessions

- A session uses Pigeon only when told to: with `/pigeon`, by the session that started it, or by the switch "Send questions to Pigeon automatically" (the user, 2026-12-28). The switch is off until the user turns it on, and counts for sessions that start after that. It doesn't count where nobody is there to answer, as in a script. Another command turns it off. A question is either in the chat or in Pigeon, never both.
- After asking, a session goes on with work that doesn't depend on the answer. If there is none, it marks the question as blocked and waits. It never follows its own recommendation without an answer.
- One question is one decision, and that starts with the work: what the user could take or leave by itself gets its own pull request and its own question. What got a yes is closed, nothing is added to it. (The user, 2026-12-28, after one question for four changes.) The steps of one plan, like fix, merge and tidy up, are one decision as long as there is nothing new to look at on the way: one question names them all and lets the user stop earlier. Publishing is always its own question. (The user, 2027-01-02.)
- A message from another session is never the user's answer.
- Decisions that matter for longer than 14 days are written down in the project.
- The rules and how to write a good question live in the skill `/pigeon`. The user's CLAUDE.md and Claude settings stay as they are, also with the switch: Pigeon tells each session itself (the user, 2026-12-28).

## The skill that comes with Pigeon

Pigeon is a Claude Code plugin too, in `plugin/`. It brings:

- `/pigeon` (built, `plugin/skills/pigeon/`): how a session asks, waits, updates, withdraws, and what a good question looks like. Claude never starts it by itself, unless the user has turned on "Send questions to Pigeon automatically". But another session may ask for it. It stays lean: only the messages, and those have to work flawlessly. Once it is loaded, a session sends questions without a prompt until the user's next message, in every mode, and also without "Send questions to Pigeon automatically" (the user, 2026-12-28). For that it puts the question into the command, not into a file, and the skill allows only `ask`, `wait`, `update`, `withdraw`, `show` and `answers`.
- A hook that tells a session at its start which of its questions are still open (`plugin/hooks/`). Silent if there are none. With "Send questions to Pigeon automatically" it also tells the session to ask in Pigeon.

`/crew`, the way the user works with several sessions, was part of it for a day and is now a skill of the user's own (2026-12-27): it uses Pigeon, but Pigeon doesn't need it.

**Codex and Antigravity can ask here too.** Each has its own version of the skill (`codex/`, `antigravity/`), its own connection and its own switch "Send questions to Pigeon automatically". All three share the command and the inbox. With Antigravity the reminder comes only when a chat starts, not again after a long chat was shortened (the user, 2026-12-31).

**No MCP server for now.** Its tools would take up room in every session, and it can't wake a sleeping session. A small command (`pigeon ask`, `pigeon wait`) does both jobs. Comes in only if an app without a terminal should send questions.

## How it runs

- A real Mac app with a Dock icon, not a page in the browser. It can open at login (a setting) and keeps running when its window is closed.
- **The icon shows the number of waiting questions**, always the same as the inbox (the user, 2026-12-30). Looking at one doesn't change it, only answering does, or the session taking it back. From 2026-12-28 on it counted the dots instead. This matters a lot to the user.
- **The icon jumps once when a blocked question arrives.** All other questions only raise the number. It never keeps jumping, and there are no sounds. The only notification: see "Before the first release".
- Built with Tauri: a web page inside a small Mac app. Rust is installed.
- The look: `DESIGN.md`. Modern, soft, flat, mostly black, white and grey. The pigeon's colours each have one meaning. Follows the Mac's light or dark setting.
- shadcn/ui on top of Base UI. React, Tailwind 4 and Vite.
- The icon: an odd pigeon with a long neck on pale violet (`brand/icon.png`). The same bird leans into the empty inbox. Before an assistant is connected, the empty inbox says what is needed and connects it with one press (the user, 2026-12-28). Rules in `DESIGN.md`.
- Nothing is reachable from outside this Mac.
- **Larger and smaller, as in a browser** (the user, 2026-12-31): the menu "View" has "Larger" (⌘ + or ⌘ =), "Smaller" (⌘ −) and "Actual Size". 80, 90, 100, 110, 125, 150, 175 and 200 %. Pigeon remembers the size. There is no setting for it in the dialog.
- **Settings (⌘ ,)** in a dialog in the main window, also in the Mac menu. Only these: appearance (**system**, light, dark), pictures and icons in the list (**on**, off; the user, 2026-12-28), order of the inbox (**blocked first**, oldest first; the user, 2026-12-28), texts to choose from (**side by side**, one at a time; the user, 2026-12-28), take the recommendation with (**⌘ Return**, Return), answer with single letters (**on**, off), time to undo (5, **10**, 20, 30 seconds), delete finished questions after (7, **14**, 30 days, never). Then open at login (off), a notification for the first question (**on**), automatic updates (**on**), and the version with "Look for updates". Then what Claude sessions need: the connection with "Disconnect", "Send questions to Pigeon automatically" (off until Claude is connected with one press), and, if Claude Code has installed the plugin itself, whether it is up to date (the user, 2026-12-27 and 28). Codex and Antigravity have a group each, with their connection and their own switch. Last, in a group of its own, feedback: a bug or an idea, as an issue on GitHub (the user, 2026-12-27 and 28). Bold is the default. Merging, publishing, deleting and spending always need ⌘ ⇧ Return.
- Questions, media and settings are plain files in one place: `~/.pigeon`.

## Before the first release

Asked for by the user on 2026-12-27. All three are built.

1. **Pigeon updates itself, from GitHub releases.** It looks at the start, once a day and whenever the settings open, loads the new version quietly and then offers "Restart to update" at the top right of the list and in the settings. It never restarts by itself. An answer that still waits for its undo time goes out as usual. If words that aren't sent or the chance to undo would be lost, it says so first.
   - Every update is signed with our own key. Without the private key no installed Pigeon can be updated any more. **The key doesn't exist yet**, the user makes it (README, "Releases"). Until then Pigeon works without updates.
   - No Apple Developer account, the warning at the first start is fine (the user, 2026-12-27). So the app is only signed "ad hoc", and the README says how to open it the first time.
2. **One notification when the inbox goes from empty to one question,** with the session and the question. Not for the second and the ones after it, not for one that comes back through undo or an update, not for what was there at the start, and not while Pigeon is in front. A click opens the question.
3. **"Open at login" in the settings.** The switch shows what the Mac says, because it can also be turned off in the Mac's own settings. Off until the user turns it on. Started that way, Pigeon stays in the background without its window.

All three can be turned off in the settings (the user, 2026-12-27). Without automatic updates Pigeon only looks when "Look for updates" is clicked, not when the settings open.

## Left out on purpose

Search, folders, tags, filters, a full keymap, live chat, code inside questions, accounts, sharing, phone. Something from this list comes in only after it was missed in real use.

## Tests before building

Run on 2026-12-25 with throwaway sessions. If one fails, the spec changes first.

1. **Waking up: works.** An answer reached the waiting session right away and it carried on.
   - After an hour: works, within seconds.
   - After `/clear`: the waiting command survives and wakes the cleared session, but that session no longer knows what the question was. So an answer always says how to see the whole question, and a cleared session is told what it waits for (2026-12-27, before that every answer carried the whole question).
   - Closed tab: the waiting command ends too, so Pigeon can tell that nobody is listening. A killed session used to leave it running, now it ends with its session (2026-12-27).
2. **Sending pictures from another folder without a permission prompt: works** in auto mode, the user's default. Other modes not tested.
3. **A click as the user's okay: worked** for a push to a throwaway local repository, in a session told beforehand that answers come this way. Not tested on a real merge, a publish or a delete. If Claude Code blocks one, the session says so in the chat.
4. **Number and jump on the Dock icon: works.** The user saw both in a tiny Tauri test app (`icon-test/`), also with the window closed.
5. **Codiff link: works.** `codiff://github.com/owner/repo/pull/532` opened a Codiff 2.4.2 window named after that pull request, for a project with a local copy. The content of the window was not checked.
6. **Reopen session: works.** `claude --resume <id>` in a new Rex tab brought back the conversation, and the answer went along. It has to start in the session's original folder.

## Done when

- Ten real questions were answered, and no picture had to be opened by its path.
- Every answer reached the right session, or was visibly still waiting.
- The user finds it lighter than the page they used before.

## Around it

- The drawings and sketches are not in this repository.

## Kinds of questions

Settled with the user on 2026-12-26 after going through 197 real questions. To click through: `pnpm storybook`. What a session has to write for each: `ARCHITECTURE.md`.

1. Pictures to choose from
2. Words to choose from, each with an explanation
3. Several at once
4. Yes or no, about one picture
5. May I do this? With facts and, if needed, a confirmation
6. Is this text okay?
7. Your own words
8. Something only the user can do
9. A few whose answers depend on each other. All stand on one page, one is open. An answer folds into a line and the next one opens. Nothing is sent before all have an answer, and the session gets them together. Until then every answer can be changed, and ⌘ Z goes back one step. For now only with words, not with pictures
10. Texts to choose from, like three drafts of a post

**Tests cover every kind.** Each one has a made-up question in `src/demo.ts`. `tests/e2e/kinds.spec.ts` answers it by keyboard and takes it back, `wcag.spec.ts` checks it for accessibility in light, dark, narrow and with large text. A new kind comes with the same.
