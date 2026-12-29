import { useEffect, type Ref } from 'react';

import preview from '../../.storybook/preview';
import { FullSize, type FullSizeHandle } from '../../src/components/FullSize';
import { FullSizeAnswers } from '../../src/components/FullSizeAnswers';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Full size/Answers in full size',
  component: FullSizeAnswers,
});

function Play({
  keys,
  shot = 0,
  answers = false,
}: {
  keys: Ref<FullSizeHandle>;
  shot?: number;
  answers?: boolean;
}) {
  const { pigeon } = usePigeon();
  useEffect(
    () =>
      pigeon.dispatch({
        type: 'show',
        view: { kind: 'full', shot, from: 'question', answers },
      }),
    [pigeon, shot, answers],
  );
  return <FullSize ref={keys} />;
}
/** One button for the picture one sees. The violet letter is the recommended one. */
export const Another = meta.story({
  name: 'Another one than the recommended',
  render: () => (
    <Alone scene="wide" open={40}>
      {(_, keys) => <Play keys={keys} shot={2} />}
    </Alone>
  ),
});
/** The others are in a list. It lies over the picture only while it is open. */
export const List = meta.story({
  name: 'All answers',
  render: () => (
    <Alone scene="wide" open={40}>
      {(_, keys) => <Play keys={keys} shot={1} answers />}
    </Alone>
  ),
});
/** A picture that belongs to no answer. */
export const YesOrNo = meta.story({
  name: 'Yes or no',
  render: () => (
    <Alone scene="wide" open={39}>
      {(_, keys) => <Play keys={keys} />}
    </Alone>
  ),
});
export const Several = meta.story({
  name: 'Several',
  render: () => (
    <Alone scene="loose" open={82}>
      {(_, keys) => <Play keys={keys} answers />}
    </Alone>
  ),
});
/** They need more than fits beside a picture. */
export const Parts = meta.story({
  name: 'Parts',
  render: () => (
    <Alone scene="loose" open={83}>
      {(_, keys) => <Play keys={keys} />}
    </Alone>
  ),
});
