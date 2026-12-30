import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

// From shadcn/ui (base-nova), with Pigeon's sizes. Its widths, gaps and `text-balance` are left to whoever uses it:
// the empty list and the setup page need others. Title and description stay paragraphs for screen readers.

function Empty({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty"
      className={cn('flex flex-col items-center text-center', className)}
      {...props}
    />
  );
}

function EmptyHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-header"
      className={cn('flex flex-col items-center', className)}
      {...props}
    />
  );
}

const emptyMediaVariants = cva({
  base: 'mb-3 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
  variants: {
    variant: {
      default: 'bg-transparent',
      icon: 'size-9 rounded-button bg-muted text-foreground',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

function EmptyMedia({
  className,
  variant = 'default',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      className={emptyMediaVariants({ variant, className })}
      {...props}
    />
  );
}

function EmptyTitle({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="empty-title"
      className={cn('font-semibold', className)}
      {...props}
    />
  );
}

function EmptyDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="empty-description"
      className={cn(
        'mt-0.5 text-small text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

function EmptyContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-content"
      className={cn('w-full', className)}
      {...props}
    />
  );
}

export {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
};
