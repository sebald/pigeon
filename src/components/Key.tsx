import { cn } from '@/lib/utils';

import type { Where } from '../keys';
import { useLast } from '../use-last';
import { SIGNS } from './Icons';

type Props = {
  /** What is pressed together, all on one cap. Nothing is shown if it is empty. */
  caps: string[];
  /** Where it works. It is hidden while the focus is somewhere else, see app.css. */
  where?: Where[];
  className?: string;
};

/** A key as it is printed on a button. The border is only seen with the forced colours of a system, which take the background away. Screen readers get it from aria-keyshortcuts instead. */
export function Key({ caps, where, className }: Props) {
  if (caps.length === 0) return null;
  return (
    <kbd
      aria-hidden
      data-where={where?.join(' ')}
      className={cn(
        'inline-grid h-[1.171875rem] min-w-[1.171875rem] shrink-0 grid-flow-col place-content-center place-items-center gap-0.5 rounded-key border border-transparent bg-current/12 px-[3px] font-mono text-key font-medium whitespace-nowrap text-key-ink',
        className,
      )}
    >
      {caps.map(cap => {
        const Sign = SIGNS[cap];
        return (
          <span key={cap} data-cap={cap}>
            {Sign ? <Sign className="size-[0.6875rem]" /> : cap}
          </span>
        );
      })}
    </kbd>
  );
}

/**
 * The room for a key on a button, with the gap before it. The button glides when it comes, goes
 * or becomes another one: .key-room in app.css. The last one stays in it, unseen, until its room is gone.
 */
export function KeyRoom({ caps, where, className }: Props) {
  // Compared by what is printed: it is another array every time.
  const last = useLast(caps.join(' ') || null);
  return (
    <span
      className={cn('key-room', className)}
      data-gone={caps.length === 0 || undefined}
    >
      <Key caps={last?.split(' ') ?? []} where={where} />
    </span>
  );
}
