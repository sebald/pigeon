import { cva, type VariantProps } from '@/lib/utils';

import type { Option } from '../types.gen';
import { CheckIcon } from './Icons';

const answeredOptionListVariants = cva({
  base: 'max-w-[47.5rem]',
  variants: {
    density: {
      default: 'my-4 grid gap-1',
      compact: 'mt-2',
    },
  },
  defaultVariants: {
    density: 'default',
  },
});

const answeredOptionItemVariants = cva({
  base: 'flex',
  variants: {
    density: {
      default: 'gap-2 px-4 py-1',
      compact: 'gap-2.5 py-1.5',
    },
  },
  defaultVariants: {
    density: 'default',
  },
});

type Props = VariantProps<typeof answeredOptionListVariants> & {
  options: Option[];
  taken: readonly (string | null | undefined)[];
  className?: string;
};

/** Read-only list of word options showing which ones the user chose. */
export function AnsweredOptionList({
  options,
  taken,
  density,
  className,
}: Props) {
  return (
    <ul
      aria-label="Answers"
      className={answeredOptionListVariants({ density, className })}
    >
      {options.map(({ id, button, explanation }) => {
        const yours = taken.includes(id);
        return (
          <li key={id} className={answeredOptionItemVariants({ density })}>
            <span className="mt-0.5 w-4.5 shrink-0">
              {yours && <CheckIcon className="size-4.5 text-answered" />}
            </span>
            <span className="min-w-0 wrap-break-word">
              <span
                className={yours ? 'font-semibold' : 'text-muted-foreground'}
              >
                {button}
              </span>
              {yours && <span className="sr-only">, your answer</span>}
              {explanation && (
                <span className="block text-small text-muted-foreground">
                  {explanation}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
