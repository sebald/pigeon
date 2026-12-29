import preview from '../../.storybook/preview';
import { Rows } from '../../src/components/Rows';
import { PigeonContext } from '../../src/context';
import { draftOf } from '../../src/state';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Rows',
  component: Rows,
});

function Play({ of }: { of: number }) {
  const { state } = usePigeon();
  const thread = useThread(of);
  if (!thread) return <p className="p-8">Sent.</p>;
  const { options, recommend, several, title } = thread.question;
  const best = recommend?.option ?? null;
  return (
    <div className="p-8">
      <Rows
        label={title}
        options={options}
        recommended={best}
        meant={best}
        ticked={several ? draftOf(state, thread).ticked : undefined}
      />
    </div>
  );
}
/** One of them is the answer. */
export const One = meta.story({
  name: 'One answer',
  render: () => (
    <Alone scene="kinds" open={71}>
      <Play of={71} />
    </Alone>
  ),
});
function StandsOut() {
  const { state, ...shared } = usePigeon();
  return (
    <PigeonContext
      value={{
        ...shared,
        state: {
          ...state,
          settings: { ...state.settings, recommendedStandsOut: true },
        },
      }}
    >
      <Play of={71} />
    </PigeonContext>
  );
}
/** With "Highlight the recommendation" in the settings. */
export const Highlighted = meta.story({
  name: 'Recommendation highlighted',
  render: () => (
    <Alone scene="kinds" open={71}>
      <StandsOut />
    </Alone>
  ),
});
/** Any number of them, the recommended ones are ticked. */
export const Several = meta.story({
  name: 'Several answers',
  render: () => (
    <Alone scene="kinds" open={72}>
      <Play of={72} />
    </Alone>
  ),
});
