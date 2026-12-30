import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

const kbdVariants = cva({
  base: 'inline-grid h-[1.171875rem] min-w-[1.171875rem] shrink-0 grid-flow-col place-content-center place-items-center gap-0.5 rounded-key border border-transparent bg-current/12 px-[3px] font-mono text-key font-medium whitespace-nowrap text-key-ink',
});

type KbdProps = ComponentProps<'kbd'> & VariantProps<typeof kbdVariants>;

function Kbd({ className, ...props }: KbdProps) {
  return (
    <kbd data-slot="kbd" className={kbdVariants({ className })} {...props} />
  );
}

function KbdGroup({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="kbd-group"
      className={cn('inline-flex items-center gap-1.5', className)}
      {...props}
    />
  );
}

export { Kbd, KbdGroup, kbdVariants };
