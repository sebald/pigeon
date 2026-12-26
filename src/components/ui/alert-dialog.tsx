import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";

import { cn } from "@/lib/utils";

// From shadcn/ui (base-nova), flat. How it opens and closes: .dialog in app.css.
const AlertDialog = AlertDialogPrimitive.Root;

function AlertDialogContent({ className, ...props }: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop className="dim fixed inset-0 z-50 bg-overlay" />
      <AlertDialogPrimitive.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
        <AlertDialogPrimitive.Popup
          data-slot="alert-dialog-content"
          className={cn("dialog w-full max-w-[25rem] rounded-dialog bg-popover p-[22px] text-popover-foreground outline-none", className)}
          {...props}
        />
      </AlertDialogPrimitive.Viewport>
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
  return <AlertDialogPrimitive.Title className={cn("mb-1 font-heading text-dialog font-bold", className)} {...props} />;
}

const AlertDialogDescription = AlertDialogPrimitive.Description;

function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mt-[18px] flex flex-wrap justify-end gap-2", className)} {...props} />;
}

export { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle };
