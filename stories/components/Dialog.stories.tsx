import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Button } from '../../src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogSheet,
  DialogTitle,
} from '../../src/components/ui/dialog';

const meta = preview.meta({
  title: 'Components/Containers/Dialog',
  component: Dialog,
});

function Play({ full = false }) {
  const [open, setOpen] = useState(true);
  const Content = full ? DialogContent : DialogSheet;
  return (
    <div className="grid min-h-dvh place-items-center">
      <Button onClick={() => setOpen(true)}>Open it</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <Content className={full ? 'bg-background p-8' : 'max-w-[30rem]'}>
          <DialogTitle className="font-heading text-dialog font-bold">
            A title
          </DialogTitle>
          <p className="mb-4">And what it is about.</p>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </Content>
      </Dialog>
    </div>
  );
}
/** On the dimmed window, for the settings and the keys. */
export const Sheet = meta.story({ render: () => <Play /> });
/** Fills the window, for pictures. */
export const FullWindow = meta.story({
  name: 'Full window',
  render: () => <Play full />,
});
