import preview from '../../.storybook/preview';
import { Separator } from '../../src/components/ui/separator';

const meta = preview.meta({
  title: 'Components/Layout/Separator',
  component: Separator,
});

export const Default = meta.story({
  name: 'Separator',
  render: () => (
    <div className="grid max-w-xs gap-4 p-6">
      <p>The fox</p>
      <Separator />
      <div className="flex gap-4">
        <span>The snow</span>
        <Separator orientation="vertical" />
        <span>The hat</span>
      </div>
    </div>
  ),
});
