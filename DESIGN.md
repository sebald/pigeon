# How Pigeon looks

Binding for everything in the app. What the app does: `SPEC.md`. Drawings: `sketches/screens/`.

## Character

**Modern and friendly.** Flat, soft, simple and minimal, with one odd pigeon.

- Modern: lots of space, large clear type, few elements, no decoration, instant reactions.
- Friendly: round corners and a round typeface, warm plain words ("Nobody is waiting", not "0 items"), the pigeon.
- If the two pull apart, the calmer choice wins. Friendly never means childish or loud.

**What's in the question shines, everything else steps back.** When in doubt, leave it out.

- Pictures are as large as the window allows, with no card or frame around them. Only the recommended one gets a ring.
- Nothing is said twice. "Blocked" and the waiting time are only in the list.
- Pixel art is only enlarged by whole numbers.

- No shadows, no gradients, no shine, except the shadow under toasts, because only they lie on top of something (the user, 2026-12-26). Areas are told apart by grey tones, not by lines or shadows.
- A dialog lies on a dimmed background. That is enough to lift it.
- Round everywhere: buttons, tags and the toast are fully round, fields and rows 20 px, pictures 24 px, dialogs 28 px. The list and the question are two straight blocks, no panel on top of the page (the user, 2026-12-27).
- The user's pictures are the most colourful thing on the screen.

## Colours

The values are only in `design/colors.css`. Nothing else contains a colour value: no hex codes, no Tailwind colours such as `violet-600`, no shadcn/ui defaults. shadcn/ui's own variables point to these names.

Almost everything is black, white and grey. The colours are the **two inks of the printed pigeon** and **teal**, and there is no fourth one. Each has **one meaning**:

| Colour | Name | Means | Used for | Never for |
|---|---|---|---|---|
| Violet, ink 1 | `--recommend` | In questions: "The session recommends this". In the settings: "this is chosen" | The ring around the recommended option, the word "Recommended", "I'd take B.", the button for it | Links, updates, selection, decoration |
| Orange, ink 2 | `--blocked` | "A session can't go on without you" | The "Blocked" tag, with dark text on it | Errors, warnings, deleting, text on white |
| Teal | `--answered` | "This is what you answered" | The check at "Sent", the ring and "You chose this" in "Done" | Recommendations, "checks passed", success in general |

The orange tag is one step lighter than the pigeon's collar: no text colour passes both WCAG and APCA on the exact ink.

| Grey | Used for |
|---|---|
| `--ink` | Text, the main button when nothing is recommended ("Reopen session") |
| `--ink-soft` | Sender, time, hints |
| `--surface` | The open question |
| `--surface-side` | The list, behind pictures, the note field, notices ("Changed just now") |
| `--surface-press` | The selected row, plain buttons, the count, the "Updated" tag |
| `--dim` | Behind a dialog |

Rules:

- At most one violet button per question. If nothing is recommended, there is none.
- If the recommendation is "no" or "keep today's", that button is violet. The colour follows the recommendation, not the "yes".
- In the full-size view the answer button is violet only while the recommended picture is shown.
- A colour never stands alone. There is always a word with it.
- Every text has a contrast of at least 4.5 to 1 (WCAG 2.2), in light and dark. For APCA the target is 75 for main text and 60 for the rest (`sketches/palette/make.mjs` checks the new palettes). Checked for all pairs on 2026-12-26. Check again after changing a value.
- A new meaning gets a grey first. A new colour only with the user's okay.
- Keyboard focus is a glow: a flat band, 4 px thick, violet and see-through (`--focus`), right around the element (in the list just inside of the row), no gradient, no blur. Around the recommended picture it goes outside of the ring. Violet is allowed here because the glow is lighter and thicker than the ring (the user, 2026-12-26). It keeps 3 to 1 against every surface.

The red number on the Dock icon comes from macOS.

## Keyboard

**Everything works without the mouse.** The keyboard is the main way to use Pigeon, the mouse is the second.

### Two places

There are two places: the **list** and the **question**. One of them has the focus, and it shows.

**Plain arrows move inside the place one is in. ⌘ + arrows move between places and questions.**

- **⌘ ←** goes to the list (and opens it if it is closed), **⌘ →** to the question. The same direction as on the screen.
- **⌘ ↑ ↓** goes to the previous or next question, from both places. The focus stays in its place.
- In the list, ↑ ↓, Home and End move and open the question at once. The list is one stop for Tab.
- **In the question, the arrows move through the options the way they lie on the screen:** left and right in a row, all four directions in a 2 × 2 grid, left and right through buttons without pictures. From the title, an arrow goes to the recommended option. ↓ from the last row goes on to the note field, ↑ from the first row back to the title. Where there is nothing to move to, the arrows scroll.
- Tab goes through everything in the question in reading order: every picture, every button, earlier messages, details, note field. Nothing can only be reached with the mouse.
- **The option with the focus is the one meant:** Space shows it in full size, ⌘ Return takes it. The ⌘ Return key moves onto its button, so one sees before pressing what will be sent. Without a focused option it is the recommended one. Violet stays on the recommended one.
- In the note field ⌘ + arrows belong to the text, as everywhere on the Mac. Esc leaves it first.
- Esc always goes one step back: confirmation or full size → question, note field → question.
- After an answer the focus is on the next question. After closing something it is back where it was.

