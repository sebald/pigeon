import { useEffect, type Ref } from 'react';

import preview from '../../.storybook/preview';
import { FullSize, type FullSizeHandle } from '../../src/components/FullSize';
import { LargeText } from '../../src/components/LargeText';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Full size/Text in full size',
  component: LargeText,
});

function Play({
  keys,
  shot = 0,
}: {
  keys: Ref<FullSizeHandle>;
  shot?: number;
}) {
  const { pigeon } = usePigeon();
  useEffect(
    () =>
      pigeon.dispatch({
        type: 'show',
        view: { kind: 'full', shot, from: 'question' },
      }),
    [pigeon, shot],
  );
  return <FullSize ref={keys} />;
}
/** All of a text one can choose. ← → go to the next one, ↑ ↓ scroll. */
export const Long = meta.story({
  name: 'A long one',
  render: () => (
    <Alone scene="texts" open={91}>
      {(_, keys) => <Play keys={keys} />}
    </Alone>
  ),
});
export const Short = meta.story({
  name: 'A short one',
  render: () => (
    <Alone scene="texts" open={92}>
      {(_, keys) => <Play keys={keys} shot={1} />}
    </Alone>
  ),
});
/** From right to left. */
export const Hebrew = meta.story({
  name: 'Hebrew',
  render: () => (
    <Alone scene="texts" open={93}>
      {(_, keys) => <Play keys={keys} shot={4} />}
    </Alone>
  ),
});
/** Already answered: only to read. */
export const Answered = meta.story({
  name: 'Already answered',
  render: () => (
    <Alone scene="texts" open={90}>
      {(_, keys) => <Play keys={keys} shot={1} />}
    </Alone>
  ),
});
