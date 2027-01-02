# Something that can't be taken back

The button names the action, and that option needs `confirm`: what exactly happens, and whether it can be undone. Never hide such an action in another question.

One change per question, else split the pull request first.

**Several steps of one plan**, like fix, merge, remove your own copies, get one yes:

- The context names every step and when you come back, the `confirm` what can't be undone. One more option stops earlier, like "Only the fix".
- **Ask again before you go on** if a check fails, a reviewer finds something, the plan changes, or something looks different and the user hasn't seen exactly that.
- **Never in a plan:** publishing a version, putting live what nobody has tried, deleting what isn't yours or exists nowhere else.

The user can't read every change, so show before and after, what you really ran, what you did **not** check, what is hardest to undo. Nothing to see? Leave out `media`. No pull request? Say which repository and commit.

```json
"title": "Merge the faster checkout?",
"context": "The checkout now opens in 1.6 seconds on a cheap phone, the goal was 2. The payment code is unchanged. Not checked: a real iPhone.",
"media": [{ "path": "/tmp/checkout/before-after.mp4", "alt": "Old and new checkout loading side by side, the new one is done first" }],
"facts": [
  ["Ran", "All 212 tests, 20 test orders"],
  ["Not checked", "A real iPhone, slow hotel wifi"],
  ["Hardest to undo", "Saved addresses move to a new format"]
],
"pullRequest": "https://github.com/owner/repo/pull/34",
"options": [
  { "id": "yes", "button": "Yes, merge it", "confirm": { "title": "Merge #34 into main?", "text": "I merge it right away. The code can be taken back, the new address format only by hand." } },
  { "id": "no", "button": "Not yet" },
  { "id": "comments", "button": "See my comments" }
],
"recommend": { "option": "yes", "short": "I\u0027d merge it.", "reason": "It beats the goal, and a second check found nothing that breaks." }
```

- `session`, `project`, `work`, `blocked` and `visual` are needed too.
- `comments`: the user wrote some on GitHub. Work on them, then ask again in the same thread.
- Check the yes in the same command as the action, not in a step of its own: `pigeon show P42 --if "Yes, merge it" && …`, with the words of your button. It stops at anything but a plain yes. A yes with a note, like "Wait for CI"? Do what it says, and act only once its condition is met, then without `--if`. An older Pigeon doesn't know `--if`: read `pigeon show P42` first.
- The yes counts for what was there when you asked, and for the steps it named. After other commits, update the question or ask again.
