# How Pigeon looks

Binding for everything in the app. What the app does: `SPEC.md`.

## Character

**Modern and friendly.** Flat, soft, simple and minimal, with one odd pigeon.

- Modern: lots of space, large clear type, few elements, no decoration, instant reactions.
- Friendly: round corners and a round typeface, warm plain words ("Nobody is waiting", not "0 items"), the pigeon.
- If the two pull apart, the calmer choice wins. Friendly never means childish or loud.

**What's in the question shines, everything else steps back.** When in doubt, leave it out.

- Pictures are as large as the window allows, with no card or frame around them. Only the recommended one gets a ring.
- Nothing is said twice. "Blocked" and the waiting time are only in the list.
- Pixel art is only enlarged by whole numbers.
- **One grey button opens them** (the user, 2026-12-28): "Open picture", "Open 4 pictures", "Play video", or "Open all 3" for both together. It stands on a line of its own, below the text and right above the pictures, so one sees what it belongs to. At the top right of the window that wasn't clear, and beside the text it looked cramped (the user). It starts with the recommended one, never answers anything, and isn't there without media. Its key is Space, or ⌘ Y while Space would press something else or write. So the hints at the bottom don't mention it.
  - Tried and not taken: a sign on every picture (covers it), all pictures side by side in one large view (full size shows one, as large as possible; the user).
- **A video is used like a picture.** In the question it is a button with a play sign in the middle, and it never plays there: a click, Space or Return opens it in full size. So no key and no click can mean two things.

- No shadows, no gradients, no shine, except the shadow under toasts (the user, 2026-12-26) and under the list of answers in full size, because only they lie on top of something that isn't dimmed. Areas are told apart by grey tones, not by lines or shadows.
- A dialog lies on a dimmed background. That is enough to lift it.
- Round everywhere: buttons, tags and the toast are fully round, fields and rows 20 px, pictures 24 px, dialogs 28 px. The list and the question are two straight blocks, no panel on top of the page (the user, 2026-12-27).
- The user's pictures are the most colourful thing on the screen.

## Colours

The values are only in `design/colors.css`. Nothing else contains a colour value: no hex codes, no Tailwind colours such as `violet-600`, no shadcn/ui defaults. shadcn/ui's own variables point to these names.

Almost everything is black, white and grey. Outside callouts, the colours are the **two inks of the printed pigeon** and **teal**.

**Violet is before, teal is after, black is only for text and icons** (the user, 2027-01-02). Each has **one meaning**:

| Colour | Name | Means | Used for | Never for |
|---|---|---|---|---|
| Violet, ink 1 | `--recommend` | Before: "this is set to go". Recommended, ticked, switched on, new, and the button that goes ahead (the user, 2027-01-02) | The word "Recommended" (in lists in a soft violet pill), the ring around a recommended picture, "I'd take B.", ticks, what is chosen in the settings, the main button, the dot of a new question | What is done, links, other words in a text, the "Updated" tag, the open row in the list, decoration |
| Orange, ink 2 | `--blocked` | "This needs you" | The "Blocked" tag and the circle of a toast that says what didn't work, light orange with dark orange words and signs on it (`--on-blocked`) | Deleting, warnings, text on white |
| Teal | `--answered` | After: "this is done". Answered, sent, delivered, connected, it worked (the user, 2027-01-02). | The circle of a toast, the ring, the check and "You chose this" in answered questions, an answered part | Anything that isn't done yet, such as a tick, a recommendation or a new question, "checks passed" |

**Callouts** (2026-12-30). Use a 20 px rounded field with a 20 px icon next to a bold heading. The message starts below the heading in the usual ink. Only the icon and heading use the matching `--on-*` colour. Each state has its own soft background in light and dark. Keep these colours within callouts.

| Variant | Colour | Example |
|---|---|---|
| `note` | Grey | An earlier note |
| `info` | Dusty blue | Changed just now |
| `warning` | Amber | A draft could be lost |
| `success` | Muted teal | An answer was sent |
| `error` | Dusty rose | An answer couldn't be sent |

The orange tag is a light tint of the pigeon's collar, so that its text can be orange too instead of nearly black (the user, 2026-12-28): 4.7 to 1, in light and dark.

| Grey | Used for |
|---|---|
| `--ink` | Text, icons and signs. Never a button or a state (the user, 2027-01-02). Still black, not decided yet: the timeline of a video, the dots of the earlier answers |
| `--ink-soft` | Sender, time, hints |
| `--surface` | The open question |
| `--surface-side` | The list, behind pictures, the note field, neutral notes |
| `--surface-press` | The selected row, plain buttons, the count, the "Updated" tag |
| `--dim` | Behind a dialog |

Rules:

