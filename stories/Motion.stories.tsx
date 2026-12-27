import { useRef, useState, type ReactNode } from "react";
import preview from "../.storybook/preview";
import { ConfirmDialog } from "../src/components/ConfirmDialog";
import { Empty } from "../src/components/Empty";
import { Parts } from "../src/components/Parts";
import { Rows } from "../src/components/Rows";
import { Sidebar } from "../src/components/Sidebar";
import { Toaster } from "../src/components/Toaster";
import { Segmented } from "../src/components/ui/segmented";
import { Switch } from "../src/components/ui/switch";
import { Button } from "../src/components/ui/button";
import { Key } from "../src/components/Key";
import { PigeonContext } from "../src/context";
import { draftOf, type Toast } from "../src/state";
import { Actions, Alone, Do, useThread, usePigeon, Whole } from "./Playground";

const meta = preview.meta({ title: "Motion" });

/** Pressed in like a key, the toast is thrown, the row closes. Undo brings it all back. */
export const AnswerAQuestion = meta.story({
  render: () => (
    <Whole
      scene="inbox"
      actions={({ pigeon, hooks, again }) => (
        <>
          <Do
            onClick={() => {
              const { selected, inbox } = pigeon.get();
              const thread = inbox!.waiting.find(({ number }) => number === selected);
              if (thread) pigeon.send(thread.question.options.at(-1)?.id ?? null);
            }}
          >
            Answer
          </Do>
          <Do onClick={() => pigeon.undo()}>Undo</Do>
          <Do onClick={() => hooks.arrive()}>New question</Do>
          <Do onClick={() => hooks.arrive(true)}>New and blocked</Do>
          <Do onClick={again}>All questions back</Do>
        </>
      )}
    />
  ),
});

function ToastPlay() {
  const { state, pigeon, picture, now } = usePigeon();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const id = useRef(0);
  const all = state.inbox!.waiting;
  const add = (kind: "sent" | "picture" | "info") =>
    setToasts((before) => {
      const base = { id: ++id.current, until: Infinity };
      if (kind === "info") return [...before, { ...base, kind, text: "Copied" }];
      const thread = all.find(({ question }) => question.visual === (kind === "picture"))!;
      const media = kind === "picture" ? (thread.question.options[2]?.media ?? null) : null;
      return [...before, { ...base, kind: "sent", thread, note: "", draft: { ticked: [], parts: [], open: 0 }, picture: media, text: 'Sent "Use B"' }];
    });
  return (
    <div className="grid h-dvh place-items-center">
      <Actions className="max-w-[34rem] justify-center">
        <Do onClick={() => add("picture")}>Throw a toast</Do>
        <Do onClick={() => add("sent")}>Without a picture</Do>
        <Do onClick={() => add("info")}>Only a message</Do>
        <Do onClick={() => [0, 350, 700].forEach((wait) => setTimeout(() => add("picture"), wait))}>Three in a row</Do>
        <Do onClick={() => (["info", "sent", "picture"] as const).forEach((kind, i) => setTimeout(() => add(kind), i * 500))}>Three of different widths</Do>
        <Do onClick={() => setToasts((before) => before.slice(1))}>Oldest out</Do>
        <Do onClick={() => setToasts((before) => before.slice(0, -1))}>Newest out</Do>
        <Do onClick={() => setToasts([])}>All out</Do>
      </Actions>
      <PigeonContext value={{ pigeon: { ...pigeon, undo: (number) => setToasts((before) => before.filter((toast) => toast.kind !== "sent" || toast.thread.number !== number)), dispatch: (action) => (action.type === "closeToast" ? setToasts((before) => before.filter(({ id }) => id !== action.id)) : pigeon.dispatch(action)) }, state: { ...state, toasts }, picture, now }}>
        <Toaster />
      </PigeonContext>
    </div>
  );
}
/** Thrown up from below with real gravity, opens when it lands, slides out to the right. Point at a stack to fan it out. */
export const Toasts = meta.story({ render: () => <Alone scene="inbox"><ToastPlay /></Alone> });

/** Here they only go down, nothing is sent. */
function Unsent({ children }: { children: ReactNode }) {
  const context = usePigeon();
  return <PigeonContext value={{ ...context, pigeon: { ...context.pigeon, choose() {} } }}>{children}</PigeonContext>;
}
/** Hold one down. On the keyboard: Tab to it and hold Space. */
export const Press = meta.story({
  render: () => (
    <Alone scene="kinds" open={71}>
      <div className="grid h-dvh content-center justify-items-center gap-8 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="default">Use B <Key caps={["⌘", "↵"]} /></Button>
          <Button>Keep today's <Key caps={["T"]} /></Button>
          <Button variant="ghost">Fit</Button>
        </div>
        <Unsent><OptionRows of={71} /></Unsent>
      </div>
    </Alone>
  ),
});

