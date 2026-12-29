import preview from '../../.storybook/preview';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '../../src/components/ui/alert-dialog';
import { Button } from '../../src/components/ui/button';

const meta = preview.meta({
  title: 'Components/Containers/Alert dialog',
  component: AlertDialog,
});

/** For what can't be taken back. A click beside it doesn't close it. */
export const Open = meta.story({
  name: 'Alert dialog',
  args: { defaultOpen: true },
  render: args => (
    <AlertDialog {...args}>
      <AlertDialogContent>
        <AlertDialogTitle>Merge #1234 into main?</AlertDialogTitle>
        <AlertDialogDescription>
          You can&apos;t undo this from here.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <Button>Cancel</Button>
          <Button variant="default">Yes, merge it</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
});
