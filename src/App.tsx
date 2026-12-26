import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Empty } from "./components/Empty";
import { FullSize, type FullSizeHandle } from "./components/FullSize";
import { MailView } from "./components/MailView";
import { NotPickedUp } from "./components/NotPickedUp";
import { Sidebar, SidebarButton } from "./components/Sidebar";
import { StatusLine } from "./components/StatusLine";
import { PigeonContext } from "./context";
import { focusNote, focusQuestion } from "./focus";
import { commandFor, type Command } from "./keys";
import type { Pigeon } from "./pigeon";
import { firstShot, fullSizeShots } from "./pictures";
import { isWaiting, MAIL, openThread } from "./state";
import { useSwipe } from "./use-swipe";

/** How far one press moves an enlarged picture. */
const MOVE = 80;

export function App({ pigeon, picture }: { pigeon: Pigeon; picture: (path: string) => string }) {
  const state = useSyncExternalStore(pigeon.subscribe, pigeon.get);
  const now = useNow();
  const fullSize = useRef<FullSizeHandle>(null);

  const thread = openThread(state);
  const waiting = thread !== null && isWaiting(state, thread.number);
  const { sidebarOpen } = state.settings;

  useKeys(pigeon, fullSize);
  useSwipe(
    () => pigeon.get().view.kind !== "mail",
    (direction) => pigeon.setSidebar(direction === "right"),
  );

  useEffect(() => {
    if (state.focus > 0) focusQuestion();
  }, [state.focus]);

  const until = state.status?.until;
  useEffect(() => {
    if (until === undefined) return;
    const timer = setTimeout(() => pigeon.dispatch({ type: "tick", now: Date.now() }), until - Date.now() + 10);
    return () => clearTimeout(timer);
  }, [until, pigeon]);

  if (!state.inbox) return <Announcer said={state.said} />;

  return (
    <PigeonContext value={{ pigeon, state, picture, now }}>
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 h-5" />
      <div
        className={
          sidebarOpen
            ? "relative grid h-dvh grid-cols-[19.75rem_minmax(0,1fr)] small:grid-cols-[15.625rem_minmax(0,1fr)] narrow:block narrow:h-auto"
            : "relative grid h-dvh grid-cols-[minmax(0,1fr)] narrow:block narrow:h-auto"
        }
      >
        <SidebarButton />
        {sidebarOpen && <Sidebar />}
        <main className="relative flex min-h-0 min-w-0 flex-col overflow-y-auto bg-background narrow:min-h-dvh narrow:overflow-visible">
          <StatusLine thread={thread} waiting={waiting} />
          {thread === null ? (
            <Empty />
          ) : waiting ? (
            <MailView key={thread.number} thread={thread} />
          ) : (
            <NotPickedUp key={thread.number} thread={thread} />
          )}
        </main>
      </div>
      {thread && state.view.kind === "full" && (
        <FullSize ref={fullSize} thread={thread} shot={state.view.shot} from={state.view.from} />
      )}
      {thread && state.view.kind === "confirm" && <ConfirmDialog thread={thread} option={state.view.option} />}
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

function useKeys(pigeon: Pigeon, fullSize: React.RefObject<FullSizeHandle | null>) {
  useEffect(() => {
    /** false: nothing to do here, the browser may have the key. */
    function run(command: Command): boolean {
      const state = pigeon.get();
      const thread = openThread(state);
      const { view } = state;
      switch (command) {
        case "next":
        case "previous":
          pigeon.dispatch({ type: "step", by: command === "next" ? 1 : -1 });
          return true;
        case "take": {
          const recommended = thread?.mail.recommend?.option;
          if (!thread || !recommended || !isWaiting(state, thread.number)) return false;
          // In full size only for the picture one is looking at.
          const shown = view.kind === "full" ? fullSizeShots(thread.mail)[view.shot]?.option?.id : recommended;
          if (shown === recommended) pigeon.choose(recommended);
          return true;
        }
        case "full": {
          if (!thread || !isWaiting(state, thread.number)) return false;
          const shot = firstShot(thread.mail);
          if (shot < 0) return false;
          pigeon.dispatch({ type: "show", view: { kind: "full", shot, from: "mail" } });
          return true;
        }
        case "left":
        case "right": {
          if (!thread || view.kind !== "full") return false;
          const count = fullSizeShots(thread.mail).length;
          const shot = (view.shot + (command === "right" ? 1 : count - 1)) % count;
          pigeon.dispatch({ type: "show", view: { ...view, shot } });
          return true;
        }
        case "moveUp":
        case "moveDown":
          fullSize.current?.move(0, command === "moveUp" ? MOVE : -MOVE);
          return true;
        case "moveLeft":
        case "moveRight":
          fullSize.current?.move(command === "moveLeft" ? MOVE : -MOVE, 0);
          return true;
        case "note":
          return focusNote();
        case "leave":
          focusQuestion();
          return true;
        case "send":
          pigeon.send(null);
          return true;
        case "undo":
          pigeon.undo();
          return true;
        case "sidebar":
          pigeon.setSidebar(!state.settings.sidebarOpen);
          return true;
        case "close":
          pigeon.dispatch({ type: "show", view: MAIL });
          return true;
        case "confirm":
          if (view.kind === "confirm") pigeon.send(view.option);
          return true;
        case "nothing":
          return true;
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      const state = pigeon.get();
      const thread = openThread(state);
      const target = event.target instanceof Element ? event.target : null;
      const control = target?.closest("button, a, summary, video");
      const typing = target?.closest("textarea, input") != null;
      const command = commandFor(event, {
        where: state.view.kind === "mail" && typing ? "note" : state.view.kind,
        letterKeys: state.settings.letterKeys,
        focused: control ? (control.hasAttribute("data-confirm") ? "confirm" : "control") : null,
        options: thread && isWaiting(state, thread.number) ? thread.mail.options : [],
      });
      if (command === null) return;
      if (typeof command === "object") pigeon.choose(command.option);
      else if (!run(command)) return;
      event.preventDefault();
    }

    // Before the dialogs' own handling, so that every key is decided in one place.
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [pigeon, fullSize]);
}
