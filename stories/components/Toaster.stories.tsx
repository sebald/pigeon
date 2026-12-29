import { useEffect, useRef, useState } from 'react';

import preview from '../../.storybook/preview';
import { Toaster } from '../../src/components/Toaster';
import { PigeonContext } from '../../src/context';
import type { Toast, Tone } from '../../src/state';
import { Actions, Alone, Do, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Messages and dialogs/Toasts',
  component: Toaster,
});

const WORDS: Record<Tone, string> = {
  good: 'Copied',
  info: "Pip's hat took its question back",
  problem: 'Not sent, the question changed. Please look again',
};

function Play({ answers, tone }: { answers: string[]; tone: Tone }) {
  const { pigeon } = usePigeon();
  useEffect(() => {
    if (answers.length === 0)
      return pigeon.dispatch({
        type: 'tell',
        tone,
        text: WORDS[tone],
        now: Date.now(),
      });
    for (const answer of answers) pigeon.send(answer);
  }, [pigeon, answers, tone]);
  return <Toaster />;
}
const NONE: string[] = [];
const Toasts = ({
  answers = NONE,
  tone = 'good',
}: {
  answers?: string[];
  tone?: Tone;
}) => (
  <Alone scene="inbox">
    <Play answers={answers} tone={tone} />
  </Alone>
);

const ONE = ['B'];
/** Point at it to close it. */
export const Sent = meta.story({ render: () => <Toasts answers={ONE} /> });
const THREE = ['B', 'no', 'A'];
export const SeveralAnswers = meta.story({
  name: 'Several answers',
  render: () => <Toasts answers={THREE} />,
});
export const Good = meta.story({ name: 'It worked', render: () => <Toasts /> });
export const Info = meta.story({
  name: 'Good to know',
  render: () => <Toasts tone="info" />,
});
export const Problem = meta.story({
  name: "It didn't work",
  render: () => <Toasts tone="problem" />,
});

function ToastPlay({ delivered = false }) {
  const { state, pigeon, picture, now } = usePigeon();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const id = useRef(0);
  const all = state.inbox!.waiting;
  const taken = (before: Toast[]) =>
    before.map((toast): Toast =>
      toast.kind === 'sent'
        ? { ...toast, kind: 'delivery', to: 'asker' }
        : toast,
    );
  const add = (kind: 'sent' | 'picture' | 'info') =>
    setToasts(before => {
      const base = { id: ++id.current, until: Infinity };
      if (kind === 'info')
        return [...before, { ...base, kind, tone: 'good', text: 'Copied' }];
      const thread = all.find(
        ({ question }) => question.visual === (kind === 'picture'),
      )!;
      const media =
        kind === 'picture' ? (thread.question.options[2]?.media ?? null) : null;
      return [
        ...before,
        {
          ...base,
          kind: 'sent',
          thread,
          note: '',
          draft: { ticked: [], parts: [], open: 0 },
          picture: media,
          text: 'Sent "Use B"',
        },
      ];
    });
  const shown = delivered ? taken(toasts) : toasts;
  useEffect(() => {
    if (delivered) add('picture');
    // Once, when it opens.
  }, []);
  return (
    <div className="grid h-dvh place-items-center">
      <Actions className="max-w-[34rem] justify-center">
        <Do onClick={() => add('picture')}>Throw a toast</Do>
        <Do onClick={() => add('sent')}>Without a picture</Do>
        <Do onClick={() => add('info')}>Only a message</Do>
        <Do
          onClick={() =>
            [0, 350, 700].forEach(wait =>
              setTimeout(() => add('picture'), wait),
            )
          }
        >
          Three in a row
        </Do>
        <Do
          onClick={() =>
            (['info', 'sent', 'picture'] as const).forEach((kind, i) =>
              setTimeout(() => add(kind), i * 500),
            )
          }
        >
          Three of different widths
        </Do>
        <Do onClick={() => setToasts(taken)}>Delivered</Do>
        <Do onClick={() => setToasts(before => before.slice(1))}>Oldest out</Do>
        <Do onClick={() => setToasts(before => before.slice(0, -1))}>
          Newest out
        </Do>
        <Do onClick={() => setToasts([])}>All out</Do>
      </Actions>
      <PigeonContext
        value={{
          pigeon: {
            ...pigeon,
            undo: number =>
              setToasts(before =>
                before.filter(
                  toast =>
                    toast.kind !== 'sent' || toast.thread.number !== number,
                ),
              ),
            dispatch: action =>
              action.type === 'closeToast'
                ? setToasts(before =>
                    before.filter(({ id }) => id !== action.id),
                  )
                : pigeon.dispatch(action),
          },
          state: { ...state, toasts: shown },
          picture,
          now,
        }}
      >
        <Toaster />
      </PigeonContext>
    </div>
  );
}
/** When the time for Undo is over and the session has the answer. */
export const Delivered = meta.story({
  render: () => (
    <Alone scene="inbox">
      <ToastPlay delivered />
    </Alone>
  ),
});

/** Thrown up from below with real gravity, opens when it lands, slides out to the right. Point at a stack to fan it out. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Alone scene="inbox">
      <ToastPlay />
    </Alone>
  ),
});
