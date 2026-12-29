import type { Option, Question } from './types.gen';

export type TextOption = Option & { text: string };

/** The answers that are texts themselves, like three drafts to choose from. */
export const textsOf = (question: Question) =>
  question.options.filter(
    (option): option is TextOption => option.text !== null,
  );

/** Between two tiles, as between two pictures. */
export const GAP = 20;
/** Narrower than this, in text sizes, a text is hard to read. */
const NARROWEST = 17;

/** As many beside each other as can be read, in as few rows as that needs, and those equally full: five are three and two. */
export function columnsFor(count: number, width: number, em: number): number {
  const fitting = Math.max(
    1,
    Math.floor((width + GAP) / (NARROWEST * em + GAP)),
  );
  return Math.ceil(count / Math.ceil(count / fitting));
}