- At most one violet button per question, dialog or page. If a question offers answers to choose from as buttons and none is recommended, all of them are grey.
- **Violet alone doesn't prove a recommendation** (the user, 2027-01-02). A tick on something nobody recommended is violet too. Only the word "Recommended" or the sentence ("I'd fix A and B.") says what the session recommends, so one of them is always there. None of this was tested with users.
- **With several answers, the recommended rows say "Recommended"**, in the soft violet pill right after their name, or below it where there is no room. It stays whatever is ticked (the user, 2027-01-02). As in every list, it is gone once the question is finished.
- **A tick is violet, whoever set it:** it only says "this goes along". In a finished question what was chosen is teal, and on the first page the locked tick of an assistant that is connected.
- The button that sends several answers or parts is violet whatever is ticked. It never changes its colour (the user, 2027-01-02).
- If the recommendation is "no" or "keep today's", that button is violet. The colour follows the recommendation, not the "yes".
- In the full-size view the answer button is violet only while the recommended picture is shown.
- **Violet words in a text are only the session's own recommendation** (the user, 2027-01-02): the short sentence, "I'd take B.", in bold, once per question or part. Its reason after it is normal text. Besides that only the word "Recommended". Nothing else in a text is violet: no link, no name, no number, nothing that is only important. For that there is bold.
- A colour never stands alone. There is always a word with it. The one exception: in full size the letter of the recommended picture is only violet, on light violet while it is shown (the user, 2026-12-28). The word is in the list of all answers, and screen readers hear it with the letter.
- Every text has a contrast of at least 4.5 to 1 (WCAG 2.2), in light and dark. For APCA the target is 75 for main text and 60 for the rest (`tests/e2e/wcag.spec.ts` checks the contrast on every screen). Checked for all pairs on 2026-12-26. Check again after changing a value.
- A new meaning gets a grey first. A new colour only with the user's okay.
- Keyboard focus is a glow: a flat band, 4 px thick, violet and see-through (`--focus`), right around the element (in the list just inside of the row), no gradient, no blur. Around the recommended picture it goes outside of the ring. Violet is allowed here because the glow is lighter and thicker than the ring (the user, 2026-12-26). It keeps 3 to 1 against every surface. **Only for the keyboard** (the user, 2026-12-27): it goes as soon as the pointer moves or presses, and is back with the next key, at the same place. Only the note field shows it for the pointer too, so one sees where one writes.

The red number on the Dock icon comes from macOS. It says how many questions wait, like the one on the inbox.

### Which button looks how

One sees which button is the main one (the user, 2027-01-02). The look follows from what a button does, never from how many there are.

| Role | Look | Means | How often |
|---|---|---|---|
| Recommendation | Violet, `default` | The session recommends this answer | At most one violet button per place, this one or the main one |
| Main | Violet, `default` | Goes ahead with what this place is there for: "Send", "Restart", "Connect Claude", "Done", "Reopen session", the confirming button in a dialog | The same |
| Other | Grey, `secondary`, on a toast `toast` | Everything else: other answers, the way out, help | As many as needed |
| Quiet | Pale, `muted`, or `ghost` in a bar | Belongs to a line of small text or to a bar in full size | As many as needed |

A place is a question, a dialog, or a page that stands instead of a question. What lies in a dialog doesn't count with what is behind it. "Restart to update" in the list is a place of its own.

- **There is no black button** (the user, 2027-01-02).
- **Answers to choose from are violet or grey.** Violet is only the recommended one. If nothing is recommended, all are grey: a violet one would look like a recommendation nobody made.
- **"Send" is violet where one can only write.** Beside answers, "Send as my own answer" is grey.
- **Help is grey, also alone:** "Try again" at a video and under "Can't read your questions" (the user, 2027-01-02), "Open picture", "Copy answer". It gets one further but finishes nothing. Being alone makes nothing the main one. On the first page "Try again" is the same button as "Connect", so it stays violet.
- **In the settings every row has its own button, so they are grey,** also "Connect Claude". Only "Restart to update" is violet.
- **In a dialog that asks, one button is grey and one is violet,** never both grey. The grey one is the way out and stands on the left, the violet one on the right, always, also if the session didn't recommend that answer. The focus starts on the grey one, so Return and Esc both change nothing.
- **On a page the main one comes first,** the grey one after it.
- **Dangerous is a dialog, not a colour.** What can't be taken back (merging, publishing, deleting, spending) asks once more, says what happens, and needs ⌘ ⇧ Return. Its button names what it does: "Delete them", not "OK".

## Keyboard

**Everything works without the mouse.** The keyboard is the main way to use Pigeon, the mouse is the second.

### Two places

There are two places: the **list** and the **question**. One of them has the focus, and it shows.

**Plain arrows move inside the place one is in. ⌘ + arrows move between places and questions.**

- **⌘ ←** goes to the list (and opens it if it is closed), **⌘ →** to the question. The same direction as on the screen.
- **⌘ ↑ ↓** goes to the previous or next question, from both places. The focus stays in its place.
- In the list, ↑ ↓, Home and End move and open the question at once. The list is one stop for Tab.
- **In the question, the arrows move through the options the way they lie on the screen:** left and right in a row, all four directions in a 2 × 2 grid, left and right through buttons without pictures. From the title, an arrow goes to the recommended option. ↓ from the last row goes on to the note field, ↑ from the first row back to the title. Where there is nothing to move to, the arrows scroll.
- Tab goes through everything in the question in reading order: every picture, every button, details, note field. Nothing can only be reached with the mouse.
- **The option with the focus is the one meant:** Space shows it in full size, ⌘ Return takes it. The ⌘ Return key moves onto its button, so one sees before pressing what will be sent. Without a focused option it is the recommended one. Violet stays on the recommended one.
- **Texts one at a time:** all four arrows go through the names and show each text at once, Space opens it large, as with pictures. The box is as high as the longest text needs, so the button stays where it is. The names are one stop for Tab, then come the text and its button. In a text that goes on, ↑ ↓ scroll it. A click on a name only shows its text. **What one sees is what ⌘ Return takes**, wherever the focus is. The letter of another text shows it first, the next press counts. In a small window the text is further down: then either key brings it into view first.
- In the note field ⌘ + arrows belong to the text as soon as there is some, as everywhere on the Mac. Esc leaves it first.
- Esc always goes one step back: list of answers → full size, confirmation or full size → question, note field → question.
- After an answer the focus is on the next question. After closing something it is back where it was.
- **If writing is all one can do, the field has the focus as soon as the question opens.** Its name for screen readers is the title of the question, its description the context, so the question is still read out. While it is empty, ⌘ + arrows go on through the questions.
- A title gets the focus only so that it is read out. Nothing is shown for it (the user, 2026-12-27).

