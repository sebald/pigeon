import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { EARLIER, CONTEXT, NOTE, TITLE } from '../focus';
import { useKeyRoom } from '../key-room';
import { ariaKeys, caps } from '../keys';
import { CHANGE, inPart, together as goesTogether } from '../state';
import type { Thread } from '../types.gen';
import { Grow } from './Grow';
import { Hint, Hints } from './Hints';
import { Key } from './Key';

type Props = {
  thread: Thread;
  withPictures: boolean;
  /** There is no other place for them. */
  hints: boolean;
  /** The only way to answer this question. */
  big?: boolean;
};

export function NoteField({ thread, withPictures, hints, big = false }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const note = state.notes[thread.number] ?? '';
  const { options, parts } = thread.question;
  const now = inPart(state, thread);
  const together = goesTogether(state, thread);
  const sendable = note.trim() !== '' && !together;
  const change = options.some(option => option.id === CHANGE);
  // Without an option, and it says so: a note for one of them would lose it.
  const send = big
    ? 'Send'
    : now
      ? 'Take only this'
      : change
        ? 'Send as a change'
        : 'Send only this';
  const placeholder = big
    ? 'Write your answer'
    : change
      ? 'Add a note, or say what should change'
      : now
        ? 'Or write your own answer'
        : together
          ? `Add a note${parts.length > 0 ? ' to all of them' : ''}`
          : withPictures
            ? 'Add a note before you choose, or write your own answer'
            : 'Add a note, or write your own answer';

  return (
    <div
      data-note
      className={`group flex ${big ? 'my-[18px] max-w-[47.5rem]' : 'items-end'}`}
    >
      <Grow
        data-field
        inner={`flex gap-3 px-4.5 ${big ? 'min-h-32 flex-col items-end gap-0' : 'min-h-11 items-center'}`}
        className={`@container min-w-0 rounded-[1.375rem] bg-muted ${big ? 'w-full' : 'flex-1'} has-[textarea:focus-visible]:outline-4 has-[textarea:focus-visible]:outline-focus`}
      >
        <textarea
          id={NOTE}
          rows={1}
          data-only={big || undefined}
          // It has the focus as soon as the question opens, so its name has to say what the question is.
          aria-labelledby={big ? `${TITLE} ${NOTE}-name` : undefined}
          aria-describedby={`${big ? `${CONTEXT} ${thread.rounds.length > 0 ? `${EARLIER} ` : ''}` : ''}${NOTE}-keys`}
          aria-label={
            big ? undefined : together ? 'Your note' : 'Your note or own answer'
          }
          aria-keyshortcuts={ariaKeys('note', settings)}
          placeholder={placeholder}
          value={note}
          onChange={event => {
            // From now on Cmd + Z belongs to the text, see use-keys.ts.
            event.target.dataset.typed = '';
            pigeon.dispatch({
              type: 'write',
              number: thread.number,
              note: event.target.value,
            });
          }}
          className={`my-2.5 field-sizing-content min-w-0 flex-1 ${big ? 'mb-1 max-h-80 self-stretch' : 'max-h-40'} resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100`}
        />
        {big && (
          <span id={`${NOTE}-name`} hidden>
            Your answer
          </span>
        )}
        <span id={`${NOTE}-keys`} hidden>
          {together
            ? 'Return goes to the button that sends.'
            : `Return: ${send}.`}{' '}
          Shift Return makes a new line.
          {!big &&
            !together &&
            ' Escape, then an answer: your note goes along.'}
        </span>
        {!big && sendable && (
          <span
            aria-hidden
            className="invisible shrink-0 text-small text-muted-foreground group-focus-within:visible @max-[30rem]:hidden"
          >
            <Hint of="leave" does="to add it to an answer" />
          </span>
        )}
        {big && (
          <Button
            className="-mr-2.5 mb-2 pr-2.5"
            disabled={!sendable}
            aria-keyshortcuts={ariaKeys('send', settings)}
            onClick={() => pigeon.sendWritten()}
          >
            {send}
            <Key caps={caps('write', settings)} where={['note']} />
          </Button>
        )}
        {hints && !sendable && <Hints className="@max-[46rem]:hidden" />}
      </Grow>
      <Grow side="width" className="shrink-0">
        {!big && sendable && <SendBeside>{send}</SendBeside>}
      </Grow>
    </div>
  );
}

/** Its key only works in the field. Without it, it is only as wide as its words, and the field stays as it is: key-room.ts. */
function SendBeside({ children }: { children: string }) {
  const { pigeon, state } = usePigeon();
  const keys = caps('write', state.settings);
  const place = useKeyRoom(keys);
  return (
    <div className="glides my-1 ml-2">
      <div ref={place} className="keyed keyed-in-field keyed-right">
        <Button
          className="min-w-0 shrink grow overflow-clip pr-2.5"
          aria-keyshortcuts={ariaKeys('send', state.settings)}
          onClick={() => pigeon.sendWritten()}
        >
          <span className="inline-flex items-center gap-1.5">
            {children}
            <Key
              caps={keys}
              where={['note']}
              className="invisible group-focus-within:visible"
            />
          </span>
        </Button>
      </div>
    </div>
  );
}
