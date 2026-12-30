import preview from '../../.storybook/preview';
import { Pickup } from '../../src/components/Pickup';
import { usePigeon } from '../../src/context';
import { Alone } from '../Playground';

const meta = preview.meta({
  title: 'Components/Content/Pickup',
  component: Pickup,
});

function Examples() {
  const thread = usePigeon().state.inbox!.notPickedUp[0]!;
  return (
    <div className="grid gap-3 p-6">
      <span className="flex gap-2">
        <Pickup thread={thread} />
        Waiting for pickup
      </span>
      <span className="flex gap-2">
        <Pickup thread={{ ...thread, state: 'done', reachedAsker: true }} />
        Picked up by the asker
      </span>
      <span className="flex gap-1 text-small">
        <Pickup size="sm" thread={{ ...thread, state: 'done' }} />
        Answer picked up
      </span>
    </div>
  );
}

export const States = meta.story({
  render: () => (
    <Alone scene="not-picked-up" open={37}>
      <Examples />
    </Alone>
  ),
});
