import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

// From shadcn/ui (base-nova), with Pigeon's sizes. Whoever uses it says where lines break: `text-balance` here would also change the title of the setup page.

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

function EmptyMedia({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-media"
      className={cn('mb-3 flex items-center justify-center', className)}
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
      className={cn('mt-0.5 text-small text-muted-foreground', className)}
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
