import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import type { Where } from '../../keys';
import { KeyRoom } from '../Key';

// From shadcn/ui (base-nova), with Pigeon's sizes and only the looks it needs.
// `middle` is the middle of small letters, 0.0875rem below the middle of the line.
const buttonVariants = cva(
  'pressable inline-block max-w-full shrink-0 rounded-button text-center text-balance font-semibold select-none [&>svg]:-mt-[0.0875rem] [&>svg]:mb-[0.0875rem] [&>svg]:align-middle [&>.key-room>kbd]:-mt-[0.0875rem] [&>.key-room>kbd]:mb-[0.0875rem] [&>.key-room>kbd]:align-middle [--gap:0.375rem] [&>.key-room>kbd]:ml-(--gap) [&>svg]:inline-block',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-press data-down:bg-primary-press',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary-hover active:bg-secondary-press data-down:bg-secondary-press',
        /** The main one where nothing is recommended. Violet would say so. */
        strong:
          'bg-foreground text-background hover:bg-foreground/85 active:bg-foreground/75 data-down:bg-foreground/75',
        /** Goes with the sizes `bar` and `key`. */
        ghost:
          'not-aria-pressed:hover:bg-secondary-hover not-aria-pressed:active:bg-secondary-press aria-pressed:bg-background',
      },
      size: {
        default: 'min-h-9 px-5 py-1',
        /** In full size, where the picture needs the room. */
        tight: 'min-h-9 px-3 py-1',
        /** Belongs to something else and doesn't answer anything. */
        compact: 'min-h-8 px-3 text-small',
        /** Only an icon. */
        icon: 'min-h-9 w-9',
        /** Inside a group that already has a grey area. */
        bar: 'min-h-[30px] px-4 small:px-3 [--gap:0.5rem]',
        /** Only a key, inside such a group. */
        key: 'min-h-[30px] px-1.5 small:px-3 [&>.key-room>kbd]:ml-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'default' },
  },
);

type Props = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** An icon before its words, or behind its key. One without words is a child. */
    before?: ReactNode;
    after?: ReactNode;
    /** What is printed on its key, see Key.tsx. No key if it is empty. */
    keys?: string[];
    /** Where that key works. */
    where?: Where[];
    /** The key that is shown instead while `keys` would press something else or write: .without-space in app.css. */
    otherwise?: string[];
  };

/** It alone knows how much room there is around its words and its key. The key flows with them like a last word, so every line is in the middle, also if they wrap. */
function Button({
  className,
  variant,
  size,
  before,
  after,
  keys,
  where,
  otherwise,
  children,
  ...props
}: Props) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(
        buttonVariants({ variant, size }),
        before && '[&>svg]:mr-(--gap)',
        after && '[&>svg]:ml-(--gap)',
        className,
      )}
      {...props}
    >
      {before}
      {children}
      {keys && (
        <KeyRoom
          caps={keys}
          where={where}
          className={otherwise && 'with-space'}
        />
      )}
      {otherwise && <KeyRoom caps={otherwise} className="without-space" />}
      {after}
    </ButtonPrimitive>
  );
}

export { Button };
