import type { ComponentProps } from 'react';

import { cva, type VariantProps } from '@/lib/utils';

const badgeVariants = cva({
  base: 'rounded-full font-bold',
  variants: {
    variant: {
      neutral: 'bg-secondary text-foreground',
      surface: 'bg-background text-foreground',
      blocked: 'bg-blocked text-on-blocked',
      recommend: 'bg-recommend-soft text-recommend',
      'recommend-solid': 'bg-primary text-primary-foreground',
    },
    size: {
      sm: 'px-[9px] py-px text-tag',
      md: 'px-2.5',
    },
  },
  defaultVariants: {
    variant: 'neutral',
    size: 'sm',
  },
});

type Props = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

function Badge({ className, variant, size, ...props }: Props) {
  return (
    <span
      data-slot="badge"
      className={badgeVariants({ variant, size, className })}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
