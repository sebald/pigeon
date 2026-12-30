import {
  use,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';

import { App } from '../src/App';
import type { FullSizeHandle } from '../src/components/FullSize';
import { ClockContext, PigeonContext, usePigeon } from '../src/context';
import { demo, type Demo, type Scene } from '../src/demo';
import { createStage } from '../src/departure';
import { useFocusWhereItBelongs } from '../src/focus';
import { createPigeon, type Pigeon } from '../src/pigeon';
import { useKeys } from '../src/use-keys';

export { usePigeon };

const still = { away: () => () => {}, back() {}, covered: () => false };

/** The real app with made-up questions. Each story gets its own. */
async function begin(scene: Scene, whole: boolean) {
  localStorage.setItem('sidebar', 'open');
  const bridge = demo(new URLSearchParams({ scene }));
  const hooks = (window as unknown as { pigeon: Demo }).pigeon;
  const pigeon = createPigeon(
    bridge,
    await bridge.settings(),
    whole ? createStage() : still,
  );
  await new Promise<void>(done => {
    const stop = pigeon.subscribe(() => pigeon.get().inbox && (stop(), done()));
  });
  return { pigeon, bridge, hooks };
}
type Begun = Awaited<ReturnType<typeof begin>>;

function useBegin(scene: Scene, whole: boolean) {
  const [round, setRound] = useState(0);
  const [begun, setBegun] = useState<Begun | null>(null);
  useEffect(() => {
    let here = true;
    void begin(scene, whole).then(next => here && setBegun(next));
    return () => {
      here = false;
      setBegun(null);
    };
  }, [scene, whole, round]);
  return [begun, () => setRound(round + 1)] as const;
}

/** The buttons that start something. They are not part of the app. */
export function Actions({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`flex flex-wrap gap-2 ${className}`}>{children}</div>;
}
export function Do({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="rounded-[8px] border border-dashed border-muted-foreground px-3 py-1.5 text-small font-semibold"
      // The focus stays where the app has it.
      onPointerDown={event => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

type WholeProps = {
  scene: Scene;
  actions?: (begun: {
    pigeon: Pigeon;
    hooks: Demo;
    again: () => void;
  }) => ReactNode;
};

export function Whole({ scene, actions }: WholeProps) {
  const [begun, again] = useBegin(scene, true);
  if (!begun) return null;
  return (
    <>
      <App
        pigeon={begun.pigeon}
        picture={begun.bridge.picture}
        onSwipe={begun.bridge.onSwipe}
      />
      {actions && (
        <Actions className="fixed top-2 right-3 z-40 bg-background">
          {actions({ ...begun, again })}
        </Actions>
      )}
    </>
  );
}

/** One part of the app alone, with the app's own state and keys around it. */
export function Alone({
  scene,
  open,
  children,
}: {
  scene: Scene;
  open?: number;
  children:
    | ReactNode
    | ((hooks: Demo, fullSize: RefObject<FullSizeHandle | null>) => ReactNode);
}) {
  const [begun, again] = useBegin(scene, false);
  const fullSize = useRef<FullSizeHandle>(null);
  if (!begun) return null;
  return (
    <Shared begun={begun} open={open} fullSize={fullSize}>
      {typeof children === 'function'
        ? // oxlint-disable-next-line react/refs -- the ref is only handed on, not read
          children(begun.hooks, fullSize)
        : children}
      {open !== undefined && (
        <Actions className="fixed top-3 right-3 z-20">
          <Do onClick={again}>Start again</Do>
        </Actions>
      )}
    </Shared>
  );
}

/** In a <main>, because that is where the focus and the arrow keys look. */
function Shared({
  begun: { pigeon, bridge },
  open,
  fullSize,
  children,
}: {
  begun: Begun;
  open?: number;
  fullSize: RefObject<FullSizeHandle | null>;
  children: ReactNode;
}) {
  const state = useSyncExternalStore(pigeon.subscribe, pigeon.get);
  useKeys(pigeon, fullSize);
  useFocusWhereItBelongs(state.focus);
  useEffect(() => {
    if (open !== undefined && pigeon.get().selected !== open)
      pigeon.dispatch({ type: 'select', number: open, place: 'question' });
  }, [pigeon, open]);
  // Once it was open it stays, also after an answer.
  const [ready, setReady] = useState(open === undefined);
  if (!ready && state.selected === open) setReady(true);
  if (!state.inbox || !ready) return null;
  return (
    // oxlint-disable-next-line react/purity -- a story, the time may be the one of the last render
    <ClockContext value={Date.now()}>
      <PigeonContext value={{ pigeon, state, picture: bridge.picture }}>
        <main className="contents">{children}</main>
      </PigeonContext>
    </ClockContext>
  );
}

export const useThread = (number: number) => {
  const { state } = use(PigeonContext)!;
  return state.inbox!.waiting.find(thread => thread.number === number) ?? null;
};
