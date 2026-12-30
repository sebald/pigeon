import preview from '../../.storybook/preview';
import { TrayIcon } from '../../src/components/Tray';
import {
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyState,
  EmptyTitle,
} from '../../src/components/ui/empty';

const meta = preview.meta({
  title: 'Components/Containers/EmptyState',
  component: EmptyState,
});

export const Default = meta.story({
  name: 'EmptyState',
  render: () => (
    <div className="p-8">
      <EmptyState>
        <EmptyHeader>
          <EmptyMedia>
            <TrayIcon className="size-8 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>No open questions</EmptyTitle>
          <EmptyDescription>You&apos;re all caught up.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent />
      </EmptyState>
    </div>
  ),
});
