import { Button } from '@/components/ui/button';
import {
  InputGroupAddon,
  inputGroupInnerVariants,
  InputGroupText,
  InputGroupTextarea,
  inputGroupVariants,
} from '@/components/ui/input-group';

import { usePigeon } from '../context';
import { CONTEXT, EARLIER, NOTE, TITLE } from '../focus';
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

function useNoteState(thread: Thread) {
  const { pigeon, state } = usePigeon();
  const note = state.notes[thread.number] ?? '';
  const write = (value: string) =>
    pigeon.dispatch({
      type: 'write',
      number: thread.number,
      note: value,
    });
  return { pigeon, state, settings: state.settings, note, write };
}

/** Inline footer field beside answer buttons or lists: goes along with an answer, or sends on its own. */
export function InlineNoteField({
  thread,
  hints,
}: {
  thread: Thread;
  /** There is no other place for them. */
  hints: boolean;
}) {
  const { state, settings, note, write } = useNoteState(thread);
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
  const send = now
    ? 'Take as my own answer'
    : change
      ? 'Send as a change'
      : 'Send as my own answer';
  // It stands there all the time, so that nothing moves when one starts to write.
  const line = together
    ? 'Goes along with your answers.'
    : `Goes along with your answer, or ${now ? 'take it on its own' : change ? 'send it as a change' : 'send it on its own'}.`;
  const placeholder = together
    ? 'Write a note'
    : change
      ? 'Write a note or a change'
      : 'Write a note or an answer';

  return (
    <>
      <p
        id={`${NOTE}-line`}
        className="mb-1 text-small leading-5 text-muted-foreground"
      >
        {line}
      </p>
      {/* In the smallest window with large text the button goes below the field, or there would be no room left to write in. */}
      <div
        data-note
        className="group flex items-end @max-[17.5rem]:flex-wrap @max-[17.5rem]:justify-end"
      >
        <Grow
          data-field
          inner={inputGroupInnerVariants({ layout: 'inline' })}
          className={inputGroupVariants({
            layout: 'inline',
            className: '@max-[17.5rem]:basis-full',
          })}
        >
          <InputGroupTextarea
            id={NOTE}
            layout="inline"
            aria-describedby={`${NOTE}-line ${NOTE}-keys`}
            aria-label={together ? 'Your note' : 'Your note or own answer'}
            aria-keyshortcuts={ariaKeys('note', settings)}
            placeholder={placeholder}
            value={note}
            onChange={event => {
              // From now on Cmd + Z belongs to the text, see use-keys.ts.
              event.target.dataset.typed = '';
              write(event.target.value);
            }}
          />
          <span id={`${NOTE}-keys`} hidden>
            {together
              ? 'Return goes to the button that sends.'
              : `Return: ${send}.`}{' '}
            Shift Return makes a new line.
            {!together &&
              `${meant ? ` Command Return: ${meant.button}, with your note.` : ''} Escape goes to the answers.`}
          </span>
          {sendable && (
            <InputGroupAddon
              aria-hidden
              align="inline-end"
              className="invisible group-focus-within:visible @max-[30rem]:hidden"
            >
              <InputGroupText>
                <Hint of="leave" does="to the answers" />
              </InputGroupText>
            </InputGroupAddon>
          )}
          {hints && !sendable && <Hints className="@max-[46rem]:hidden" />}
        </Grow>
        <Grow side="width" className="shrink-0">
          {sendable && <SendBeside>{send}</SendBeside>}
        </Grow>
      </div>
    </>
  );
}

/** Standalone chat-style composer when writing is the only way to answer the question. */
export function StandaloneAnswerField({ thread }: { thread: Thread }) {
  const { pigeon, state, settings, note, write } = useNoteState(thread);
  const sendable = written(state, thread);

  return (
    <div data-note className="group my-[18px] flex max-w-[47.5rem]">
      <Grow
        data-field
        inner={inputGroupInnerVariants({ layout: 'stacked' })}
        className={inputGroupVariants({ layout: 'stacked' })}
      >
        <InputGroupTextarea
          id={NOTE}
          layout="stacked"
          data-only
          // It has the focus as soon as the question opens, so its name has to say what the question is.
          aria-labelledby={`${TITLE} ${NOTE}-name`}
          aria-describedby={`${CONTEXT} ${thread.rounds.length > 0 ? `${EARLIER} ` : ''}${NOTE}-keys`}
          aria-keyshortcuts={ariaKeys('note', settings)}
          placeholder="Write your answer"
          value={note}
          onChange={event => {
            // From now on Cmd + Z belongs to the text, see use-keys.ts.
            event.target.dataset.typed = '';
            write(event.target.value);
          }}
        />
        <span id={`${NOTE}-name`} hidden>
          Your answer
        </span>
        <span id={`${NOTE}-keys`} hidden>
          Return: Send. Shift Return makes a new line.
        </span>
        <InputGroupAddon align="block-end">
          <Button
            variant="default"
            keys={caps('write', settings)}
            where={['note']}
            disabled={!sendable}
            aria-keyshortcuts={ariaKeys('send', settings)}
            onClick={() => pigeon.sendWritten()}
          >
            Send
          </Button>
        </InputGroupAddon>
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
    <div className="glides my-1 ml-2 @max-[17.5rem]:mt-2.5">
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
