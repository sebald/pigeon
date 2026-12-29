import preview from '../../.storybook/preview';
import { Neck } from '../../src/components/Neck';
import { Alone } from '../Playground';

const meta = preview.meta({
  title: 'Components/Content/Pigeon',
  component: Neck,
});

/** Always the same drawing. */
export const Default = meta.story({
  name: 'Pigeon',
  render: () => (
    <Alone scene="empty">
      <div className="relative h-dvh">
        <Neck />
      </div>
    </Alone>
  ),
});
