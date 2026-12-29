import { useEffect } from 'react';

import preview from '../../.storybook/preview';
import { KeySheet } from '../../src/components/KeySheet';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Messages and dialogs/All keys',
  component: KeySheet,
});

function Play() {
  const { pigeon } = usePigeon();
  useEffect(
    () => pigeon.dispatch({ type: 'show', view: { kind: 'keys' } }),
    [pigeon],
  );
  return <KeySheet />;
}
/** With "?", or from the settings. */
export const Default = meta.story({
  name: 'All keys',
  render: () => (
    <Alone scene="inbox">
      <Play />
    </Alone>
  ),
});
