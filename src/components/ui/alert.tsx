import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

const alertVariants = cva({
  base: 'group/alert grid content-start rounded-field px-4 py-[11px] has-[>svg]:grid-cols-[auto_minmax(0,1fr)] has-[>svg]:gap-x-2.5 *:[svg]:row-span-2',
  variants: {
    variant: {
      note: 'bg-note text-on-note',
      info: 'bg-info text-on-info',
      warning: 'bg-warning text-on-warning',
      success: 'bg-success text-on-success',
      error: 'bg-error text-on-error',
    },
  },
  defaultVariants: {
    variant: 'note',
  },
});

type AlertProps = ComponentProps<'aside'> & VariantProps<typeof alertVariants>;

/** From shadcn/ui (base-nova), but quiet: theirs has `role="alert"`, which screen readers read out at once. Ours is a note beside the text. For something urgent, give it `role="alert"`. */
function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <aside
      data-slot="alert"
      className={alertVariants({ variant, className })}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="alert-title"
      className={cn('font-bold group-has-[>svg]/alert:col-start-2', className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'text-foreground group-has-[>svg]/alert:col-start-2',
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertDescription, AlertTitle, alertVariants };
