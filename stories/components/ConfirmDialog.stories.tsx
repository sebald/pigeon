import { useEffect, useRef } from 'react';

import preview from '../../.storybook/preview';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { Alone, Do, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Messages and dialogs/Confirmation',
  component: ConfirmDialog,
});

function Play() {
  const { pigeon } = usePigeon();
  useEffect(
    () =>
      pigeon.dispatch({
        type: 'show',
        view: { kind: 'confirm', option: 'yes' },
      }),
    [pigeon],
  );
  return <ConfirmDialog />;
}
/** Press ⌘ Return without ⇧ to see what it says. */
export const BeforeMerging = meta.story({
  name: 'Before merging',
  render: () => (
    <Alone scene="pull-request" open={41}>
      <Play />
    </Alone>
  ),
});

function MergePlay() {
  const { pigeon } = usePigeon();
  const show = (refused?: { missing: string[]; count: number }) =>
    pigeon.dispatch({
      type: 'show',
      view: { kind: 'confirm', option: 'yes', refused },
    });
  const tries = useRef(0);
  return (
    <>
      <div className="grid h-dvh place-items-center">
        <Do onClick={() => show()}>Open the merge dialog</Do>
      </div>
      <div className="fixed bottom-10 left-1/2 z-60 -translate-x-1/2 bg-background">
        <Do onClick={() => show({ missing: ['⇧'], count: ++tries.current })}>
          A wrong try
        </Do>
      </div>
      <ConfirmDialog />
    </>
  );
}
/** ⌘ Return without ⇧ shakes the dialog, and it says what is missing. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Alone scene="pull-request" open={41}>
      <MergePlay />
    </Alone>
  ),
});
