import { useLayoutEffect, useRef } from 'react';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { CheckboxBox, CheckboxCard } from '@/components/ui/checkbox';

import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys, caps } from '../keys';
import { lessMotion } from '../motion';
import { confirmation, offersMerge } from '../pull-request';
import { clock } from '../spring';
import { QUESTION, openThread, written } from '../state';
import { useLast } from '../use-last';
import { spoken } from './Noted';

/** The "Error state shake" of transitions.dev, with its own numbers: 6 px to the right, to the left, 4 px, back. */
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SHAKE = [
  [0, 0],
  [6, 80],
  [-6, 160],
  [4, 220],
  [0, 280],
].map(([x, at]) => ({
  transform: `translateX(${x}px)`,
  offset: at! / 280,
  easing: EASE,
}));

const HELD: Record<string, string> = { '⌘': 'Command ⌘', '⇧': 'Shift ⇧' };

/** Asks once more before something that can't be taken back. Needs Cmd + Shift + Return, see keys.ts. */
export function ConfirmDialog() {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const view = state.view.kind === 'confirm' ? state.view : null;
  const cancel = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const refused = view?.refused;
  const count = refused?.count ?? 0;
  // The shake says no, the sentence says why and stays.
  useLayoutEffect(() => {
    if (count === 0 || lessMotion()) return;
    const shake = popup.current?.animate(SHAKE, 280);
    if (shake) shake.playbackRate = clock.speed;
    return () => shake?.cancel();
  }, [count]);
  const thread = useLast(view && openThread(state));
  const last = useLast(view);
  const id = last?.option;
  useFocusBack(view !== null, opener =>
    state.selected === thread?.number ? opener : null,
  );
  const noted =
    useLast(view && thread && (written(state, thread) ? 'noted' : 'plain')) ===
    'noted';
  const option = thread?.question.options.find(o => o.id === id);
  if (!thread || !option) return null;
  const confirm = confirmation(thread.question, option);
  if (!confirm) return null;
  const checked = last?.mergeIfGreen ?? false;
  const recommended = option.id === thread.question.recommend?.option;
  const missing = refused?.missing ?? [];

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open={view !== null}>
      <AlertDialogContent ref={popup} initialFocus={cancel} finalFocus={false}>
        <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
        <AlertDialogDescription>{confirm.text}</AlertDialogDescription>
        {offersMerge(thread.question, option) && (
          <CheckboxCard
            checked={checked}
            className="pressable mt-3 flex min-h-8 w-full items-center gap-2 rounded-lg text-left"
            onChange={mergeIfGreen => {
              if (view)
                pigeon.dispatch({
                  type: 'show',
                  view: { ...view, mergeIfGreen },
                });
            }}
          >
            <CheckboxBox checked={checked} />
            <span>Merge only if CI passes, without asking again</span>
          </CheckboxCard>
        )}
        <AlertDialogFooter>
          <Button
            ref={cancel}
            keys={caps('close', settings)}
            aria-keyshortcuts={ariaKeys('close', settings)}
            onClick={() => pigeon.dispatch({ type: 'show', view: QUESTION })}
          >
            Cancel
          </Button>
          <Button
            data-confirm
            variant={recommended ? 'default' : 'secondary'}
            keys={caps('confirm', settings)}
            aria-keyshortcuts={ariaKeys('confirm', settings)}
            aria-label={spoken(option.button, noted)}
            onClick={() => pigeon.send(option.id)}
          >
            {option.button}
            {noted && ' + note'}
          </Button>
        </AlertDialogFooter>
        <div
          className="hint text-right text-small"
          data-on={missing.length > 0 || undefined}
        >
          <div role="alert">
            {missing.length > 0 && (
              // Again with every try, so that it is read again.
              <p key={count} className="pt-2.5">
                Almost! Hold {missing.map(cap => HELD[cap]).join(' and ')} as
                well.
              </p>
            )}
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
