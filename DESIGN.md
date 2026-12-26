# How Pigeon looks

Binding for everything in the app. What the app does: `SPEC.md`. Drawings: `sketches/screens/`.

## Character

**Modern and friendly.** Flat, soft, simple and minimal, with one odd pigeon.

- Modern: lots of space, large clear type, few elements, no decoration, instant reactions.
- Friendly: round corners and a round typeface, warm plain words ("Nobody is waiting", not "0 items"), the pigeon.
- If the two pull apart, the calmer choice wins. Friendly never means childish or loud.

**What's in the mail shines, everything else steps back.** When in doubt, leave it out.

- Pictures are as large as the window allows, with no card or frame around them. Only the recommended one gets a ring.
- Nothing is said twice. "Blocked" and the waiting time are only in the list.
- Pixel art is only enlarged by whole numbers.

- No shadows, no gradients, no shine. Areas are told apart by grey tones, not by lines or shadows.
- A dialog lies on a dimmed background. That is enough to lift it.
- Soft corners: 18 px pictures, 16 px rows and fields, 13 px buttons, full round tags.
- The user's pictures are the most colourful thing on the screen.

## Colours

The values are only in `design/colors.css`. Nothing else contains a colour value: no hex codes, no Tailwind colours such as `violet-600`, no shadcn/ui defaults. shadcn/ui's own variables point to these names.

Almost everything is black, white and grey. The colours are the **two inks of the printed pigeon** and **teal**, and there is no fourth one. Each has **one meaning**:

| Colour | Name | Means | Used for | Never for |
|---|---|---|---|---|
| Violet, ink 1 | `--recommend` | "The session recommends this" | The ring around the recommended option, the word "Recommended", "I'd take B.", the button for it | Links, focus, updates, selection, decoration |
| Orange, ink 2 | `--blocked` | "A session can't go on without you" | The "Blocked" tag, with dark text on it | Errors, warnings, deleting, text on white |
| Teal | `--answered` | "This is what you answered" | The check at "Sent", the ring and "You chose this" in "Done" | Recommendations, "checks passed", success in general |

The orange tag is one step lighter than the pigeon's collar: no text colour passes both WCAG and APCA on the exact ink.

| Grey | Used for |
|---|---|
| `--ink` | Text, the main button when nothing is recommended ("Reopen session") |
| `--ink-soft` | Sender, time, hints |
| `--surface` | The open mail |
| `--surface-side` | The list, behind pictures, the note field, notices ("Changed just now") |
| `--surface-press` | The selected row, plain buttons, the count, the "Updated" tag |
| `--dim` | Behind a dialog |

Rules:

- At most one violet button per mail. If nothing is recommended, there is none.
- If the recommendation is "no" or "keep today's", that button is violet. The colour follows the recommendation, not the "yes".
- In the full-size view the answer button is violet only while the recommended picture is shown.
- A colour never stands alone. There is always a word with it.
- Every text has a contrast of at least 4.5 to 1 (WCAG 2.2), in light and dark. For APCA the target is 75 for main text and 60 for the rest (`sketches/palette/make.mjs` checks the new palettes). Checked for all pairs on 2026-12-26. Check again after changing a value.
- A new meaning gets a grey first. A new colour only with the user's okay.
- Keyboard focus is a 2 px line in `--ink`.

The red number on the Dock icon comes from macOS.

## Keyboard

The whole inbox works without the mouse. Buttons show their key in small, quiet letters. They are 85 % opaque at least, so they stay readable on violet.

| Key | Does |
|---|---|
| ↑ ↓ | Previous, next mail |
| Return | Takes the recommendation |
| A, B, C | Takes that option |
| T | Keeps today's version |
| Space | Full size, and back |
| ← → | Other option, in full size |
| N | Into the note field. There, Return sends only the text, Esc leaves it |
| Z | Undo |
| Cmd + B | Closes and opens the list |
| Esc | Closes full size or a question |

- Merging, publishing, deleting and spending money: Return only opens the second question. That one needs **Cmd + Return**, so pressing Return twice never merges anything.
- After an answer the next mail is there at once. Nothing waits for an animation.
- Letters do nothing else while the note field is active.

## Accessibility

**The whole app meets WCAG 2.2, level AA.** This is a requirement, not a wish. Every screen is checked before it counts as finished, with an automatic check, by keyboard only and with VoiceOver.

- Everything works by keyboard, in a sensible order, and focus is always visible and never covered (2.1.1, 2.4.3, 2.4.7, 2.4.11).
- Single-letter keys (A, B, T, N, Z ...) can be turned off in the Mac menu ("View, Letter Keys"), and never act while typing (2.1.4).
- Everything a swipe or drag does also works with a click: the list has a button, zoomed pictures can be moved with the arrow keys and buttons (2.5.1, 2.5.7).
- Click targets are at least 24 by 24 px, our buttons 32 px high (2.5.8).
- Text 4.5 to 1, large text, icons, rings and focus 3 to 1 (1.4.3, 1.4.11). Colour never stands alone (1.4.1).
- Text can grow to 200 % and the window can be narrow without losing anything (1.4.4, 1.4.10).
- Pictures have a description, written by the session. A mail with a picture but no description is sent back (1.1.1).
- Videos can be paused (2.2.2). With "Reduce motion" on, they don't start by themselves and nothing slides.
- "Undo" goes away after about 10 seconds, but the answer can still be changed from "Done" (2.2.1).
- New mails, "Sent" and errors are announced to screen readers without moving the focus (4.1.3).

## Text

Two typefaces, bundled with the app, not loaded from the internet:

- **Outfit** for headlines (the question 28 bold, dialog titles 18 bold) and for the app name "Pigeon" (17 bold). Nothing smaller.
- **Figtree** for everything else: text 14, small text 12.5, buttons, the list.

Bold only for the question, names and the recommendation.

## The pigeon and the brand pictures

An odd pigeon with a long neck, a tiny head and two huge eyes of different size that look past each other. Printed in two inks, slightly off register, on off-white paper.

**It always looks exactly the same.** There is one drawing, `brand/master-gemini.jpeg`. Every picture is made from it by `brand/build.mjs`:

| File | For |
|---|---|
| `brand/icon.png` | The app icon, on calm pale violet |
| `brand/leaning.png` | The empty inbox, light and dark: the same bird, tilted, leaning in from the left |
| `brand/pigeon.png` | The bird alone, to make new pictures from |

- Never draw or generate the pigeon again, not even "the same one". New picture: cut, turn or scale the master, nothing else. No other faces, no other colours.
- **Every brand picture has the grain:** fine paper-coloured specks in the ink, also in coloured backgrounds. It comes from `build.mjs`, with the same settings everywhere. No dots, no other textures.
- The grain is for brand pictures only. The app itself stays flat and clean.
- The collar stays orange. Teal was tried on it and is hard to see in the small icon (`sketches/pigeon-teal/`).
- The pigeon is in the icon and the empty inbox, nowhere else.

Prompts for the original: `sketches/pigeon-styles/prompts.md`.
