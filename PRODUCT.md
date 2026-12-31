# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pigeon is for people running several Claude, Codex or Antigravity
sessions on a Mac. They let work continue across projects, then review a batch of decisions when they
have a moment. Many questions involve comparing pictures, videos or drafts.

## Product Purpose

Give people one place to see who needs an answer, inspect the work and reply.
They should be able to clear a batch without hunting through chats, opening
pictures by file path or pasting answers back into sessions. Every answer must
reach the right session or remain visibly available for pickup.

## Positioning

Pigeon brings questions from all three assistants into one local inbox across
projects. Each question carries its sender, the work to review and a way to
answer. The session can pick up the decision and continue while the person
moves on to the next question.

## Operating Context

The React frontend runs in the Mac’s WebKit through Tauri on macOS 13 or
later. Sessions use the local `pigeon` command. The browser demo uses fictional
questions and runs with `pnpm dev` at http://localhost:1420.

People usually work by keyboard. They can open media at full size, compare
options, add a note, answer or move on. Blocked sessions come first by
default. People can choose oldest first instead.

## Capabilities and Constraints

- The inbox contains only questions awaiting a decision. A dot means new.
  Looking at a question clears the dot but leaves the question in the inbox.
- A question keeps its number across updates and follow-ups. People can
  review earlier answers alongside the material they saw at the time.
- Undo is available immediately. People can revisit decisions in Answered.
  Unclaimed holds answers that sessions have yet to pick up.
- Questions, media and answers stay local in `~/.pigeon`. Pigeon requires no
  account. People can disable the GitHub update check.
- Codex handles its own permission prompts. Connecting Pigeon does not
  authorize actions in Codex.

## Brand Commitments

Use warm, plain language. An empty inbox says “Nobody is waiting.”
Keep the original pigeon in the app icon and empty inbox. Use
`brand/build.mjs` and the existing master artwork. Never redraw the bird.
Follow `DESIGN.md` for the established visual and interaction rules.

## Evidence on Hand

- `SPEC.md` records the review of 197 real questions behind the question
  types, the agreed behavior and proposals still under consideration.
- `README.md` describes the current setup of Claude, Codex and Antigravity
  and supported workflows.
- `src/demo.ts`, `design/examples/` and `stories/` supply fictional examples
  for the public repository. Keep real people, projects and media private.
- `tests/e2e/kinds.spec.ts` covers answering and undoing by keyboard.
  `tests/e2e/wcag.spec.ts` covers accessibility across display settings.

## Product Principles

1. Protect the inbox from progress updates and news. Empty means nobody is waiting.
2. Put the work being judged first. Opening or inspecting it never sends an answer.
3. Keep the person in control. Distinguish the session’s recommendation from
   the person’s choice and make mistakes easy to undo.
4. Make delivery clear. A person should always be able to tell whether a
   session has picked up an answer.

## Accessibility & Inclusion

Every screen must meet WCAG 2.2 AA. Check it with automated tests, keyboard
alone and VoiceOver. Preserve visible focus, alternatives to gestures,
optional single-letter shortcuts, 200% text resizing and reduced motion.
Require descriptions for pictures. Announce arrivals, sends and errors
without moving focus.
