import { useEffect, useState } from 'react';

import preview from '../../.storybook/preview';
import { Empty } from '../../src/components/Empty';
import { PigeonContext } from '../../src/context';
import type { Demo } from '../../src/demo';
import { Alone, Do, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/The inbox/Empty inbox',
  component: Empty,
});

export const NobodyIsWaiting = meta.story({
  name: 'Nobody is waiting',
  render: () => (
    <Alone scene="empty">
      <div className="flex h-dvh flex-col">
        <Empty />
      </div>
    </Alone>
  ),
});

function PigeonPlay() {
  const { state, ...shared } = usePigeon();
  const [popsUp, setPopsUp] = useState(true);
  const [here, setHere] = useState(true);
  return (
    <div className="relative flex h-dvh flex-col">
      <PigeonContext
        value={{
          ...shared,
          state: {
            ...state,
            settings: { ...state.settings, pigeonPopsUp: popsUp },
          },
        }}
      >
        {here && <Empty />}
      </PigeonContext>
      <div className="absolute top-3 right-3 z-20 flex gap-2">
        <Do
          onClick={() => {
            setPopsUp(!popsUp);
            setHere(true);
          }}
        >
          {popsUp ? 'Without motion' : 'With motion'}
        </Do>
        <Do onClick={() => setHere(!here)}>{here ? 'Duck' : 'Look out'}</Do>
      </div>
    </div>
  );
}
/** It pops up from below, its heavy head swings after it, and ducks when a question comes. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Alone scene="empty">
      <PigeonPlay />
    </Alone>
  ),
});

function Claude({
  hooks,
  change,
}: {
  hooks: Demo;
  change: Parameters<Demo['changeMac']>[0];
}) {
  useEffect(() => hooks.changeMac(change), [hooks, change]);
  return (
    <div className="flex h-dvh flex-col">
      <Empty />
    </div>
  );
}
const NOTHING = { command: 'missing', skillLink: 'missing' } as const;
const IN_THE_WAY = { command: 'linked', skillLink: 'other' } as const;
/** Where a new user starts. The button works. */
export const NotConnected = meta.story({
  name: "Claude isn't connected",
  render: () => (
    <Alone scene="empty">
      {hooks => <Claude hooks={hooks} change={NOTHING} />}
    </Alone>
  ),
});
export const InTheWay = meta.story({
  name: 'Something is in the way',
  render: () => (
    <Alone scene="empty">
      {hooks => <Claude hooks={hooks} change={IN_THE_WAY} />}
    </Alone>
  ),
});
