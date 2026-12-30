import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';

import { cn } from '@/lib/utils';

import { Edge } from '../Edge';

// From shadcn/ui (base-nova), flat. How it opens and closes: .dialog in app.css.
const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogClose = AlertDialogPrimitive.Close;

function AlertDialogContent({
  className,
  children,
  ...props
}: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <AlertDialogPrimitive.Viewport className="fixed inset-0 z-50 grid grid-rows-[minmax(0,1fr)] place-items-center p-4">
        <AlertDialogPrimitive.Popup
          data-slot="alert-dialog-content"
          className={cn(
            'dialog scrolls max-h-full w-full max-w-[25rem] rounded-dialog overflow-y-auto bg-popover p-[22px] text-popover-foreground outline-none [--edge:var(--popover)]',
            className,
          )}
          {...props}
        >
          <Edge side="top" />
          {children}
          <Edge side="bottom" />
        </AlertDialogPrimitive.Popup>
      </AlertDialogPrimitive.Viewport>
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogTitle({
  className,
  ...props
}: AlertDialogPrimitive.Title.Props) {
  return (
    <AlertDialogPrimitive.Title
      className={cn('mb-1 font-heading text-dialog font-bold', className)}
      {...props}
    />
  );
}

const AlertDialogDescription = AlertDialogPrimitive.Description;

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('mt-[18px] flex flex-wrap justify-end gap-2', className)}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
};
