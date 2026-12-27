import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Bridge } from "./bridge";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Empty } from "./components/Empty";
import { FullSize, type FullSizeHandle } from "./components/FullSize";
import { KeyPeek } from "./components/KeyPeek";
import { KeySheet } from "./components/KeySheet";
import { QuestionView } from "./components/QuestionView";
import { NotPickedUp } from "./components/NotPickedUp";
import { SettingsDialog } from "./components/SettingsDialog";
import { Sidebar, SidebarButton } from "./components/Sidebar";
import { StatusLine } from "./components/StatusLine";
import { Toaster } from "./components/Toaster";
import { PigeonContext } from "./context";
import { focusNote, focusPart, focusQuestion, rowElement } from "./focus";
import type { Pigeon } from "./pigeon";
import { isWaiting, openThread } from "./state";
import { glide } from "./glide";
import { useKeys } from "./use-keys";
import { useSwipe } from "./use-swipe";

type Props = { pigeon: Pigeon; picture: Bridge["picture"]; onSwipe: Bridge["onSwipe"] };

export function App({ pigeon, picture, onSwipe }: Props) {
  const state = useSyncExternalStore(pigeon.subscribe, pigeon.get);
  const now = useNow();
  const fullSize = useRef<FullSizeHandle>(null);

  const thread = openThread(state);
  const waiting = thread !== null && isWaiting(state, thread.number);
  const { sidebarOpen } = state.settings;

  useKeys(pigeon, fullSize);
  useSwipe(pigeon, onSwipe);

  const { focus } = state;
  const focused = useRef(0);
  // At once, so that the next key already finds the new place. And only once each.
  useLayoutEffect(() => {
    if (focus.count === focused.current) return;
    focused.current = focus.count;
    if (focus.place === "list") rowElement()?.focus();
    else if (focus.place === "part") focusPart();
    else if (focus.place === "note") focusNote();
    else focusQuestion();
  }, [focus]);

  // Another question came by itself and took what had the focus away. In a dialog or on "Undo" it stays.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) focusQuestion();
  }, [thread?.number, waiting]);

  // A question that opens by itself is seen coming.
  const { brought } = state;
  useLayoutEffect(() => {
    if (brought) glide([...document.querySelectorAll("main [data-page], main [data-footer]")]);
  }, [brought]);

  const until = Math.min(...state.toasts.map((toast) => toast.until));
  useEffect(() => {
    if (until === Infinity) return;
    const timer = setTimeout(() => pigeon.dispatch({ type: "tick", now: Date.now() }), until - Date.now() + 10);
    return () => clearTimeout(timer);
  }, [until, pigeon]);

  if (!state.inbox) {
    // Usually for a moment. If the questions can't be read, this says why.
    return (
      <PigeonContext value={{ pigeon, state, picture, now }}>
        <Toaster />
        <Announcer said={state.said} />
      </PigeonContext>
    );
  }

  return (
    <PigeonContext value={{ pigeon, state, picture, now }}>
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 h-5" />
      <div className="relative h-dvh overflow-clip bg-background narrow:h-auto narrow:overflow-visible">
        <SidebarButton />
        <Sidebar />
        <main
          data-list-open={sidebarOpen || undefined}
          className="question relative flex min-h-0 min-w-0 flex-col overflow-y-auto bg-background wide:h-full narrow:min-h-dvh narrow:overflow-visible"
        >
          <StatusLine thread={thread} waiting={waiting} />
          {thread === null ? (
            <Empty />
          ) : waiting ? (
            <QuestionView key={thread.number} thread={thread} />
          ) : (
            <NotPickedUp key={thread.number} thread={thread} />
          )}
        </main>
      </div>
      <Toaster />
      <FullSize ref={fullSize} />
      <ConfirmDialog />
      <KeyPeek />
      <KeySheet />
      <SettingsDialog />
      <Announcer said={state.said} />
    </PigeonContext>
  );
}

function Announcer({ said }: { said: { text: string; count: number } }) {
  return (
    <div role="status" aria-live="polite" className="sr-only">
      <p key={said.count}>{said.text}</p>
    </div>
  );
}

/** Waiting times move on without anything else happening. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
