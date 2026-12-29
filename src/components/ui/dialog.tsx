import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import type { ComponentProps, Ref } from 'react';

import { cn } from '@/lib/utils';

import { Edge } from '../Edge';
import { CloseIcon } from '../Icons';
import { Button } from './button';

// From shadcn/ui (base-nova). How they open and close: .full and .dialog in app.css.
const Dialog = DialogPrimitive.Root;
const DialogTitle = DialogPrimitive.Title;

/** Fills the window. */
function DialogContent({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          'fixed inset-0 z-50 text-foreground outline-none',
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/** In the middle, on the dimmed window. */
function DialogSheet({
  className,
  children,
  ...props
}: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid grid-rows-[minmax(0,1fr)] place-items-center p-4">
        <DialogPrimitive.Popup
          data-slot="dialog-sheet"
          className={cn(
            'dialog scrolls max-h-full w-full max-w-[56rem] rounded-dialog overflow-y-auto bg-popover px-(--side) py-[22px] has-data-[slot=dialog-header]:pt-0 text-popover-foreground outline-none [--edge:var(--popover)] [--side:22px]',
            className,
          )}
          {...props}
        >
          <Edge side="top" />
          {children}
          <Edge side="bottom" />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

/** Only an x, everybody knows it. */
function CloseButton({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      aria-label="Close"
      className={cn('w-9 px-0 small:px-0', className)}
      {...props}
    >
      <CloseIcon className="size-5" />
    </Button>
  );
}

type DialogHeaderProps = {
  title: string;
  onClose: () => void;
  shortcut?: string;
  closeRef?: Ref<HTMLButtonElement>;
};

/** Stays while the rest scrolls below it, so one can always close. In a window that is hardly higher than itself it scrolls along. */
function DialogHeader({
  title,
  onClose,
  shortcut,
  closeRef,
}: DialogHeaderProps) {
  return (
    <div
      data-slot="dialog-header"
      className="sticky top-0 z-20 -mx-(--side) flex items-center justify-between gap-3 bg-popover px-(--side) pt-[22px] pb-2 [@media(height<20rem)]:static"
    >
      <DialogTitle className="font-heading text-dialog font-bold">
        {title}
      </DialogTitle>
      <CloseButton
        ref={closeRef}
        aria-keyshortcuts={shortcut}
        onClick={onClose}
      />
    </div>
  );
}

export {
  CloseButton,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogSheet,
  DialogTitle,
};
