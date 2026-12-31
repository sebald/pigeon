import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import type { ComponentProps, Ref } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

import { Edge } from '../Edge';
import { CloseIcon } from '../Icons';
import { Button } from './button';

// From shadcn/ui (base-nova). How they open and close: .full and .dialog in app.css.
const Dialog = DialogPrimitive.Root;
const DialogClose = DialogPrimitive.Close;
const DialogTitle = DialogPrimitive.Title;

const dialogSheetVariants = cva({
  base: 'dialog scrolls max-h-full w-full overflow-y-auto rounded-dialog bg-popover px-(--side) py-[22px] text-popover-foreground outline-none [--edge:var(--popover)] has-data-[slot=dialog-header]:pt-0',
  variants: {
    size: {
      sm: 'max-w-[25rem] [--side:22px]',
      md: 'max-w-[37.5rem] [--side:26px]',
      lg: 'max-w-[56rem] [--side:22px]',
    },
  },
  defaultVariants: {
    size: 'lg',
  },
});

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

type DialogSheetProps = DialogPrimitive.Popup.Props &
  VariantProps<typeof dialogSheetVariants>;

/** In the middle, on the dimmed window. */
function DialogSheet({
  className,
  size,
  children,
  ...props
}: DialogSheetProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid grid-rows-[minmax(0,1fr)] place-items-center p-4">
        <DialogPrimitive.Popup
          data-slot="dialog-sheet"
          className={dialogSheetVariants({ size, className })}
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
function CloseButton(props: ComponentProps<typeof Button>) {
  return (
    <Button aria-label="Close" size="icon" {...props}>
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
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogSheet,
  dialogSheetVariants,
  DialogTitle,
};
