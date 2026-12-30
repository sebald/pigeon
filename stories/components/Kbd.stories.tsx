import preview from '../../.storybook/preview';
import { Kbd, KbdGroup } from '../../src/components/ui/kbd';

const meta = preview.meta({
  title: 'Components/Content/Kbd',
  component: Kbd,
});

export const Default = meta.story({
  name: 'Kbd',
  render: () => (
    <div className="flex items-center gap-4 p-8 text-small text-muted-foreground">
      <Kbd>Esc</Kbd>
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </div>
  ),
});
