import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { cn } from "@/lib/utils";
import { Edge } from "../Edge";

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
function DialogSheet({ className, children, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 grid grid-rows-[minmax(0,1fr)] place-items-center p-4">
        <DialogPrimitive.Popup
          data-slot="dialog-sheet"
          className={cn("dialog scrolls max-h-full w-full max-w-[56rem] rounded-dialog overflow-y-auto bg-popover p-[22px] text-popover-foreground outline-none [--edge:var(--popover)]", className)}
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

export { Dialog, DialogContent, DialogSheet, DialogTitle };
