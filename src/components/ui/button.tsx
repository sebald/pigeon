import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// From shadcn/ui (base-nova), with Pigeon's sizes and only the looks it needs.
const buttonVariants = cva(
  "pressable inline-flex min-h-8 shrink-0 cursor-default items-center justify-center gap-2 rounded-button px-3.5 font-semibold select-none small:px-[11px]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary-hover",
        /** Inside a group that already has a grey area. */
        ghost: "min-h-[30px] rounded-[11px] aria-pressed:bg-background",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

function Button({ className, variant, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant }), className)} {...props} />;
}

export { Button, buttonVariants };
