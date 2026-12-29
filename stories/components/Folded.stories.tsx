import preview from '../../.storybook/preview';
import { Folded } from '../../src/components/Folded';

const meta = preview.meta({
  title: 'Components/Containers/Folded',
  component: Folded,
});

/** Details. */
export const Details = meta.story({
  name: 'Folded',
  render: () => (
    <div className="p-8">
      <Folded title="More details">
        <p className="max-w-[60ch]">
          The five links took up a third of the screen. The button opens a list
          with the same five links, in the same order.
        </p>
      </Folded>
    </div>
  ),
});
