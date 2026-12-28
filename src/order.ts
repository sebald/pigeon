import type { Thread } from "./types.gen";

/** The waiting questions from top to bottom: the longest waiting first, by the time that its row shows. */
export const inOrder = (waiting: Thread[]): Thread[] =>
  waiting.toSorted((a, b) => Date.parse(a.askedAt) - Date.parse(b.askedAt) || a.number - b.number);
