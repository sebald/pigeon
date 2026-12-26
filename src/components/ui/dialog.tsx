import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { cn } from "@/lib/utils";

// From shadcn/ui (base-nova). How they open and close: .full and .dialog in app.css.
const Dialog = DialogPrimitive.Root;
const DialogTitle = DialogPrimitive.Title;

/** Fills the window. */
function DialogContent({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn("fixed inset-0 z-50 text-foreground outline-none", className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/** In the middle, on the dimmed window. */
function DialogSheet({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
        <DialogPrimitive.Popup
          data-slot="dialog-sheet"
          className={cn("dialog w-full max-w-[56rem] rounded-dialog bg-popover p-[22px] text-popover-foreground outline-none", className)}
          {...props}
        />
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

export { Dialog, DialogContent, DialogSheet, DialogTitle };
