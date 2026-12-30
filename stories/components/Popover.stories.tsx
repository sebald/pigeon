import preview from '../../.storybook/preview';
import { Button } from '../../src/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../src/components/ui/popover';

const meta = preview.meta({
  title: 'Components/Containers/Popover',
  component: Popover,
});

export const Default = meta.story({
  name: 'Popover',
  render: () => (
    <div className="grid min-h-80 place-items-center p-8">
      <Popover defaultOpen>
        <PopoverTrigger render={<Button size="tight" />} nativeButton>
          All answers
        </PopoverTrigger>
        <PopoverContent side="top" className="w-72">
          <p className="font-bold">Popover title</p>
          <p className="mt-1 text-small text-muted-foreground">
            Anchored floating panel backed by @base-ui/react Popover.
          </p>
        </PopoverContent>
      </Popover>
    </div>
  ),
});
