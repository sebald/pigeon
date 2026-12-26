# /crew: spec

Agreed question by question with the user on 2026-12-26. Not written as a skill yet.

1. **Start:** the session where `/crew` is typed becomes the lead. It suggests a small team (names, areas, what each leaves alone) and opens tabs only after the user's yes. `/crew` again adds or removes helpers.
2. **Own tab or subagent:** a tab only for an area that keeps coming back and that the user may want to talk to. One-off jobs are subagents. No fixed limit; the crew can ask the user for another role.
3. **Roles:** Lead, Builder (one per area, can exist several times), Designer, Researcher (never builds), Checker (never fixes). Each comes with a small setup. The Builder gets the parts of pstack on shape first, clean architecture and proof, plus test first for features too. A project can add roles in a small file (Snowfall: Content).
4. **No overlap:** every area belongs to exactly one session, down to the folders. Whoever needs a change elsewhere asks the owner.
5. **The heart of it, in the user's words:** "the most important part is that they have independant work and check each other others work (or check their work themselves using subagents)".
6. **Who checks what:** small and invisible work: a fresh subagent of the same session. Visible, risky, or in someone else's area: another session, which only reports; the owner fixes. Big decisions: two sessions answer without seeing each other's answer, the user gets both plus one recommendation. The lead only merges checked work and says who checked it.
7. **When a session gets full:** the stopping point matters more than how full it is. After a finished piece of work, with nothing half done, it offers a restart from about 40 % on. At two thirds it looks for the next stopping point actively. It writes a handover. The lead reads it and restarts the session, the user gets a short note. For the lead's own restart the user is always asked first.
8. **Without asking:** free on their own branches and on one shared working branch. Always the user's yes for `main`, publishing, deleting, spending money, screenshot runs (VRT), and anything visible the user hasn't seen yet. A project can change this. Each yes covers exactly one thing and only counts from the user, in the chat or through Pigeon.
9. **Where it keeps what it knows:** one folder per crew in Pigeon's own folder, `~/.pigeon/crews/<name>/`: the team list (who, area, rules) and the latest handover of each session. Decisions that matter for longer go into the project's own docs. Nothing in temporary folders.
10. **Models:** Opus on medium for everyone. The lead may suggest more thinking for one hard task and asks first. Small lookups by subagents may use a cheaper model.
11. **Tabs:** next to each other in the lead's Rex session, right after the lead, opened in the background so they never take the focus. One name everywhere, project and area ("Snowfall Art"): tab, sender in Pigeon, address for messages.
12. **How a crew ends:** when an area has nothing left to do, its session writes a last handover, stops everything it started and tells the lead. The lead suggests closing the tab, it closes after the user's yes. When the whole crew is done, the user gets one short summary: done, open, not checked. The crew's folder stays, `/crew` later picks up from it. Branches, worktrees and files are never deleted without asking.

Given: helpers message each other directly; handover, clear and restart when a session gets full; a message from another session is never the user's okay; everything for the user goes to Pigeon.
