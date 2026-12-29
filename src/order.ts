import type { InboxOrder, Thread } from './types.gen';

/** From the most to the least important, for what is the same in both the next one decides. */
const RULES: Record<InboxOrder, ((thread: Thread) => number)[]> = {
  oldestFirst: [],
  blockedFirst: [
    ({ question }) => (question.blocked ? 0 : 1),
    ({ history }) => (history.length > 0 ? 0 : 1),
  ],
};

/** The waiting questions from top to bottom. In the end always the longest waiting first, by the time that its row shows. */
export function inOrder(waiting: Thread[], order: InboxOrder): Thread[] {
  const rules = [
    ...RULES[order],
    (thread: Thread) => Date.parse(thread.askedAt),
    (thread: Thread) => thread.number,
  ];
  return waiting.toSorted((a, b) =>
    rules.reduce((so, rule) => so || rule(a) - rule(b), 0),
  );
}
