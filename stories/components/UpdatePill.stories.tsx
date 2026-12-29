import { useEffect } from 'react';

import preview from '../../.storybook/preview';
import { UpdatePill } from '../../src/components/UpdatePill';
import type { Demo } from '../../src/demo';
import { Alone } from '../Playground';

const meta = preview.meta({
  title: 'Components/Actions/Update button',
  component: UpdatePill,
});

function Play({ hooks }: { hooks: Demo }) {
  useEffect(
    () => hooks.updated({ version: '0.1.0', state: 'ready', next: '0.2.0' }),
    [hooks],
  );
  return (
    <div className="p-8">
      <UpdatePill />
    </div>
  );
}
/** At the top right of the list, once a new version is loaded. */
export const Default = meta.story({
  name: 'Update button',
  render: () => <Alone scene="inbox">{hooks => <Play hooks={hooks} />}</Alone>,
});
