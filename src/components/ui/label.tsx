import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

// From shadcn/ui (base-nova), with Pigeon's text sizes.

function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- whoever uses it says with `htmlFor` what it belongs to
    <label
      data-slot="label"
      className={cn(
        'flex items-center gap-2 text-small leading-none font-semibold select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-45 peer-disabled:cursor-not-allowed peer-disabled:opacity-45',
        className,
      )}
      {...props}
    />
  );
}

export { Label };
