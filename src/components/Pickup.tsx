import { cva, type VariantProps } from '@/lib/utils';

import type { Thread } from '../types.gen';
import { HourglassIcon } from './Hourglass';
import { CheckCheckIcon } from './Icons';

const pickupVariants = cva({
  base: 'mt-0.5 inline-flex shrink-0',
  variants: {
    size: {
      sm: 'size-3.5',
      md: 'size-4.5',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

type Props = VariantProps<typeof pickupVariants> & {
  thread: Thread;
};

/** Same footprint through pickup. A handoff says nothing about whether the answer was read. */
export function Pickup({ thread, size }: Props) {
  const done = thread.state === 'done';
  const label = !done
    ? 'Waiting for pickup'
    : thread.reachedAsker
      ? `Picked up by ${thread.question.session}`
      : 'Answer picked up';
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={pickupVariants({ size })}
    >
      {done ? (
        <CheckCheckIcon className="size-full text-answered" />
      ) : (
        <HourglassIcon count={1} className="size-full text-muted-foreground" />
      )}
    </span>
  );
}
