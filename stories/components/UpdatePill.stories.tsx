import preview from '../../.storybook/preview';
import { UpdatePill } from '../../src/components/UpdatePill';

const meta = preview.meta({
  title: 'Components/Actions/Update button',
  component: UpdatePill,
});

/** At the top right of the list, once a new version is loaded. */
export const Default = meta.story({
  name: 'Update button',
  render: () => (
    <div className="p-8">
      <UpdatePill
        update={{ version: '0.1.0', state: 'ready', next: '0.2.0' }}
        onRestart={() => {}}
      />
    </div>
  ),
});