### Keys

| Key | Does |
|---|---|
| Arrows | Move inside the list or through the options. In full size ← → : other option |
| **⌘ ← →** | List, question |
| **⌘ ↑ ↓** | Previous, next question |
| **⌘ 1 to ⌘ 9** | That question in the list, from anywhere, also while typing |
| **Hold ⌘** | After a third of a second the numbers appear on the rows, and the ⌘ keys on their buttons. Gone when released |
| **⌘ Return** | Takes the focused option, otherwise the recommendation. In the note field: sends what is written |
| A, B, C ... | Takes that option |
| T, Y, X, C, S, D | Today's version, yes, no, my comments or a change, show me, done |
| Space | Full size, and back |
| N | Into the note field. Return there makes a new line |
| **⌘ Z** | Takes back the last answer, or the last step in a question with several parts. In the note field it belongs to the text as soon as something was typed |
| ⌘ B | Closes and opens the list |
| ⌘ , | Settings |
| ? or ⌘ / | All keys on one sheet |
| Esc | One step back |

- **Return alone never answers anything**, unless the user chose that in the settings. It is too easy to press by accident (the user, 2026-12-26).
- Merging, publishing, deleting and spending money: ⌘ Return opens the confirmation. That one needs **⌘ ⇧ Return**, so pressing the same keys twice never merges anything. If one tries, the dialog shakes, the missing key lights up on the button, and a sentence says what to hold. Key and sentence stay. No ring around the button: that would look like the focus.
- Ctrl works wherever ⌘ does.
- Letters do nothing while the note field is active. They can be turned off in the settings. Everything with a letter also works without it: by Tab and Return.
- All keys live in one table (`src/keys.ts`). What the keys do, what is printed and what screen readers are told come from there.

### How a key looks

Every key on the screen is a `<kbd>` that looks like a key: simple 1 px border, 6 px corners, no shadow, Figtree 11.5 semibold, keys that are pressed together share one cap: ⌘↵ is one key on the screen, not two (the user, 2026-12-26). On a coloured button it takes the button's text colour. Everything that has a key shows it.

## Settings

A dialog in the main window, opened with ⌘ , or from the Mac menu "Pigeon, Settings…". Drawing: `sketches/screens/15-settings.png`.

- One page without a side menu, 600 px wide, three small groups: Look, Answering, Cleaning up. A side menu comes only when one page no longer fits.
- One row per setting: name and one short line on the left, the control on the right.
- All choices are visible at once, as a segmented control (a radio group: arrows move, Tab goes to the next row). On and off is a switch: on is filled violet, off only an outline, so it never looks switched on in dark. No dropdowns.
- What is chosen or switched on is violet with `--on-recommend` text. It is calmer than black, and there is no recommendation in this dialog it could be mistaken for (the user, 2026-12-26).
- Each group lies on a quiet grey area with a fine line between its rows, so the eye finds the way from the name to its control. In dark, dialogs are `--surface-side` and the areas `--surface`.
- It opens with the focus on the first setting.
- With Return chosen, Return in the list still goes to the question and on other buttons still presses them. The printed key is hidden while it would do something else.
- Everything applies right away. No "Save" button. Esc closes, the focus goes back to where it was.
- A new setting needs a real reason. Most wishes are better solved by a good default.

## When something arrives

It appears in the list. With the list closed, the button for it carries the same count. When Pigeon itself changes what is open (a question was withdrawn, updated or came back), answers don't count for 0.7 seconds, and the rest of a sentence never becomes keys. While ⌘ is held the numbers stay with their questions.

## Toast

What was just sent appears at the bottom right: a teal check or the small version of the chosen picture, *Sent "Use B"*, below it *to Pip's hat*, and an **Undo** button with its key. 56 px high, fully round, as wide as its words. It goes away when the 10 seconds are over, because then the answer is on its way. Several answers in a row lie behind each other like in Sonner, with the pointer or the focus on them they fan out, each with its own Undo. ⌘ Z takes back the newest. Other short messages ("Copied") use the same place.

**It is always at exactly the same place and never covers anything.** The last row of a question is there for it: answers or key hints on the left, the toast on the right, below the answers where there isn't enough width for both.

