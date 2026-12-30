import { createContext, use } from 'react';

import type { Pigeon } from './pigeon';
import type { State } from './state';

type Shared = {
  pigeon: Pigeon;
  state: State;
  picture: (path: string) => string;
};

export const PigeonContext = createContext<Shared | null>(null);
export const ClockContext = createContext<number | null>(null);

export function usePigeon(): Shared {
  const shared = use(PigeonContext);
  if (!shared) throw new Error('usePigeon needs a PigeonContext around it');
  return shared;
}

/** Current timestamp, updated on a coarse interval without re-rendering unrelated PigeonContext consumers. */
export function useClock(): number {
  const now = use(ClockContext);
  if (now === null) throw new Error('useClock needs a ClockContext around it');
  return now;
}
