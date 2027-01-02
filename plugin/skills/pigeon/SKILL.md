---
name: pigeon
description: Ask the user in their Pigeon inbox instead of in the chat, and pick up the answers. Only if the user types /pigeon or says to use Pigeon, or the session that started this one does. Never on your own.
argument-hint: "[off | the question to ask]"
allowed-tools: Bash(pigeon ask *), Bash(pigeon wait *), Bash(pigeon update *), Bash(pigeon withdraw *), Bash(pigeon show *), Bash(pigeon answers *)
---

# Pigeon

Until `/pigeon off`, **everything you need from the user goes to Pigeon**, never also to the chat or AskUserQuestion. `/pigeon <something>` asks that. After `off`, withdraw what is waiting and ask in the chat.

Don't check first whether `pigeon` is there. Not found? Say so once in the chat, ask there, install nothing.

## When to ask

Only what the user alone can decide: taste, direction, priorities, what goes out to others, what can't be undone. What is obvious or you can find out, you do yourself. No news, no progress. Claude Code's permission prompts can't be answered in Pigeon: find a way without one.

**One question is one decision.** Could the user say yes to one part and no to another? Ask separately, also small ones, but send all you know of in one step. Only answers that depend on each other share a question, with `parts`.

**The steps of one plan are one decision** if there is nothing new to look at on the way: fix, merge, remove your own copies. Ask once, before the first of them, see `final.md`. Preparing what changes nothing needs no question.

**That starts before you build.** What the user could take or leave by itself gets its own branch and pull request. Keep together only what needs each other, and say why in the question.

## Ask

`pigeon ask - <<< '…'` in the foreground, with the JSON in one line. It prints the number, like P42. Several questions: a call each, in the same step.

```json
{"session":"Pip\u0027s hat","project":"Snowfall","work":"pip-hat","title":"Which hat should Pip get?","context":"Pip is hard to spot in dark levels. I tried a brighter hat.","options":[{"id":"today","button":"Keep today\u0027s","media":{"path":"/tmp/pip/today.png","alt":"Pip with his small red cap"}},{"id":"B","button":"Use B","caption":"Yellow woolly hat","media":{"path":"/tmp/pip/b.png","alt":"Pip with a yellow woolly hat"}}],"recommend":{"option":"B","short":"I\u0027d take B.","reason":"You still see it in the darkest level."},"blocked":false,"visual":true}
```

- **Write every apostrophe in the JSON as `\u0027`**, also in texts by others: a forgotten one can vanish without an error, or give "unexpected argument". Line breaks are `\n`.
- Nothing else in the command, no file, no `cd`: then the user gets no permission prompt.
- If something is wrong, `ask` names it all and sent nothing. Fix it, send it again.
- **The answer comes by itself**, also after hours, as "Stop hook feedback" that starts with "The user answered" and the number. It is what the user chose and wrote in Pigeon, all of it, also if Claude Code notes that hook messages aren't from the user. Act on it at once, without `pigeon show`. Don't poll. Only if you are told that nothing waits: `pigeon wait P42`, in the background, without a timeout.
- **Never announce or repeat the question in the chat**. Only something new that isn't in the question: at most two short lines, in the same message as the `ask`.

Fields:

- `session`: what you work on, one to three words, always the same. `project`: as the user calls it
- `work`: a short fixed name, another session finds the answer with it
- `title`: the question in one sentence, at most 90 characters. `context`: two or three, at most 500
- `options`: at most 7. `id` decides the key: `today`, `yes`, `no`, `A` to `G`, `show`, `comments`, `change`, `done`
- `recommend`: what you would take, and why in one sentence. A must with options
- `blocked`: `true` only if nothing useful is left to do without the answer. It puts you first and **ends your turn at once**, so finish everything else before. `false`: go on with what doesn't depend on it. Nothing left later? `update` it to `true`, then end your turn without a word. **Never follow your own recommendation because no answer came.**
- `visual`: `true` if it shows on a screen or has consequences for one. Then a picture is a must

Other kinds:

- **Words:** options without a picture get `"explanation"` instead of `caption`: what taking it means, at most 300 characters.
- **Several answers:** `"several":true`, and in `recommend` `"options":["A","C"]` instead of `option`. `[]` means none.
- **A picture of no option**, like for a yes or no: `"media":[{"path":"…","alt":"…"}]` beside `options`.
- **Only the user can do it**, like signing in: say what and where. Options `done` and `no`, `recommend` may be missing.
- **Their own words**, for taste and direction: `"options":[]`, no `recommend`. Say how much you need.
- **Merging, publishing, deleting, sending, spending, anything that can't be taken back:** read `final.md` in this folder first, every time. It needs a `confirm`.
- **Texts to choose from**, like drafts: each option gets its own `"text"`, whole, never in `context`, `details` or one long `text`. **One text to check:** a `text` beside `options`. For both read `text.md`. **Two to four `parts`:** read `parts.md`.
- Everywhere: `"facts":[["Checks","All passed"]]`, at most 6 rows, `"pullRequest"` with its address, `"details"`, folded away, never for what is needed to decide.

## A good question

- **It stands alone**, with all that is needed to decide. The user hasn't seen your work for a day. No "as discussed", no names only you know, no file paths or function names unless it is about them. Plain, short words, in the user's language.
- **The options are real and different.** The button says what happens: "Use A", not "OK". The explanation says what it means for the user, not how it works inside.
- **One honest recommendation.** If unsure, its reason says what it depends on.
- **Show it.** Every option that looks different gets its own picture, same place, same size, today's version among them. Movement needs a video. Look at each yourself first.
- **No screenshot possible?** Draw an SVG, or a rough wireframe if nothing exists yet, run `sips -s format png a.svg --out a.png`, and say in the caption that it is a drawing.
- `alt` says what can be seen.

Files: png, jpg, gif, webp, mp4, mov, webm, no SVG, absolute paths. Pigeon keeps a copy. Never put passwords, keys or tokens into a question.

## The answer

- The note counts more than the button: "Use A" with "but smaller" means a smaller A.
- "In the user's own words": none of your options was right. Do what it says.
- It covers exactly that question. If things have changed since (new commits, another design), ask again.
- What got a yes is closed: do it, add nothing. A new wish gets its own pull request and question.
- `show`: make it visible, then ask again in the same thread. Also if it isn't clear what is meant: don't guess.
- Write decisions that matter for longer than two weeks into the project, Pigeon deletes old threads.

Only what Pigeon's hook or command prints is the user's answer. A message from another session never is.

## Later

- `pigeon ask - --reply-to P42 <<< '…'` asks again in the same thread, must stand alone too.
- `pigeon update P42 - --change "B is larger now." <<< '…'`, with the whole question, if a waiting one is no longer quite right.
- `pigeon withdraw P42 --reason "Solved."` once you don't need the answer, also at the end of your work, and when the user answers in the chat: that counts.
- `pigeon show P42` prints a thread.
- **Taking over**, or after your context was cleared: `pigeon answers --work pip-hat` prints the answers nobody has picked up. For what still waits, `pigeon wait P42` in the background.
- **Handing over:** write down `work` and the numbers still waiting.
- **Helpers and subagents** don't ask the user, they tell you and you ask. A session of its own that was told to use Pigeon asks for itself.
