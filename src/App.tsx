import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import type { Bridge } from './bridge';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EarlierPage } from './components/Earlier';
import { Edge } from './components/Edge';
import { Empty } from './components/Empty';
import { Finished } from './components/Finished';
import { FullSize, type FullSizeHandle } from './components/FullSize';
import { KeySheet } from './components/KeySheet';
import { QuestionView } from './components/QuestionView';
import { RestartDialog } from './components/RestartDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar, SidebarButton } from './components/Sidebar';
import { StatusLine } from './components/StatusLine';
import { Toaster } from './components/Toaster';
import { Button } from './components/ui/button';
import { ClockContext, PigeonContext } from './context';
import { focusQuestion, useFocusWhereItBelongs } from './focus';
import { glide } from './glide';
import type { Pigeon } from './pigeon';
import { isWaiting, looksBack, openThread } from './state';
import { useKeys } from './use-keys';
import { useLooking } from './use-looking';
import { useSwipe } from './use-swipe';

type Props = {
  pigeon: Pigeon;
  picture: Bridge['picture'];
  onSwipe: Bridge['onSwipe'];
};

export function App({ pigeon, picture, onSwipe }: Props) {
  const state = useSyncExternalStore(pigeon.subscribe, pigeon.get);
  const shared = useMemo(
    () => ({ pigeon, state, picture }),
    [pigeon, state, picture],
  );
  const [retrying, setRetrying] = useState(false);
  const fullSize = useRef<FullSizeHandle>(null);

  const thread = openThread(state);
  const waiting = thread !== null && isWaiting(state, thread.number);
  const looking = looksBack(state);
  const { sidebarOpen } = state.settings;

  useKeys(pigeon, fullSize);
  useSwipe(pigeon, onSwipe);
  useLooking(pigeon, state);

  useFocusWhereItBelongs(state.focus);

  // Another question came by itself and took what had the focus away. In a dialog or on "Undo" it stays.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) focusQuestion();
  }, [thread?.number, waiting, thread?.state, looking]);

  // A question that opens by itself is seen coming.
  const { brought } = state;
  useLayoutEffect(() => {
    if (brought)
      glide([
        ...document.querySelectorAll('main [data-page], main [data-footer]'),
      ]);
  }, [brought]);

  const until = Math.min(...state.toasts.map(toast => toast.until));
  useEffect(() => {
    if (until === Infinity) return;
    const timer = setTimeout(
      () => pigeon.dispatch({ type: 'tick', now: Date.now() }),
      until - Date.now() + 10,
    );
    return () => clearTimeout(timer);
  }, [until, pigeon]);

  if (!state.inbox) {
    // Usually for a moment. If the questions can't be read, this says why.
    return (
      <ClockProvider>
        <PigeonContext value={shared}>
          {state.loadProblem !== null && (
            <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 py-12 text-center">
              <div role="alert" className="max-w-[65ch]">
                <h1 className="font-heading text-dialog font-bold">
                  {"Can't read your questions"}
                </h1>
                <p className="mt-1 text-muted-foreground select-text">
                  {state.loadProblem}
                </p>
              </div>
              <Button
                disabled={retrying}
                onClick={async () => {
                  setRetrying(true);
                  await pigeon.retryLoad();
                  setRetrying(false);
                }}
              >
                {retrying ? 'Trying again…' : 'Try again'}
              </Button>
            </main>
          )}
          <Toaster />
          <Announcer said={state.said} />
        </PigeonContext>
      </ClockProvider>
    );
  }

  return (
    <ClockProvider>
      <PigeonContext value={shared}>
        <div data-tauri-drag-region className="fixed inset-x-0 top-0 h-5" />
        <div className="relative h-dvh overflow-clip bg-background narrow:flex narrow:h-auto narrow:min-h-dvh narrow:flex-col narrow:overflow-visible">
          <SidebarButton />
          <Sidebar />
          <main
            data-list-open={sidebarOpen || undefined}
            // In one column a question gets the whole window below the list, the empty inbox only what is left.
            className={`question scrolls relative flex min-h-0 min-w-0 flex-col overflow-y-auto bg-background narrow:overflow-visible wide:h-full ${thread ? 'narrow:min-h-dvh' : 'narrow:flex-1'}`}
          >
            <Edge side="top" />
            <StatusLine thread={thread} waiting={waiting} />
            {thread === null ? (
              <Empty />
            ) : looking ? (
              <EarlierPage
                key={thread.number}
                thread={thread}
                waiting={waiting}
              />
            ) : waiting ? (
              <QuestionView key={thread.number} thread={thread} />
            ) : (
              <Finished key={thread.number} thread={thread} />
            )}
            <Edge side="bottom" />
          </main>
        </div>
        <Toaster />
        <FullSize ref={fullSize} />
        <ConfirmDialog />
        <KeySheet />
        <SettingsDialog />
        <RestartDialog />
        <Announcer said={state.said} />
      </PigeonContext>
    </ClockProvider>
  );
}

function Announcer({ said }: { said: { text: string; count: number } }) {
  return (
    <div role="status" aria-live="polite" className="sr-only">
      <p key={said.count}>{said.text}</p>
    </div>
  );
}

/** Waiting times move on without re-rendering App or non-time consumers. */
function ClockProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return <ClockContext value={now}>{children}</ClockContext>;
}
