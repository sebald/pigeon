import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { cn } from "@/lib/utils";

// From shadcn/ui (base-nova). Pigeon only needs one that fills the window.
const Dialog = DialogPrimitive.Root;
const DialogTitle = DialogPrimitive.Title;

function DialogContent({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn("fixed inset-0 z-50 bg-background text-foreground outline-none", className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

export { Dialog, DialogContent, DialogTitle };
