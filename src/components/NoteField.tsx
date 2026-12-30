import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { EARLIER, CONTEXT, NOTE, TITLE } from '../focus';
import { useKeyRoom } from '../key-room';
import { ariaKeys, caps } from '../keys';
import {
  CHANGE,
  choices,
  inPart,
  shownText,
  together as goesTogether,
  written,
} from '../state';
import type { Thread } from '../types.gen';
import { Grow } from './Grow';
import { Hint, Hints } from './Hints';

type Props = {
  thread: Thread;
  /** There is no other place for them. */
  hints: boolean;
  /** The only way to answer this question. */
  big?: boolean;
};

export function NoteField({ thread, hints, big = false }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const note = state.notes[thread.number] ?? '';
  const { options } = thread.question;
  const now = inPart(state, thread);
  const together = goesTogether(state, thread);
  const sendable = written(state, thread) && !together;
  // What Cmd + Return takes from here, see use-keys.ts.
  const { options: answers, recommended } = choices(state, thread);
  const meant = answers.find(
    ({ id }) => id === (shownText(state, thread) ?? recommended),
  );
  const change = options.some(option => option.id === CHANGE);
  // Without an option, and it says so: a note for one of them would lose it.
  const send = big
    ? 'Send'
    : now
      ? 'Take as my own answer'
      : change
        ? 'Send as a change'
        : 'Send as my own answer';
  // It stands there all the time, so that nothing moves when one starts to write.
  const line = together
    ? 'Goes along with your answers.'
    : `Goes along with your answer, or ${now ? 'take it on its own' : change ? 'send it as a change' : 'send it on its own'}.`;
  const placeholder = big
    ? 'Write your answer'
    : together
      ? 'Write a note'
      : change
        ? 'Write a note or a change'
        : 'Write a note or an answer';

  return (
    <>
      {!big && (
        <p
          id={`${NOTE}-line`}
          className="mb-1 text-small leading-5 text-muted-foreground"
        >
          {line}
        </p>
      )}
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
            aria-describedby={`${big ? `${CONTEXT} ${thread.rounds.length > 0 ? `${EARLIER} ` : ''}` : `${NOTE}-line `}${NOTE}-keys`}
            aria-label={
              big
                ? undefined
                : together
                  ? 'Your note'
                  : 'Your note or own answer'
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
              `${meant ? ` Command Return: ${meant.button}, with your note.` : ''} Escape goes to the answers.`}
          </span>
          {!big && sendable && (
            <span
              aria-hidden
              className="invisible shrink-0 text-small text-muted-foreground group-focus-within:visible @max-[30rem]:hidden"
            >
              <Hint of="leave" does="to the answers" settings={settings} />
            </span>
          )}
          {big && (
            <Button
              className="-mr-2.5 mb-2"
              keys={caps('write', settings)}
              where={['note']}
              disabled={!sendable}
              aria-keyshortcuts={ariaKeys('send', settings)}
              onClick={() => pigeon.sendWritten()}
            >
              {send}
            </Button>
          )}
          {hints && !sendable && (
            <Hints settings={settings} className="@max-[46rem]:hidden" />
          )}
        </Grow>
        <Grow side="width" className="shrink-0">
          {!big && sendable && <SendBeside>{send}</SendBeside>}
        </Grow>
      </div>
    </>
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
          keys={keys}
          className="@max-[16rem]:[&_kbd]:hidden"
          aria-label={children}
          aria-keyshortcuts={ariaKeys('write', state.settings)}
          onClick={() => pigeon.sendWritten()}
        >
          {children.endsWith('my own answer') ? (
            // The short one where the field would get too narrow to write in. One of the two is there.
            <>
              <span className="@max-[26rem]:hidden">{children}</span>
              <span className="hidden @max-[26rem]:inline">My own answer</span>
            </>
          ) : (
            children
          )}
        </Button>
      </div>
    </div>
  );
}
