import preview from '../../.storybook/preview';
import { SIGNS } from '../../src/components/Icons';
import { Kbd, KbdGroup } from '../../src/components/ui/kbd';

const Command = SIGNS['⌘']!;

const meta = preview.meta({
  title: 'Components/Content/Kbd',
  component: Kbd,
});

/** Keys that are pressed together are on one key, see DESIGN.md. */
export const Default = meta.story({
  name: 'Kbd',
  render: () => (
    <div className="flex items-center gap-4 p-8 text-small text-muted-foreground">
      <Kbd>Esc</Kbd>
      <KbdGroup>
        <Kbd>
          <Command className="size-[0.6875rem]" />
        </Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </div>
  ),
});
