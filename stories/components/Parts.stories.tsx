import preview from '../../.storybook/preview';
import { Parts } from '../../src/components/Parts';
import { Alone, Do, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Parts',
  component: Parts,
});

function Play() {
  const { pigeon } = usePigeon();
  const thread = useThread(75);
  if (!thread) return <p className="p-8">Sent.</p>;
  return (
    <div className="p-8">
      <Do onClick={() => pigeon.undoLast()}>One back</Do>
      <Parts thread={thread} meant={null} />
      <p>What is below never moves.</p>
    </div>
  );
}
/** The open question is a card with its answers right below it. All of them together are always equally high. */
export const Default = meta.story({
  name: 'Parts',
  render: () => (
    <Alone scene="kinds" open={75}>
      <Play />
    </Alone>
  ),
});