### Keys

| Key | Does |
|---|---|
| Arrows | Move inside the list or through the options. In full size ← → : the next picture, video or text. ↑ ↓ : scroll a text |
| **⌘ ← →** | List, question |
| **⌘ ↑ ↓** | Previous, next question |
| **⌘ 1 to ⌘ 9** | That question in the list, from anywhere, also while typing |
| **Hold ⌘** | After a third of a second the numbers glide onto the rows. Nothing else comes up, however long it is held: only keys that belong to something on the page show themselves, all of them are behind `?` and in the settings (the user, 2026-12-28). Gone when released. Not mentioned in the hints below a question (the user, 2026-12-27) |
| **⌘ Return** | Takes the focused option, otherwise the recommendation. In the note field too, with what is written there |
| **Return** in the note field | Sends what is written, on its own, see below. ⇧ Return or ⌥ Return makes a new line |
| A, B, C ... | Takes that option |
| T, Y, X, C, S, D | Today's version, yes, no, my comments or a change, show me, done |
| Space | Full size, and back. On a focused button it presses that |
| **⌘ Y** | The same, but it works wherever the focus is, also while typing. The Mac's other key for Quick Look |
| P | In full size: pauses a video, and plays it |
| N | Into the note field |
| **⌘ Z** | Takes back the last answer, or the last step in a question with several parts. In the note field it belongs to the text as soon as something was typed |
| ⌘ B | Closes and opens the list |
| ⌘ , | Settings |
| ⌘ + and ⌘ − | Larger, smaller: everything on the page. ⌘ = is the same as ⌘ +. Keys of the menu "View", which also has "Actual Size". That one has no key, ⌘0 is taken (the user, 2026-12-31) |
| ⌘0, Esc | The next of the three lists; from the list back to the inbox |
| ? | All keys on one sheet, until it is closed. Also a row in the settings, for those without letters |
| Esc | One step back |

