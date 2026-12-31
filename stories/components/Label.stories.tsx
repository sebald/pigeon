import preview from '../../.storybook/preview';
import { Label } from '../../src/components/ui/label';

const meta = preview.meta({
  title: 'Components/Input/Label',
  component: Label,
});

export const Default = meta.story({
  name: 'Label',
  render: () => (
    <div className="grid max-w-xs gap-2 p-6">
      <Label htmlFor="hat">Hat</Label>
      <input
        id="hat"
        className="min-h-9 rounded-field bg-muted px-3"
        defaultValue="Yellow, of wool"
      />
    </div>
  ),
});
