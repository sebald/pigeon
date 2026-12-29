import type { Thread } from '../types.gen';
import { HourglassIcon } from './Hourglass';
import { CheckCheckIcon } from './Icons';

/** Same footprint through pickup. A handoff says nothing about whether the answer was read. */
export function Pickup({
  thread,
  small = false,
}: {
  thread: Thread;
  small?: boolean;
}) {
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
      className={`mt-0.5 inline-flex shrink-0 ${small ? 'size-3.5' : 'size-4.5'}`}
    >
      {done ? (
        <CheckCheckIcon className="size-full text-answered" />
      ) : (
        <HourglassIcon count={1} className="size-full text-muted-foreground" />
      )}
    </span>
  );
}
