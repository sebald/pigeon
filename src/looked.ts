/**
 * Which questions are new and which ones the user has looked at.
 *
 * Looked at: it was open in front of the user for a second, and they opened it
 * themselves or did something with it. What Pigeon opens by itself stays new
 * until then.
 */
export const LONG_ENOUGH_MS = 1000;

/** Per question the revision that was looked at. A later one, by an update or because it was asked again, makes it new. */
export type Looked = Record<number, number>;

type Asked = { number: number; revision: number };

/** The question that is open and waits. `yours`: opened or touched by the user. `long`: it was in front for long enough. `since`: when Pigeon opened it. */
export type Looking = Asked & { yours: boolean; long: boolean; since: number };

type Look = { looked: Looked; looking: Looking | null };

export const isNew = (looked: Looked, { number, revision }: Asked) =>
  (looked[number] ?? 0) < revision;

export const mark = (looked: Looked, asked: Asked): Looked =>
  isNew(looked, asked) ? { ...looked, [asked.number]: asked.revision } : looked;

/** Every change goes through here, so that nothing is new that was looked at. */
function look(looked: Looked, looking: Looking): Look {
  return {
    looked: looking.yours && looking.long ? mark(looked, looking) : looked,
    looking,
  };
}

export const touch = ({ looked, looking }: Look): Look =>
  !looking || looking.yours
    ? { looked, looking }
    : look(looked, { ...looking, yours: true });

export const enough = ({ looked, looking }: Look): Look =>
  !looking || looking.long
    ? { looked, looking }
    : look(looked, { ...looking, long: true });

/** After every change of what is open. `chosen`: the user opened it. Who goes on to another question has seen the one before. */
export function follow(
  before: Look,
  open: Asked | null,
  chosen: boolean,
  now: number,
): Look {
  const { looked } = chosen ? touch(before) : before;
  const { looking } = before;
  if (!open) return { looked, looking: null };
  if (looking?.number !== open.number || looking.revision !== open.revision) {
    return {
      looked,
      looking: {
        number: open.number,
        revision: open.revision,
        yours: chosen,
        long: false,
        since: now,
      },
    };
  }
  return chosen ? touch({ looked, looking }) : { looked, looking };
}

/** Without the questions that are gone for good. */
export function prune(looked: Looked, there: number[]): Looked {
  const kept = Object.entries(looked).filter(([number]) =>
    there.includes(Number(number)),
  );
  return kept.length < Object.keys(looked).length
    ? Object.fromEntries(kept)
    : looked;
}