function OptionRows({ of }: { of: number }) {
  const { state } = usePigeon();
  const thread = useThread(of);
  if (!thread) return <p>Sent.</p>;
  const { options, recommend, several } = thread.question;
  return (
    <Rows
      label={thread.question.title}
      options={options}
      recommended={recommend?.option ?? null}
      meant={null}
      ticked={several ? draftOf(state, thread).ticked : undefined}
    />
  );
}
/** The tick is drawn. A to D on the keyboard work too. */
export const TickSeveral = meta.story({
  render: () => <Alone scene="kinds" open={72}><div className="grid h-dvh content-center justify-items-center p-6"><OptionRows of={72} /></div></Alone>,
});

function PartsPlay() {
  const thread = useThread(75);
  if (!thread) return <p>Sent.</p>;
  return <div className="w-full max-w-[47.5rem]"><Parts thread={thread} meant={null} /></div>;
}
/** Answer one part after the other: it is kept in its step, the marker slides on and the next part comes from the right. "Change" comes from the left. */
export const GroupedQuestions = meta.story({
  render: () => <Alone scene="kinds" open={75}><div className="grid justify-items-center p-10"><PartsPlay /></div></Alone>,
});

function MergePlay() {
  const { pigeon } = usePigeon();
  const show = (refused?: { missing: string[]; count: number }) =>
    pigeon.dispatch({ type: "show", view: { kind: "confirm", option: "yes", refused } });
  const tries = useRef(0);
  return (
    <>
      <div className="grid h-dvh place-items-center">
        <Do onClick={() => show()}>Open the merge dialog</Do>
      </div>
      <div className="fixed bottom-10 left-1/2 z-60 -translate-x-1/2 bg-background">
        <Do onClick={() => show({ missing: ["⇧"], count: ++tries.current })}>A wrong try</Do>
      </div>
      <ConfirmDialog />
    </>
  );
}
/** ⌘ Return without ⇧ pushes the dialog, and it says what is missing. */
export const MergeDialog = meta.story({ render: () => <Alone scene="pull-request" open={41}><MergePlay /></Alone> });

function ListPlay({ arrive, withdraw }: { arrive: (blocked?: boolean) => void; withdraw: (number: number) => void }) {
  const { state } = usePigeon();
  const waiting = state.inbox!.waiting;
  const newest = waiting.map(({ number }) => number).filter((number) => number >= 99).sort().at(-1);
  return (
    <div className="flex h-dvh">
      <div className="h-full w-(--list-width) [&>nav]:h-full"><Sidebar /></div>
      <Actions className="content-center justify-center p-10">
        <Do onClick={() => arrive()}>New at the end</Do>
        <Do onClick={() => arrive(true)}>New and blocked, on top</Do>
        {newest && <Do onClick={() => withdraw(newest)}>Take the newest away</Do>}
        <Do onClick={() => waiting[1] && withdraw(waiting[1].number)}>Take the second one away</Do>
      </Actions>
    </div>
  );
}
/** Rows glide in from the right, and the gap closes when one leaves. */
export const TheList = meta.story({ render: () => <Alone scene="inbox">{(hooks) => <ListPlay arrive={hooks.arrive} withdraw={hooks.withdraw} />}</Alone> });

function PigeonPlay() {
  const { state, ...shared } = usePigeon();
  const [popsUp, setPopsUp] = useState(true);
  const [here, setHere] = useState(true);
  return (
    <div className="relative flex h-dvh flex-col">
      <PigeonContext value={{ ...shared, state: { ...state, settings: { ...state.settings, pigeonPopsUp: popsUp } } }}>{here && <Empty />}</PigeonContext>
      <div className="absolute top-3 right-3 z-20 flex gap-2"><Do onClick={() => { setPopsUp(!popsUp); setHere(true); }}>{popsUp ? "Without motion" : "With motion"}</Do><Do onClick={() => setHere(!here)}>{here ? "Duck" : "Look out"}</Do></div>
    </div>
  );
}
/** It pops up from below, its heavy head swings after it, and ducks when a question comes. */
export const ThePigeon = meta.story({ render: () => <Alone scene="empty"><PigeonPlay /></Alone> });

function SettingsPlay() {
  const [theme, setTheme] = useState("system");
  const [on, setOn] = useState(true);
  return (
    <div className="grid h-dvh content-center justify-items-center gap-6">
      <p id="theme" className="font-semibold">Theme</p>
      <Segmented value={theme} onChange={setTheme} aria-labelledby="theme" aria-describedby="theme" choices={["light", "dark", "system"].map((value) => ({ value, label: value }))} />
      <p id="letters" className="font-semibold">Letters answer</p>
      <Switch checked={on} onChange={setOn} aria-labelledby="letters" aria-describedby="letters" />
    </div>
  );
}
/** The violet selection slides over and gets a bit longer on the way. */
export const SettingsControls = meta.story({ render: () => <SettingsPlay /> });
