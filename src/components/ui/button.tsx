import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

// From shadcn/ui (base-nova), with Pigeon's sizes and only the looks it needs.
const buttonVariants = cva(
  'pressable inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-button px-4 font-semibold select-none small:px-3',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-press data-down:bg-primary-press',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary-hover active:bg-secondary-press data-down:bg-secondary-press',
        /** Inside a group that already has a grey area. */
        ghost:
          'min-h-[30px] not-aria-pressed:hover:bg-secondary-hover not-aria-pressed:active:bg-secondary-press aria-pressed:bg-background',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
);

function Button({
  className,
  variant,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
