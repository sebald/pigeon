import preview from '../../.storybook/preview';
import { ChecklistRows, ChoiceRows } from '../../src/components/Rows';
import { PigeonContext } from '../../src/context';
import { draftOf } from '../../src/state';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Rows',
  component: ChoiceRows,
});

function Play({ of }: { of: number }) {
  const { state } = usePigeon();
  const thread = useThread(of);
  if (!thread) return <p className="p-8">Sent.</p>;
  const { options, recommend, several, title } = thread.question;
  const best = recommend?.option ?? null;
  return (
    <div className="p-8">
      {several ? (
        <ChecklistRows
          label={title}
          options={options}
          ticked={draftOf(state, thread).ticked}
          recommended={recommend?.options ?? []}
        />
      ) : (
        <ChoiceRows
          label={title}
          options={options}
          recommended={best}
          meant={best}
        />
      )}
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
/** Any number of them. The recommended ones are ticked at first, and say so whatever is ticked. */
export const Several = meta.story({
  name: 'Several answers',
  render: () => (
    <Alone scene="kinds" open={72}>
      <Play of={72} />
    </Alone>
  ),
});
