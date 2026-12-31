import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

function ButtonGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="button-group"
      role="group"
      className={cn(
        'flex max-w-full shrink-0 flex-wrap items-center rounded-button bg-secondary p-[3px] empty:hidden',
        className,
      )}
      {...props}
    />
  );
}

export { ButtonGroup };
