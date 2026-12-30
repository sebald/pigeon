import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { useKeyRoom } from '../key-room';
import { NoteSign, PlusNote, spoken } from './Noted';

type Props = Omit<
  ComponentProps<typeof Button>,
  'children' | 'className' | 'keys'
> & {
  words: string;
  keys: string[];
  /** Something is written in the note field and goes along with this answer. */
  noted?: boolean;
  /** Its key also works in the note field: once something is written, or always. */
  works?: 'noted' | 'always';
  /** With something written it is ⌘ ↵ instead of ↵ alone. */
  wider?: boolean;
  /** Of its place, and of the button. */
  className?: string;
  button?: string;
};

/** A button that answers. It shows its key where that works, and says when the note goes along. The place around it is what the others see of its size: key-room.ts */
export function KeyedButton({
  words,
  keys,
  noted = false,
  works,
  wider,
  className,
  button,
  ...props
}: Props) {
  const place = useKeyRoom(keys, noted);
  return (
    <div
      ref={place}
      data-noted={noted || undefined}
      data-works={works}
      data-wider={wider || undefined}
      className={cn('keyed relative', className)}
    >
      <Button
        keys={keys}
        className={button}
        aria-label={spoken(words, noted)}
        {...props}
      >
        {words}
        <PlusNote />
      </Button>
      <NoteSign />
    </div>
  );
}
