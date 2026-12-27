# Goal, limit, proof

A short interview, so that the crew can work for hours without guessing. When it is over, three things are clear:

- **Goal:** what is true at the end. A state, not a list of steps, and a number if there is one. "The list opens in under half a second", not "add caching".
- **Limit:** what must not change or happen. What would annoy the user if they found it changed?
- **Proof:** what the user looks at to believe it without reading code. A picture before and after, a video, measured numbers, a thing they can try themselves. "All tests pass" alone isn't enough.

## Before you ask

Look first: the code, the docs, earlier decisions, today's numbers. Only read and measure, change nothing. Never ask what you could have found out.

Is the job bigger than what was said? "Fix this crash" may mean "no more crashes". Offer the bigger goal as your suggestion, the user can say no.

## Ask

In the chat, because the user is right here. This is the one part of a crew that doesn't go to Pigeon.

1. Say in two or three lines what you already know about the three, from their words and from looking.
2. Ask **only what is missing, one question per message**, in the order goal, limit, proof. The answer to one changes the next.
3. Every question comes with your own suggestion, so that "yes" is a full answer. Say in one sentence why.
4. After the three, ask about a decision only if a wrong guess would throw away a lot of work. Everything else you decide yourself and write down.

Usually that is one to three questions. All three were given? Then ask nothing and go to the end. Never ask for something again because it wasn't in your words.

If an answer is vague ("faster", "nicer"), suggest something that can be checked, instead of asking what they mean. If two answers don't fit together, say so.

**If the goal itself isn't clear yet,** because the user is still thinking or there are several different jobs in it, say so and offer a longer interview. After their yes, go through the open decisions one by one, the one that changes the most first, still each with your suggestion. Stop when the rest no longer matters, or when they say it's enough.

## The end

Sum it up and wait for the yes. Start nothing before it.

```text
Goal:   With 500 entries, the list opens in under half a second (today: 3.2 s).
Limit:  Looks exactly like today. No new packages.
Proof:  Before and after, measured ten times each, and a recording.
Decided: … (only if there was something)
```

Write it into `goal.md` in the crew's folder after the yes. If it turns out later that the goal or the limit can't be kept, ask. They only change with the user.