Its shadow is five thin layers, each twice as far away and twice as soft as the one before, with light from straight above and in a dark violet instead of black ([Josh Comeau](https://www.joshwcomeau.com/css/designing-shadows/)). In dark a shadow is hardly seen, so the toast is also lighter than the page and its upper edge catches the light.

## Motion

**Motion shows where something came from and where it went, and everything has weight.** Every movement has a cause: a key pushes, something lands on something. Nothing moves just to look nice, and nobody ever waits for it: keys and clicks work while things move, and everything can be interrupted. One exception: in the first 100 ms after an answer a second one doesn't count, because the next question can't be seen yet.

**One big thing at a time.** After an answer that is the toast. The question and the list only support it.

| What | Moves how | Time |
|---|---|---|
| Going through questions or options with the keys, typing, the next picture in full size | Not at all. It happens too often | 0 |
| A question is answered | Like a big key: the whole question goes down (1.4 %), what was chosen is marked, and it comes up as the next one | 100, then a spring, about 150 ms |
| The toast | Thrown up from below the edge as the question comes up, 50 px too high, falls into its place. Real gravity (8600 px/s²). The impact squashes it and pushes it open. One small hop. It lands where its symbol stays, so nothing in it moves while it opens | lands after about 350 ms |
| A toast that leaves, by itself or with Undo | As it is, out to the right, also from behind another one | 140 ms |
| Undo | The question settles from slightly above | about 150 ms |
| The answered row in the list | Fades, the others close the gap | 90, 180 ms |
| A new question | Drops into its gap and lands, the others make room. The open question doesn't move | 250, 320 ms |
| Anything pressed | Goes down 2 px and the key printed on it 1 px more, answers and rows 1 px. Also for a key on the keyboard, if the button stays | 40 down, 160 up |
| An answered part | Folds into a line, the others make room, its check is stamped on when it lands. After the last one "Send all" comes up | 240, 160 ms |
| The merge dialog | Comes up 12 px. Its keys go down one by one while they are held. A wrong try pushes it, a second one harder | 200, 130 ms |
| List opens and closes | Slides, the question takes the room in the same movement. With a swipe both follow the fingers. Pulled too far it gives less and less | 250 ms, after a swipe 120 to 260 |
| A choice in the settings | One soft violet weight slides there | about 200 ms |
| Full size | The picture grows out of its place in the question and goes back into it | 280, 200 ms |
| Numbers when ⌘ is held | Fade | 100 ms |
| Empty inbox | The pigeon swings out from behind the list after the toast has landed. Its head is heavy, so it goes a bit too far. When somebody comes it ducks | about 800, 200 ms |

- Out is quicker than in, and moves at once (Emil Kowalski).
- What gives way does it by a few px, however long the way was (`softFor` in `src/spring.ts`). A bounce that grows with the way looks wrong. Rows in a list never bounce, they move like one piece.
- Springs and gravity are in `src/spring.ts` and `src/toast-stack.ts`, all other times and curves are variables in `src/app.css`.
- Only `transform`, `opacity` and sizes of small things.
- Pictures keep their shape, only the shell around them is squashed.
- With "Reduce motion": short fades instead, nothing travels. What was chosen is marked for 430 ms, so it is still seen.
- Every movement is watched frame by frame before it counts as finished.

Built with the help of [transitions.dev](https://transitions.dev/skill.html), [jakubkrehel/skills](https://github.com/jakubkrehel/skills) and [emilkowalski/skills](https://github.com/emilkowalski/skills).

## Accessibility

**The whole app meets WCAG 2.2, level AA.** This is a requirement, not a wish. Every screen is checked before it counts as finished, with an automatic check, by keyboard only and with VoiceOver.

- Everything works by keyboard, in a sensible order, and focus is always visible and never covered (2.1.1, 2.4.3, 2.4.7, 2.4.11).
- Single-letter keys (A, B, T, N, Z ...) can be turned off in the settings, and never act while typing (2.1.4).
- Everything a swipe or drag does also works with a click: the list has a button, zoomed pictures can be moved with the arrow keys and buttons (2.5.1, 2.5.7).
- Click targets are at least 24 by 24 px, our buttons 32 px high (2.5.8).
- Text 4.5 to 1, large text, icons, rings and focus 3 to 1 (1.4.3, 1.4.11). Colour never stands alone (1.4.1).
- Text can grow to 200 % and the window can be narrow without losing anything (1.4.4, 1.4.10).
- Pictures have a description, written by the session. A question with a picture but no description is sent back (1.1.1).
- Videos can be paused (2.2.2). With "Reduce motion" on, they don't start by themselves and nothing slides.
- "Undo" goes away after about 10 seconds, but the answer can still be changed from "Done" (2.2.1).
- New questions, "Sent" and errors are announced to screen readers without moving the focus (4.1.3).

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