- **Outside the note field, Return alone never answers anything**, unless the user chose that in the settings. It is too easy to press by accident (the user, 2026-12-26).
- **In the note field Return sends, like in a chat** (the user's wish, 2026-12-28). There one has written something first, so it isn't an accident. It has no setting, and the one for taking the recommendation changes nothing here. What keeps it safe:
  - **The button says what goes out:** "Send" if the field is the only answer, "Send as my own answer" beside answers, "Send as a change" under a text to check, "Take as my own answer" in a part. So a note meant for B isn't sent without B unseen, and "Esc to the answers" stands in the field while something is written. Where the field would get too narrow, it is only "My own answer".
  - **It never sends ticks or parts.** With several answers, or at the end of the parts, Return goes to the button that sends them, and a second one presses it.
  - Nothing happens with an empty field, only spaces, a Return held down, one that confirms a word of an input method, or one within 0.7 seconds after the question changed by itself. Who expected a new line and writes on answers nothing with it.
- If writing is all one can do, "Send" stands inside of the field, at its bottom right, as in a chat. Below it, it looked like a form (the user, 2026-12-28).
- **⌘ Return in the note field takes the recommended answer, with the note** (the user, 2026-12-29). It is the answer that shows the key: with one text at a time the one that one sees. One that asks first opens that, with the note. With several answers, or at the end of the parts, it presses the button that sends them. In an empty field it does nothing, and without a recommendation it only goes to the first answer. Pressed again within 0.7 seconds it does nothing, so pressing twice by accident sends nothing.
- "Send as my own answer" beside the field is the other way round than the answers: its key works only in the field, so it gets as narrow as its words when one leaves. Its right edge and the field stay.
- Merging, publishing, deleting and spending money: ⌘ Return opens the confirmation. That one needs **⌘ ⇧ Return**, so pressing the same keys twice never merges anything. If one tries, the dialog shakes and a sentence below the button says what to hold. That is enough: the keys on the button never light up or move (the user, 2026-12-27).
- **Full size never answers what one can't see there.** Its button and ⌘ Return take the answer of the picture one sees, or the recommended one if it belongs to none. The letter of another answer, and ⌘ Return with several answers, open the list of all answers first. The next press counts. Parts and own words are answered in the question, so there the keys only go back to it. "Change it" goes to the note field.
- Ctrl works wherever ⌘ does.
- Letters do nothing while the note field is active. They can be turned off in the settings. Everything with a letter also works without it: by Tab and Return. **Rows keep their letter then**, because the texts speak of "A and B": at the same place, as a plain grey letter in `--ink-soft`, without the look of a key. With letter keys or without, screen readers hear it once, before the words of the row, or in them if they have it: "Use A" (the user, 2027-01-02).
- All keys of the page live in one table (`src/keys.ts`). What the keys do, what is printed and what screen readers are told come from there. Those of the menu "View" are in `src-tauri/src/zoom.rs`, the sheet only names them.

### The note says where it goes

One field is for both, a note for an answer and an answer of one's own. Which one it will be has to be clear before anything is sent (the user, 2026-12-29).

- **A line above the field says it all the time:** "Goes along with your answer, or send it on its own." Under a text to check "or send it as a change", in a part "or take it on its own", with several answers and at the end of the parts "Goes along with your answers." It is always there, so nothing moves when one starts to write. If writing is all one can do, there is no line.
- **With something written, every button that sends says "+ note":** "Use B + note", "Send 2 of 4 + note", also in rows, in full size and in the confirmation. It depends on what is written, not on the focus, and spaces don't count. A tick says nothing, it doesn't send anything.
- **Nothing makes room for it but the buttons of its own line.** Where that isn't enough, a small note in a dark circle stands on the corner of the button instead. All buttons of a line do the same. Sometimes there is only room while one types, because the letters are gone then: when the field is left, the words become the sign. Beside the words below a picture it has its room from the start. In full size the words are only there if every button stays in its line with them, so the picture never moves.
- Screen readers hear "Use B, with your note", and the line belongs to the description of the field.

### Buttons

**The words and the key of a button are one group, and it is always in its middle** (the user, 2026-12-29), at most 1 px off. Before, there was less room beside the key than beside the words, and that looked crooked.

- **20 px left and right,** in small windows too, so the buttons look relaxed and calm (the user, 2026-12-29). In full size it is 12 px, because there the picture needs the room (the user, 2026-12-29). The small ones, like "Open picture", the one for a new version and those in the bars of full size, and those with only an icon stay small, also with the same room on both sides.
- **Words that wrap:** every line is in the middle, and the key flows with them like a last word, so it stands in the last line (the user, 2026-12-29). Left and right are the same then, but can be more than 20 px. CSS alone does all of this, no script measures a button for it.
- **A key that isn't shown leaves no hole.** The button glides narrower instead, with CSS alone: `.key-room` in `src/app.css`. Only words that wrap keep its room while one types, or they would break at another place.
- When ⌘ ↵ moves to another answer, the buttons between the two shift by about 15 px. That is better than a button that keeps room for a key it doesn't have (the user, 2026-12-29).
- Only `src/components/ui/button.tsx` knows these sizes. It is given the words, the keys and an icon, no other place sets room inside of a button.

### How a key looks

Every key on the screen is a `<kbd>` that looks like a key: almost square, 5 px corners, no line, only a soft fill of its own colour (12 %), no shadow, also on round buttons (the user, 2026-12-27). It is exactly as high as a line of the small text, like the times in the list it stands in for. Letters in Geist Mono 11 medium, ⌘ ⇧ ⌥ ↵ and arrows are icons, 11 px like the letters and with lines of the same thickness (1.1 px, stroke 2.42) and in the same colour (the user, 2026-12-27). Keys that are pressed together share one cap: ⌘↵ is one key on the screen, not two (the user, 2026-12-26). Its colour is `--ink-key`, as quiet as the contrast allows. On violet it takes the colour of the words. Everything that has a key shows it.

**While one types, an answer is only as wide as its words** (the user, 2026-12-28), because its key does nothing then. When the note field is left, it grows and the key is back. Once something is written, the answer that ⌘ Return takes shows that key in the field too, because there it works.

- Nothing else moves for it: every answer keeps the place it needs with its key, and is only drawn smaller in it, or larger with "+ note" (`src/key-room.ts`). The answers of one line close up, but none goes to another line, and the note field and the pictures stay where they are.
- Below pictures the edge they share stays: the left one, or the right one if the answers stand beside the words.
- Rows over the whole width stay as wide as they are.
- As long as the pointer is down nothing grows, shrinks or moves, and the ⌘ Return key only goes to the pressed answer afterwards. So a click always takes the answer it began on. A drag, or the next key, ends the press too: the answer that shows ⌘ Return is always the one that is sent.

## Icons

[Hugeicons](https://hugeicons.com), the free set, stroke rounded (the user, 2026-12-27). All of them are in `src/components/Icons.tsx`, nothing is drawn by hand.

The open question shows an 18 px icon before the session name, using the same symbol as the connection screen. Hovering over it or using a screen reader gives the agent’s name. Without a known source, the sender stands alone.

A question without a picture has an icon in the list instead, so it says before it is opened whether it needs one key or a minute of reading. Pigeon reads the kind from the question itself (`src/kinds.ts`), sessions don't send it. The first that fits counts:

| Icon | Question |
|---|---|
| Pull request | About a pull request |
| Warning | An option that can't be undone |
| Page | A text to check |
| Hand | Only the user can do it |
| Pile of cards | A few that belong together |
| Bubble with a question mark | Answered in own words |
| Checklist | Several answers |
| Thumbs up and down | Yes or no |
| One way that splits | Everything else: A, B or C |

The split is turned to the side, from left to right. Upright it looked too much like a pull request (the user, 2026-12-27).

The icons are decoration for screen readers: the title says it in words.

**What is new has a dot** (the user, 2026-12-27), 8 px in violet (the user, 2027-01-02; teal before), on the top left corner of its picture or icon, with a 2 px gap around it like the numbers on the three lists. In a small window, where the picture is left out, or with the pictures turned off in the settings, it is the first thing in the line above the title, before the sender (the user, 2026-12-28). It goes without moving. Beside a picture it never changes the height of a row, before the sender only if a long name just about fits. Screen readers hear "New:" before the title. When a question counts as looked at: `SPEC.md`, "The inbox".

The three lists have icons too: tray (inbox), check in a circle (answered), hourglass (unclaimed: answered, but no session has picked it up).
- **The tray fills** (the user, 2026-12-27): with a question in it, two sheets of paper stick out, the back one tilted to the left, away from the number. Hugeicons has nothing like it, so the sheets are ours, on its tray. They drop in with the first question and leave after the last one, never in between. The back of the tray only goes down a bit, it never disappears (the user).
- **The hourglass has sand in it** as long as an answer is unclaimed. It turns over once for every answer that is added, when you come back to Pigeon (at most every 3 minutes), and when you point at it. When the last one is picked up, the rest of the sand flows down, and then the lower half empties. It doesn't run all the time: something that never stops moving pulls the eye away from the question, and WCAG 2.2.2 would ask for a way to stop it.
- **They never move.** An icon that grows pushes the next one away from where the pointer is going, the known weak spot of the Mac's Dock (McGuffin and Balakrishnan, "Fitts' law and expanding targets"). Opening names were tried and removed (the user, 2026-12-27).
- **The name only on hover or with the focus** (the user, 2026-12-27), left of the icons and always at the same place.
- **Numbers on the corner of the icon**, with a 2 px gap around them, like badges on the Mac. The same colours on the inbox and on the hourglass, those of the main window: white with dark digits, in dark mode the other way round (the user, 2026-12-28). That something is unclaimed shows in the hourglass itself, its sand and its turning. None on "answered".
- Each button is 40 by 36 px, but the whole corner can be pressed, down to the edge of the window. A short line in `--ink-soft` below the icon says which one is shown, without a shape behind it, and glides to the next (the user, 2027-01-02). It stays clear of the focus ring.
- **An empty list** shows its own icon, 32 px and grey, in the middle, with a bold line and a small one: "No open questions", "Nothing answered yet", "All picked up". No pigeon there: these lists are often empty beside an open question, and the joke would wear off (the user, 2026-12-27). The inbox has it too, in other words than the main window: blank it looked broken (the user, 2026-12-27).

## Where one can scroll

Whatever goes on above or below fades into the background over the last 56 px and dissolves in the outer half (the user, 2026-12-27). **It fades first and blurs last**: a blur on dark letters looks dirty, on pale ones it looks soft. The blur grows in four steps (0.5, 1, 2, 4 px), because a single one that fades in puts sharp and blurred letters on top of each other. The fade is slow at both ends, and the outermost 6 px hide everything, so no letter is ever seen cut off. It is only there while there really is more, and comes with the first 16 px of scrolling. The same everywhere: the list, the question, dialogs, and the window itself in one column. `src/components/Edge.tsx`, first and last child of what scrolls, which also gets `.scrolls`, so what has the focus never stays under it. A dialog that is too high scrolls inside of its round corners. The blur also stays with "Reduce transparency" (the user has that on); nothing has to be read through it.

## Settings

A dialog in the main window, opened with ⌘ , or from the Mac menu "Pigeon, Settings…".

- One page without a side menu, 600 px wide, eight groups: Look, Answering, Cleaning up, Pigeon, Claude sessions, Codex sessions, Antigravity sessions, Feedback. Each heading has a Hugeicons symbol and 24 px separate the groups. A side menu comes only when one page no longer fits.
- One row per setting: name and one short line on the left, the control on the right.
- All choices are visible at once, as a segmented control (a radio group: arrows move, Tab goes to the next row). On and off is a switch: on is filled violet, off only an outline, so it never looks switched on in dark. No dropdowns.
- **A click anywhere on a row does what its control does** (the user, 2026-12-27): it turns the switch, takes the next of several choices, or presses the button. So all rows answer the pointer the same way: the whole row, with the grey on it getting stronger too. A click on the control itself is only that: "Dark" takes Dark. A row has one control, or else it wouldn't be clear what a click does. A row without one ("Command pigeon", when all is well) doesn't answer.
- For the keyboard and screen readers nothing changes, the control is the only stop. A button that belongs to a row stands below, outside of what can be clicked.
- Tried and removed: only rows with a switch answered (looked like the others were broken), and only the switch answered (looked odd).
- "Feedback" (a bug, an idea) is a group of its own (the user, 2026-12-28). It stands last: everything above it changes or shows how Pigeon works, these two only open a page in the browser.
- If the Mac itself has turned something off, the row says so and has a button to the right page there.
- "Claude sessions" says how things are. Its first row sets everything up, or takes it back. "Disconnect" is the one button that only a click on itself presses, not one on its row, and Return twice never connects and disconnects. If a button goes away because it worked, the focus stays on its row.
- **Before any assistant is connected, the empty inbox is where one starts** (the user, 2026-12-28): what happens then, a card for each assistant and one violet button (black until 2027-01-02). The cards say much the same for all three and name no files, those stand under "What changes on my Mac?" and in the settings (the user, 2026-12-31). What opens there is for reading, so it isn't in the middle like the rest: a grey area, everything from the left, short lines in the size of normal text, and per assistant its name, its file on a line of its own and what connecting does (the user, 2026-12-31). A card says "Connected" once it is, or the reason why not, right where it belongs. Whoever is connected never sees it. No tour, no extra window.
- Choose one or more of Claude, Codex and Antigravity with the same tick boxes as a multiple answer. The button grows to name the selection. The three logos are equally wide, Antigravity's is Google's own in one colour. Codex automatic questions are a separate choice. Turning them on adds the startup hook, then Codex asks the user to review it. A changed explanation glides in and the group grows with it.
- **The title and Close stay while the rest scrolls**, in every dialog (the user, 2026-12-27). What goes on above fades out below them. They stay inside what scrolls, so the arrow keys scroll while Close has the focus. Only in a window lower than 20 rem they scroll along, otherwise little would be left to read. Close is only an ×, without a word or its key, also in the full-size view: everybody knows it (the user, 2026-12-27). Esc closes too, and screen readers hear "Close".
- What is chosen or switched on is violet with `--on-recommend` text. It is calmer than black (the user, 2026-12-26), and the same violet as a tick.
- Each group lies on a quiet grey area with a fine line between its rows, so the eye finds the way from the name to its control. In dark, dialogs are `--surface-side` and the areas `--surface`.
- It opens with the focus on the first setting.
- With Return chosen, Return in the list still goes to the question and on other buttons still presses them. The printed key is hidden while it would do something else.
- Everything applies right away. No "Save" button. Esc closes, the focus goes back to where it was.
- "Pictures and icons in the list" takes away what stands left of the titles, and the words get the room (the user, 2026-12-28). One switch for both: only one of them gone would leave the titles ragged. The dot for what is new then stands before the sender, as in a small window. On by default.
- "Order of the inbox" stands right below it, because both are about the list. "Blocked first" is the default, "Oldest first" is for whoever reads the inbox strictly by time (the user, 2026-12-28). Choosing sorts the list at once and leaves the open question open.
- "Highlight the recommendation" tints the whole recommended row and fills its pill, where one answer is chosen from a list. With several answers it changes nothing. Off by default: a row with a ring looked as if it had the focus, and a tinted one looks a bit as if it were chosen already (the user, 2026-12-27).
- "Texts to choose from" is "Side by side" by default, like pictures, or "One at a time" (the user, 2026-12-28: both, and a setting to switch). It stands last in Look.
- **What one clicks stays where it is** (the user, 2026-12-31). Words that change in a row take more lines, and the button or switch beside them stays level with the first two. Two buttons stand below the words, beside them there is too little room.
- A new setting needs a real reason. Most wishes are better solved by a good default.

## When something arrives

It appears in the list. With the list closed, the button for it carries the same count. When Pigeon itself changes what is open (a question was withdrawn, updated or came back), answers don't count for 0.7 seconds, and the rest of a sentence never becomes keys. While ⌘ is held the numbers stay with their questions.

## Answering in full size

**One picture at a time, as large as the window allows** (the user, 2026-12-28). Nothing below it may make it smaller: the title is only there where room is left, and is cut off after two small lines. Going through the pictures moves nothing: the button is as wide as the widest of them. In a narrow window the buttons still need a second line sometimes. In a very low one the list may cover the x, Esc closes it.

- **The four buttons that move a zoomed picture or video always lie on its lower left corner, just above the bar, never in it** (the user, 2027-01-02). So zooming never changes the bar: "+" and "-" stay where they are, and the picture keeps its height. Where the open list would cover them they are gone until it closes. The same while a video can't be played, for its "Try again". In the lowest window they begin at its top and reach a few px over the edge of the bar, over no button. If less than 24 px of the picture are left they aren't there, as there is nothing to see that could be moved.
- One button for the picture one sees. "All answers" opens the others as a list, with the recommendation and its reason. It lies over the picture only while it is open (the user chose this out of three, 2026-12-28).
- If no picture belongs to an answer, like with a yes or no, up to three answers stand there directly.
- The list stays while one goes through the pictures. Esc or a click on the picture close it, moving the picture doesn't. So does Space, unless an answer has the focus: then it presses that one, as everywhere. An answer one would have to scroll to is shown first, the next press counts. With several answers, every tick has been in view before ⌘ Return sends them. ↑ ↓ go through it, and as in the question the one with the focus is the one meant.
- Tried and removed: a violet button for the recommended one beside the button of the picture (two buttons, and it wasn't clear which one ⌘ Return takes), and all answers in a row (made the picture smaller).

## Texts in full size

"Read all of B", or Space, opens a text to choose from like a picture: ← → go through the texts, the same bar with the same button and list. What is different:

- The text is 18 px and up to about 70 characters wide, with its name and what the session says about it above. It starts at its top each time.
- There is no zoom. ↑ ↓ scroll, a click on the text closes the list.
- It only fades in: a text that grows out of its tile would break its lines anew on the way.
- With one text at a time, the one read last in full size is the one that stands in the question afterwards.

## Earlier answers

**Looking back is rare, so it only takes a small button, and it never gets in the way of the question** (the user, 2026-12-28, chosen from three ideas after five rounds). "4 earlier answers" stands beside the number, with a clock that runs backwards and always with its words: nobody recognises that sign alone. Grey like the line it stands in, dark only with the pointer on it or while the page is open. **Then the same button, in the same place, says "Close history" with a cross and Esc** (the user, 2026-12-29: a button of its own below it looked misplaced). A second click right after the first doesn't close it again. In one column its line stays at the top while one scrolls. It stands above the title, where one starts, so Shift + Tab leads to it. A screen reader says it right after the title.

**The page shows the way from now back to the first question** (the user, 2026-12-29). It takes the place of the question, the line with the sender stays.

- "Now" is on top, then the latest round, the oldest at the end. Each has its day, small what was asked, and in semibold what the user said. The chosen picture stands small on the right.
- At first the latest round is open, and it is in view. An open one shows the question as it was, with that time's own pictures. The chosen one is large with a teal ring and "You chose this", the others are small. If nothing was chosen, all have the same size, and it says "You chose none of these and wrote instead". "Today" of back then is called "As it was". Of texts to choose from the chosen one can be read right away, the others unfold.
- A choice is said so that it still means something: "A: A plain hat", not "Use A". A long answer is cut after two lines, open it is there as a whole.
- A clicked line stays under the pointer: opening a round closes no other.
- **While one looks back nothing can be answered,** by no key, and there is no button for it. Nothing there is violet. A note that was begun is still there afterwards, and if the session changes the question, it comes back by itself.
- The button, Esc and "Now" lead back. Who came with the keyboard has the focus on the button again. After a click or Return on one of them nothing is answered or opened for 0.7 seconds: the second of two clicks would land on an answer. After Esc the next key counts at once.
- Pictures can't be opened in full size from there yet. Videos play in their place, with the controls of the system.

## Videos in full size

It opens, closes, zooms and moves like a picture, and ← → go through pictures and videos together, in their order in the question.

- **It plays by itself, in a loop and without sound.** It stops when one goes on or closes. The one in the question then shows the same moment, and it goes on from there the next time.
- Below it: Pause or Play (P), a timeline, and "Sound" if it has any, with a crossed-out loudspeaker while it is off (the user, 2027-01-02). A click on the video pauses and plays it too. While it is paused, the play sign is on it.
- ← → never seek, also not with the focus on the timeline: they always go to the next one. There ↑ ↓, Home and End go through the video.
- Space closes, like for a picture. On a focused button it presses that.
- With "Reduce motion", or if the Mac doesn't let it play, it waits with the play sign.
- If it can't be played it says so, with "Try again", here and in the question.

## A new version

"Restart to update" is a small violet pill at the top right of the list, in the row that is empty otherwise. In a small window only "Update". It glides in and stays, without a number: it can wait. The settings say the same in words, with the version and the same violet button (the user, 2026-12-29). Until there is a new version, that one is grey and says "Look for updates".

It only asks before the restart if something would be lost, and then says what: words that aren't sent, or the chance to undo. "Not now" has the focus. A look by itself that didn't work is never mentioned, one the user asked for always is.

## Toast

**Its sign lies in a circle of ours** (the user, 2026-12-27), 42 px like the picture it stands in for, filled with the colour of what it says. So the icons themselves have no circle:

| Says | Circle | Sign |
|---|---|---|
| It worked: sent, picked up, copied | Teal | Check |
| Good to know | Grey (`--ink-soft`) | i |
| It didn't work | Light orange (`--blocked`) | !, in dark orange |

What was just sent appears at the bottom right: a teal check or the small version of the chosen picture, *Sent "Use B"*, below it *to Pip's hat*, and an **Undo** button with its key. 56 px high, fully round, as wide as its words. When the 10 seconds are over, Undo goes, because then the answer is on its way. Several answers in a row lie behind each other like in Sonner, with the pointer or the focus on them they fan out, each with its own Undo. ⌘ Z takes back the newest. Other short messages ("Copied") use the same place.

**It says when the answer arrived** (the user, 2026-12-28): as soon as a session has taken it, usually within half a second after Undo is over, the same toast changes to a teal double check and *Delivered*, *to Pip's hat*, for 2.5 seconds. Only what Pigeon knows for sure: the answer was handed over completely. Not that Claude has read it. If it wasn't the session that asked, the second line repeats the answer instead of a name. After Undo expires the toast shows an hourglass and stays until pickup or dismissal. Closing it does not cancel the answer. Unclaimed still collects overdue answers.

**Pickup takes one icon, never another line.** The list and the answer detail use the same fixed space for a grey hourglass with sand and a teal double check (CheckCheckIcon). The hourglass uses the existing turn on hover and respects reduced motion. Hover or a screen reader gives the status in words. The double check means pickup, never read. Single checks still identify choices.

**The toast stays at the bottom right by design.** While people read the next question, the toast may cover part of the note or the right end of an answer. They can close it immediately. Never move the answers or make room for the toast, even in one column. Clicks beside it go through. Only when it would cover keyboard focus does the toast step up (WCAG 2.4.11).

With the pointer or the focus on it, its picture gives way to a × that closes it. Closing only puts it out of the way: the answer still goes out after the same time, and until then ⌘ Z takes it back.

Its shadow is five thin layers, each twice as far away and twice as soft as the one before, with light from straight above and in a dark violet instead of black ([Josh Comeau](https://www.joshwcomeau.com/css/designing-shadows/)). In dark a shadow is hardly seen, so the toast is also lighter than the page and its upper edge catches the light.

## Motion

**Motion shows where something came from and where it went, and everything has weight.** Every movement has a cause: a key pushes, something lands on something. Nothing moves just to look nice, and nobody ever waits for it: keys and clicks work while things move, and everything can be interrupted. One exception: in the first 100 ms after an answer a second one doesn't count, because the next question can't be seen yet.

**The glide is Pigeon's own movement** (the user asked for one, 2026-12-27): what appears comes a short way from the right and fades in, 10 px in 200 ms, what it replaces gives way to the left, out in 110 ms. The right is where toasts go too. Used for everything small: the ⌘ numbers, "Send", the × of a toast, the count. New rows and questions that come by themselves come the same way, a bit further. In CSS `.glides`, in code `src/glide.ts`.

**Nothing jumps to another size.** Whatever changes its size goes there and pushes the rest along: dialogs, the note field, the count (the user, 2026-12-27). `src/components/Grow.tsx` does that: fast at once, then it takes its time to settle.

**One big thing at a time.** After an answer that is the toast. The question and the list only support it.

| What | Moves how | Time |
|---|---|---|
| Going through questions or options with the keys, typing, the next picture in full size | Not at all. It happens too often | 0 |
| A question is answered | Like a big key: the whole question goes down (1.4 %), what was chosen is marked, and it comes up as the next one | 100 from when one sees it, however long the first frame takes, then a spring, about 150 ms |
| The toast | Thrown up from below the edge as the question comes up, 50 px too high, falls into its place. Real gravity (14500 px/s²). The impact squashes it and pushes it open. One small hop. It lands where its symbol stays, so nothing in it moves while it opens | lands after about 320 ms |
| A toast that leaves, by itself or with Undo | As it is, out to the right, also from behind another one | 140 ms |
| "Delivered" | The words change at once, the toast gets as narrow as they are. Its right edge stays | a spring, about 200 ms |
| Undo | The question settles from slightly above | about 150 ms |
| The answered row in the list | Turns teal while the question is pressed in, then fades, the others close the gap. One that a session took back leaves without teal | 100, 90, 180 ms |
| A new question | Glides into its gap from the right, 64 px, the others make room, its grey fades only when it has arrived. If it opens by itself, the question glides in too | 250, 380, 900 ms |
| Anything pressed | Gets smaller, to 97 % (list rows and answers 98.5 %), and darker, as if pushed in. Up again on a spring of its own that goes a bit too far, that is its weight. The ring of the recommended one goes along. Also for a key on the keyboard, if the button stays (the user, 2026-12-27: smaller instead of down) | 40 in, 160 out |
| The note field gets the focus, or loses it | The keys of the answers go at once and the answers shrink to their words. Afterwards they grow and the key fades in with it. Straight there, no bounce, and they can turn around at any moment | 110, 200 ms |
| The key of any other button comes, goes or becomes another one: "Open 3 pictures", "Send" in the large field, "Undo", "All answers" | The button glides to its other width. The old key goes at once, the new one fades in (the user, 2026-12-29). Not when a question opens, and not in what goes down after an answer | 200, 110 ms |
| Something is written, or all of it deleted | "+ note" fades in behind the words, the button gets as wide as it needs and those after it in its line glide along. No bounce | 200 ms |
| Parts of a question | The open one is a grey card: the question in Outfit 18 and right below it its answers, as one piece (the user, 2026-12-27). When its question has the focus, the glow is around the whole card. The others are one line each, above and below, with their answers, all of it in `--ink-soft` (the user, 2026-12-27). All parts share one room, as high as the longest needs, so the whole never changes its size. Each part is a card of its own: the answered one is put away upwards onto the pile and becomes its line, with the tick and the answer, and the next one comes up after it, with a gap between them (the user picked this out of five, 2026-12-27). It is heavy: slow to get going, fast at the end, it stops at once, what lies on it slides on by 2 px and the pile gives way by as much. Nothing lies on top of each other, no bounce | about 270 ms (200 was a bit too fast for the user), then the 2 px settle |
| Details | Unfold and push along what is below, the arrow turns. Pictures keep their size | 200, 130 ms |
| How many are waiting | The new number glides in | 200 ms |
| A tick | Drawn in one stroke, wiped away quicker | 200, 90 ms |
| A toast that goes to the back | Only when the new one has landed. Its right edge never moves to the right, its words go while the new one closes over it | about 250 ms |
| Toasts that fan out | Dealt one after the other from behind the front one, all at least as wide as that one | 45 ms apart |
| Dialogs | Come up 32 px and are seen at once, so one sees the way. They leave without moving: they fade and shrink, and are gone at 95 % (the user, 2026-12-27) | 280, 110 ms |
| The merge dialog | Comes up like every dialog. A wrong try shakes it like the "Invite" field on transitions.dev: 6 px right, left, 4 px right, back. Meanwhile it grows for the sentence, which fades in where it stays. No red (the user, 2026-12-27) | shake 280 ms, room 300 ms |
| List opens and closes | Slides, the question takes the room in the same movement. With a swipe both follow the fingers. Pulled too far it gives less and less | 250 ms, after a swipe 120 to 260 |
| A choice in the settings | One soft violet weight slides there | about 200 ms |
| Full size | The picture or video grows out of its place in the question and goes back into it | 280, 200 ms |
| Numbers when ⌘ is held | Glide, the time beside them gives way | 200, 110 ms |
| Empty inbox | The pigeon pops up from below after the toast has landed. Its head is heavy and swings after it. When somebody comes it ducks. Can be turned off in the settings | about 800, 200 ms |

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
- In the app it grows with ⌘ + (the menu "View"): the whole page, from 80 to 200 %, in the steps of a browser, and Pigeon remembers it (the user, 2026-12-31). The window's three buttons keep their size and place. The button for the list and, without the list, the sender stay beside them at every size. The smallest window (480 by 480) from 175 % on is the limit: a picture in full size is only a strip there, the toast shortens its words, and at 200 % "Change it" at an enlarged video is cut off at the bottom.
- Pictures have a description, written by the session. A question with a picture but no description is sent back (1.1.1).
- Videos only play in full size and can be paused there (2.2.2). With "Reduce motion" on, they don't start by themselves and nothing slides.
- "Undo" goes away after about 10 seconds, but the answer can later be changed from "Answered" (2.2.1).
- New questions, "Sent" and errors are announced to screen readers without moving the focus (4.1.3).

## Text

Three typefaces, bundled with the app, not loaded from the internet:

- **Outfit** for headlines (the question 28 bold, dialog titles 18 bold). Nothing smaller. The app name stands nowhere in the window (the user, 2026-12-27).
- **Figtree** for everything else: text 14, small text 12.5, buttons, the list.
- **Geist Mono** only on keys.

Bold only for the question, names and the recommendation.

## The pigeon and the brand pictures

An odd pigeon with a long neck, a tiny head and two huge eyes of different size that look past each other. Printed in two inks, slightly off register, on off-white paper.

**It always looks exactly the same.** There is one drawing, `brand/master-gemini.jpeg`. Every picture is made from it by `brand/build.mjs`:

| File | For |
|---|---|
| `brand/icon.png` | The app icon, on calm pale violet |
| `brand/peeking.png` | The empty inbox, light and dark: the same bird, a little tilted, cut off below its collar, looking up from below |
| `brand/lids.png` | Its closed eyes, laid over `peeking.png` for a blink |
| `brand/pigeon.png` | The bird alone, to make new pictures from |

- Never draw or generate the pigeon again, not even "the same one". New picture: cut, turn or scale the master, nothing else. No other faces, no other colours. The one exception are its closed eyes (the user, 2026-12-27): Gemini drew them on the master (`brand/blink-gemini.jpeg`), and only the two eyes are taken from there.
- **It blinks in the empty inbox,** every 3 to 8 seconds, never in the same rhythm, now and then twice. The lids come down like lids, a quarter of a second in all. Not with reduced motion, and not when "The pigeon pops up" is off: that is also the way to stop it (WCAG 2.2.2).
- **Every brand picture has the grain:** fine paper-coloured specks in the ink, also in coloured backgrounds. It comes from `build.mjs`, with the same settings everywhere. No dots, no other textures.
- The grain is for brand pictures only. The app itself stays flat and clean.
- The collar stays orange. Teal was tried on it and is hard to see in the small icon.
- The pigeon is in the icon and the empty inbox, nowhere else.

