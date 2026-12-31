import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

// From shadcn/ui (base-nova), with the look of a key from DESIGN.md, "How a key looks".
// The border is only seen with the forced colours of a system, which take the background away.
const KEY =
  'h-[1.171875rem] min-w-[1.171875rem] shrink-0 grid-flow-col place-content-center place-items-center gap-0.5 rounded-key border border-transparent bg-current/12 px-[3px] font-mono text-key font-medium whitespace-nowrap text-key-ink [&_svg]:size-[0.6875rem]';

/** One key. Inside a group it is only what is printed, the group is the key. */
function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-grid',
        KEY,
        'in-data-[slot=kbd-group]:contents',
        className,
      )}
      {...props}
    />
  );
}

/** Keys that are pressed together. They look like one key, not like several. */
function KbdGroup({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn('inline-grid', KEY, className)}
      {...props}
    />
  );
}

export { Kbd, KbdGroup };
