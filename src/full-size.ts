import { largeOnes } from './pictures';
import type { Option, Question } from './types.gen';

/** Up to so many answers stand beside each other when no picture or text belongs to one of them. */
const FEW = 3;

export type Answers = {
  /** Have a button of their own below the picture. */
  near: Option[];
  /** The others, or all of them, are in a list that opens over the picture. */
  list: boolean;
  /** What Cmd + Return takes: the answer of the picture or text one is looking at, or else the recommended one. */
  meant: string | null;
  /** It needs more than fits beside a picture: parts, or own words. That happens in the question. */
  back: boolean;
};

/** How a waiting question is answered from full size, with that picture shown. The buttons and the keys both follow this. */
export function answersFor(question: Question, shot: number): Answers {
  const { options, parts, recommend, several } = question;
  if (parts.length > 0 || options.length === 0)
    return { near: [], list: false, meant: null, back: true };
  if (several) return { near: [], list: true, meant: null, back: false };
  const meant =
    largeOnes(question)[shot]?.option?.id ?? recommend?.option ?? null;
  if (
    options.length <= FEW &&
    options.every(option => !option.media && !option.text)
  )
    return { near: options, list: false, meant, back: false };
  return {
    near: options.filter(option => option.id === meant),
    list: true,
    meant,
    back: false,
  };
}

/** Without the list. Nothing is ever answered that one can't see. */
export const canSee = ({ near }: Answers, option: string) =>
  near.some(({ id }) => id === option);
