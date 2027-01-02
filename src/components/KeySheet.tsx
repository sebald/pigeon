import { useRef } from 'react';

import { Dialog, DialogHeader, DialogSheet } from '@/components/ui/dialog';

import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys, sheet } from '../keys';
import { behind } from '../state';
import { Key } from './Key';

/** What a screen reader says for the signs. */
const SPOKEN: Record<string, string> = {
  '⌘': 'Command',
  '⇧': 'Shift',
  '⌥': 'Option',
  '↵': 'Return',
  '↑': 'Up',
  '↓': 'Down',
  '←': 'Left',
  '→': 'Right',
  Esc: 'Escape',
  '?': 'Question mark',
  '/': 'Slash',
  '+': 'Plus',
  '−': 'Minus',
};
const spoken = (keys: string[][]) =>
  keys.map(key => key.map(cap => SPOKEN[cap] ?? cap).join(' ')).join(', ');

export function KeySheet() {
  const { pigeon, state } = usePigeon();
  const { view } = state;
  const open = view.kind === 'keys';
  // From the settings it goes back there, and they know where the focus was.
  useFocusBack(open && view.settings === undefined, opener => opener);
  const close = useRef<HTMLButtonElement>(null);
  const { settings } = state;
  const back = () => pigeon.dispatch({ type: 'show', view: behind(view) });

  return (
    // onOpenChange is only for a click beside it. Esc is in the key table.
    <Dialog open={open} onOpenChange={next => !next && back()}>
      <DialogSheet initialFocus={close} finalFocus={false}>
        <DialogHeader
          title="Keys"
          onClose={back}
          shortcut={ariaKeys('close', settings)}
          closeRef={close}
        />
        <KeyLists />
        <p className="mt-2 text-small text-muted-foreground">
          Single letters, and what takes the recommendation, can be changed in
          the settings.
        </p>
      </DialogSheet>
    </Dialog>
  );
}

/** Every key, sorted by where it works. */
function KeyLists() {
  const { settings } = usePigeon().state;
  return (
    <div className="columns-2 gap-x-9 small:columns-1">
      {sheet(settings).map(({ title, rows }) => (
        <section
          key={title}
          aria-label={title}
          className="mb-4 break-inside-avoid"
        >
          <h3 className="text-small font-bold text-muted-foreground">
            {title}
          </h3>
          <dl>
            {rows.map(({ keys, does }) => (
              <div
                key={does}
                className="grid break-inside-avoid grid-cols-[9.25rem_minmax(0,1fr)] items-start gap-x-3 py-1 narrow:grid-cols-1"
              >
                <dt className="flex flex-wrap gap-1.5 pt-px">
                  <span className="sr-only">{spoken(keys)}</span>
                  {keys.map(key => (
                    <Key key={key.join()} caps={key} />
                  ))}
                </dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
