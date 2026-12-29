import { useEffect, type Ref } from 'react';

import preview from '../../.storybook/preview';
import { FullSize, type FullSizeHandle } from '../../src/components/FullSize';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Full size/Full size',
  component: FullSize,
});

function Play({ keys }: { keys: Ref<FullSizeHandle> }) {
  const { pigeon } = usePigeon();
  useEffect(
    () =>
      pigeon.dispatch({
        type: 'show',
        view: { kind: 'full', shot: 1, from: 'question' },
      }),
    [pigeon],
  );
  return <FullSize ref={keys} />;
}
/** Arrows change the picture and keep the zoom. */
export const Default = meta.story({
  name: 'Full size',
  render: () => (
    <Alone scene="wide" open={40}>
      {(_, keys) => <Play keys={keys} />}
    </Alone>
  ),
});
/** The arrows go through pictures and videos in their order. In "The whole app" it also grows out of its place in the question. */
export const Mixed = meta.story({
  name: 'Pictures and a video',
  render: () => (
    <Alone scene="mixed" open={46}>
      {(_, keys) => <Play keys={keys} />}
    </Alone>
  ),
});
