import preview from '../../.storybook/preview';
import { EarlierPage } from '../../src/components/Earlier';
import { StatusLine } from '../../src/components/StatusLine';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Earlier answers',
  component: EarlierPage,
});

function Button({ of }: { of: number }) {
  return <StatusLine thread={useThread(of)} waiting />;
}
function Page({ of }: { of: number }) {
  const thread = useThread(of);
  return thread && <EarlierPage thread={thread} waiting />;
}
/** Stands beside the number of a question that came back. */
export const TheButton = meta.story({
  name: 'The button',
  render: () => (
    <Alone scene="thread" open={42}>
      <Button of={42} />
    </Alone>
  ),
});
/** From now back to the first question. The latest round is open. */
export const Way = meta.story({
  name: 'The way here',
  render: () => (
    <Alone scene="thread" open={42}>
      <Page of={42} />
    </Alone>
  ),
});
/** A video, several answers, a text to check, parts, and pictures that belong to no answer. */
export const Kinds = meta.story({
  name: 'Every kind of question',
  render: () => (
    <Alone scene="earlier" open={45}>
      <Page of={45} />
    </Alone>
  ),
});
