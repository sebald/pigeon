import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { usePigeon } from '../context';
import { useRowRoom } from '../key-room';
import { optionAriaKeys, optionCaps, optionLetter, optionWhere } from '../keys';
import { CheckIcon } from './Icons';
import { Key } from './Key';
import { NoteSign, PlusNote, useNoted } from './Noted';

type Props = {
  options: {
    id: string;
    button: ReactNode;
    explanation?: ReactNode;
    /** Local choices use their own action instead of answering an inbox question. */
    onSelect?: () => void;
    disabled?: boolean;
    below?: ReactNode;
  }[];
  recommended: string | null;
  /** Cmd + Return would take it. */
  meant: string | null;
  /** Any number of them: every row is a checkbox. */
  ticked?: string[];
  label: string;
  className?: string;
  /** They lie on a grey card, so they are light. */
  onCard?: boolean;
  /** Was taken. While its card is put away the others step back. */
  given?: string | null;
  /** Belong to another part than the open one: what is written isn't for them. */
  waits?: boolean;
};

/** Options made of words, one below the other, with room to say what each one means. */
export function Rows({
  options,
  recommended,
  meant,
  ticked,
  label,
  className,
  onCard,
  given,
  waits,
}: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  // A tick doesn't send anything, so nothing goes along with it.
  const noted = useNoted() && !ticked && !waits;
  const list = useRowRoom(noted);
  return (
    <ul
      ref={list}
      aria-label={label}
      className={cn('my-[18px] grid max-w-[47.5rem] gap-2.5', className)}
    >
      {options.map(({ id, button, explanation, onSelect, disabled, below }) => {
        const best = !ticked && id === recommended;
        const on = ticked?.includes(id);
        const tinted = best && settings.recommendedStandsOut;
        const letter = !onSelect && settings.letterKeys && (
          <Key caps={[optionLetter(id)]} className="mt-px" />
        );
        return (
          <li
            key={id}
            data-option={onSelect ? undefined : id}
            data-left={(given && given !== id) || undefined}
          >
            <button
              type="button"
              {...(ticked && { role: 'checkbox', 'aria-checked': on })}
              disabled={disabled}
              data-stop={onSelect ? undefined : id}
              aria-label={onSelect ? id : undefined}
              aria-describedby={
                onSelect && explanation ? id + '-about' : undefined
              }
              aria-keyshortcuts={
                onSelect
                  ? undefined
                  : optionAriaKeys(id, !ticked && id === meant, settings, noted)
              }
              data-heavy
              data-noted={noted || undefined}
              className={`group/option pressable relative flex w-full items-start gap-3 rounded-field px-4 py-3 text-left ${tinted ? 'bg-recommend-tint hover:bg-recommend-tint-hover' : `${onCard ? 'bg-background' : 'bg-muted'} hover:bg-secondary active:bg-secondary-hover data-down:bg-secondary-hover`}`}
              onClick={onSelect ?? (() => pigeon.choose(id))}
            >
              {ticked ? <Box on={on ?? false} /> : letter}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3">
                  <b
                    data-words
                    className="flex-[1_0_min(100%,6rem)] font-semibold"
                  >
                    {button}
                    {!ticked && <PlusNote />}
                    {noted && <span className="sr-only">, with your note</span>}
                  </b>
                  {best && (
                    <span
                      className={`rounded-full px-2.5 font-bold ${tinted ? 'bg-primary text-primary-foreground' : 'bg-recommend-soft text-recommend'}`}
                    >
                      Recommended
                    </span>
                  )}
                  {!ticked && id === meant && (
                    <Key
                      caps={optionCaps(id, true, settings, noted)}
                      where={optionWhere(true, settings, noted)}
                    />
                  )}
                </span>
                {/* Pressed, the row is too dark for grey words. */}
                {explanation && (
                  <span
                    id={onSelect ? id + '-about' : undefined}
                    className="block text-pretty text-muted-foreground group-active/option:text-foreground group-data-down/option:text-foreground"
                  >
                    {explanation}
                  </span>
                )}
              </span>
              {ticked && letter}
              {!ticked && <NoteSign />}
            </button>
            {below}
          </li>
        );
      })}
    </ul>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      data-on={on || undefined}
      className={`tick-box mt-px grid size-[1.1875rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] text-background ${on ? 'border-answered bg-answered' : 'border-muted-foreground'}`}
    >
      <CheckIcon className="draws size-3.5" />
    </span>
  );
}
