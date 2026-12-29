import { useRef } from 'react';

import preview from '../../.storybook/preview';
import { OneText } from '../../src/components/OneText';
import { shownText } from '../../src/state';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/One text at a time',
  component: OneText,
});

function Play({ of }: { of: number }) {
  const { state } = usePigeon();
  const thread = useThread(of);
  const list = useRef<HTMLElement>(null);
  if (!thread) return <p className="p-8">Sent.</p>;
  const shown = shownText(
    { ...state, settings: { ...state.settings, textsToChoose: 'oneAtATime' } },
    thread,
  )!;
  return (
    <div className="px-8 py-5">
      <OneText
        ref={list}
        thread={thread}
        shown={shown}
        height={420}
        meant={shown}
      />
    </div>
  );
}
/** With the setting "Texts to choose from: One at a time". A name shows its text, only the button answers. */
export const Long = meta.story({
  name: 'Three long ones',
  render: () => (
    <Alone scene="texts" open={91}>
      <Play of={91} />
    </Alone>
  ),
});
export const Short = meta.story({
  name: 'Two short ones',
  render: () => (
    <Alone scene="texts" open={92}>
      <Play of={92} />
    </Alone>
  ),
});
/** Their names are longer than the text. */
export const Five = meta.story({
  name: 'Five of different length',
  render: () => (
    <Alone scene="texts" open={93}>
      <Play of={93} />
    </Alone>
  ),
});
