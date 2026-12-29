import { useEffect } from 'react';

import preview from '../../.storybook/preview';
import { RestartDialog } from '../../src/components/RestartDialog';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Messages and dialogs/Restart',
  component: RestartDialog,
});

function Play() {
  const { pigeon } = usePigeon();
  useEffect(() => {
    pigeon.dispatch({ type: 'write', number: 42, note: 'But a bit smaller' });
    pigeon.restart();
  }, [pigeon]);
  return <RestartDialog />;
}
/** Only shown if something would be lost. */
export const Default = meta.story({
  name: 'Restart',
  render: () => (
    <Alone scene="inbox">
      <Play />
    </Alone>
  ),
});
