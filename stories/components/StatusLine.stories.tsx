import preview from '../../.storybook/preview';
import { StatusLine } from '../../src/components/StatusLine';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Content/Status line',
  component: StatusLine,
});

function Play({ of }: { of: number }) {
  return <StatusLine thread={useThread(of)} waiting />;
}
/** Who is asking. */
export const Default = meta.story({
  name: 'Who is asking',
  render: () => (
    <Alone scene="inbox" open={42}>
      <Play of={42} />
    </Alone>
  ),
});
/** With several parts it also counts. */
export const Parts = meta.story({
  name: 'With several parts',
  render: () => (
    <Alone scene="kinds" open={75}>
      <Play of={75} />
    </Alone>
  ),
});
