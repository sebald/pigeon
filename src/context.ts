import { createContext, use } from 'react';

import type { Pigeon } from './pigeon';
import type { State } from './state';

type Shared = {
  pigeon: Pigeon;
  state: State;
  picture: (path: string) => string;
  now: number;
};

export const PigeonContext = createContext<Shared | null>(null);

export function usePigeon(): Shared {
  const shared = use(PigeonContext);
  if (!shared) throw new Error('usePigeon needs a PigeonContext around it');
  return shared;
}
