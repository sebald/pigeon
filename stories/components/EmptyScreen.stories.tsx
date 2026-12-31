import preview from '../../.storybook/preview';
import { TrayIcon } from '../../src/components/Tray';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '../../src/components/ui/empty';

const meta = preview.meta({
  title: 'Components/Containers/Empty',
  component: Empty,
});

export const Default = meta.story({
  name: 'Empty',
  render: () => (
    <div className="p-8">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <TrayIcon className="size-8 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>No open questions</EmptyTitle>
          <EmptyDescription>You&apos;re all caught up.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <p className="mt-3 text-small">What one can do, goes here.</p>
        </EmptyContent>
      </Empty>
    </div>
  ),
});
