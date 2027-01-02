# Something that can't be taken back

The button names the action, and that option needs `confirm`, so that Pigeon asks once more: what exactly happens, and whether it can be undone. Never hide such an action in another question.

One change per question. Is there more than one in the pull request that the user could want without the others? Split it first, then ask about each.

The user can't read every change, so give them the evidence: before and after, what you ran, what you did **not** check, what is hardest to undo. Only what you really ran and measured. For a small fix, `facts` like Checks, Size and Visible change are enough. Nothing to see? Leave out `media`. No pull request? Say which repository and commit.

```json
"title": "Merge the faster checkout?",
"context": "The checkout now opens in 1.6 seconds on a cheap phone, the goal was 2. The payment code is unchanged. Not checked: a real iPhone.",
"media": [{ "path": "/tmp/checkout/before-after.mp4", "alt": "Old and new checkout loading side by side, the new one is done first" }],
"facts": [
  ["Opens in", "4.2 s before, 1.6 s now"],
  ["Ran", "All 212 tests, 20 test orders"],
  ["Checked by", "A fresh Claude that tried to break it"],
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
- `pullRequest`: its address, whenever there is one. The user opens it from there. You only know its number? The repository's address is in the README or in `git remote -v`.
- `comments`: the user has written comments on GitHub. Read them there, work on them, then ask again in the same thread.
- Check the yes in the same command as the action, not in a step of its own: `pigeon show P42 --if "Yes, merge it" && …`, with the words of your button. It stops at anything but a plain yes. A yes with a note, like "Wait for CI"? Do what it says, and act only once its condition is met, then without `--if`. An older Pigeon doesn't know `--if`: read `pigeon show P42` first.
- The yes counts for exactly what was there when you asked. After new commits, update the question or ask again.
