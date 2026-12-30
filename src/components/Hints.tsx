import { cn } from '@/lib/utils';

import { caps, printedWhere, type Command } from '../keys';
import type { Settings } from '../types.gen';
import { Key } from './Key';

/** The keys one needs most right now, for the eye only: screen readers get them from the buttons. */
export function Hints({
  settings,
  className,
}: {
  settings: Settings;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 gap-4 text-small text-muted-foreground',
        className,
      )}
    >
      <Hint of="note" does="note" settings={settings} />
      <Hint of="next" does="next question" settings={settings} />
    </span>
  );
}

/** For the only field of a question, which has the focus from the start. In an empty one Cmd + arrows still go through the questions. */
export function FieldHints({ empty }: { empty: boolean }) {
  return (
    <span aria-hidden className="flex gap-4 text-small text-muted-foreground">
      {empty && (
        <span className="glides flex items-center gap-1.5">
          <Key caps={['⌘', '↓']} /> next question
        </span>
      )}
    </span>
  );
}

export function Hint({
  of,
  does,
  settings,
}: {
  of: Command;
  does: string;
  settings: Settings;
}) {
  const keys = caps(of, settings);
  if (keys.length === 0) return null;
  return (
    <span
      data-where={printedWhere(of, settings).join(' ')}
      className="flex items-center gap-1.5"
    >
      <Key caps={keys} /> {does}
    </span>
  );
}
