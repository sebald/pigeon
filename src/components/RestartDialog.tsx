import { useRef } from 'react';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys, caps } from '../keys';
import { lostByRestart, QUESTION } from '../state';
import { useLast } from '../use-last';
import { Key } from './Key';

/** Only if the restart would lose something. It says what. */
export function RestartDialog() {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const open = state.view.kind === 'restart';
  const cancel = useRef<HTMLButtonElement>(null);
  const lost = useLast(open ? lostByRestart(state).join(' ') : null);
  useFocusBack(open, opener => opener);
  if (lost === null) return null;

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open={open}>
      <AlertDialogContent initialFocus={cancel} finalFocus={false}>
        <AlertDialogTitle>Restart now?</AlertDialogTitle>
        <AlertDialogDescription>
          Pigeon closes and opens again. {lost}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <Button
            ref={cancel}
            aria-keyshortcuts={ariaKeys('close', settings)}
            onClick={() => pigeon.dispatch({ type: 'show', view: QUESTION })}
          >
            Not now
            <Key caps={caps('close', settings)} />
          </Button>
          <Button onClick={() => pigeon.restart(true)}>Restart</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
