import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePigeon } from "../context";
import { rowElement, useFocusBack } from "../focus";
import { ariaKeys, caps, type Command } from "../keys";
import { fullSizeShots, type Size } from "../pictures";
import { isWaiting, QUESTION, openThread, type View } from "../state";
import type { Thread } from "../types.gen";
import { useFlight } from "../use-flight";
import { useLast } from "../use-last";
import { fitted, move, place, zoomBy, zoomStep, type Point, type Zoom } from "../zoom";
import { AnswerButton } from "./AnswerButton";
import { MinusIcon, PlusIcon } from "./Icons";
import { Key } from "./Key";

export type FullSizeHandle = { move(dx: number, dy: number): void };

type Full = Extract<View, { kind: "full" }>;

export function FullSize({ ref }: { ref: Ref<FullSizeHandle> }) {
  const { state } = usePigeon();
  const open = state.view.kind === "full" ? state.view : null;
  const thread = useLast(open && openThread(state));
  const view = useLast<Full>(open);
  const popup = useRef<HTMLDivElement>(null);
  useFocusBack(open !== null, () => {
    if (state.selected !== thread?.number) return null;
    if (view?.from === "list") return rowElement();
    return view?.from === "picture" ? document.querySelector<HTMLElement>(`[data-shot="${view.shot}"]`) : null;
  });
  if (!thread || !view) return null;

  return (
    <Dialog open={open !== null}>
      <DialogContent
        ref={popup}
        initialFocus={popup}
        finalFocus={false}
        className="full grid grid-rows-[minmax(0,1fr)_auto]"
      >
        <Stage ref={ref} thread={thread} view={view} open={open !== null} />
      </DialogContent>
    </Dialog>
  );
}

function Stage({ ref, thread, view, open }: { ref: Ref<FullSizeHandle>; thread: Thread; view: Full; open: boolean }) {
  const { pigeon, picture, state } = usePigeon();
  const { settings } = state;
  const { question } = thread;
  const shots = fullSizeShots(question);
  const shown = shots[view.shot];

  // Stays the same when the picture changes, so the same spot can be compared.
  const [zoom, setZoom] = useState<Zoom>(fitted);
  const [measured, setStage] = useState<Size | null>(null);
  const stage = measured ?? { width: innerWidth, height: innerHeight - 58 };
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  const image = useRef<HTMLImageElement>(null);
  const media = shown?.media;

  useImperativeHandle(ref, () => ({ move: (dx, dy) => media && setZoom((z) => move(z, dx, dy, media, stage)) }));

  useLayoutEffect(() => {
    if (!area) return;
    const measure = () => setStage({ width: area.clientWidth, height: area.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);

  usePinchAndScroll(area, (change) => media && setZoom((z) => change(z, media, stage)));
  useFlight(image, { open, shot: view.shot, ready: measured !== null });

  if (!shown || !media) return null;
  const at = place(zoom, media, stage);
  const show = (shot: number) => pigeon.dispatch({ type: "show", view: { ...view, shot } });
  const push = (dx: number, dy: number) => setZoom(move(zoom, dx, dy, media, stage));

  return (
    <>
      <div className="fades absolute inset-0 bg-background" />
      <div
        ref={setArea}
        className={`relative touch-none overflow-hidden data-flying:overflow-visible ${at.movable ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(event) => event.button === 0 && event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={(event) =>
          event.currentTarget.hasPointerCapture(event.pointerId) && push(event.movementX, event.movementY)
        }
      >
        <img
          ref={image}
          src={picture(media.path)}
          alt={media.alt}
          draggable={false}
          style={{ left: at.left, top: at.top, width: at.width, height: at.height }}
          className={`absolute max-w-none origin-top-left select-none ${at.scale > 1 ? "[image-rendering:pixelated]" : ""}`}
        />
      </div>
      <Button
        // The focus line stays on the button, because the picture can have any colour.
        className="fades absolute top-3.5 right-3.5 -outline-offset-4"
        aria-keyshortcuts={ariaKeys("close", settings)}
        onClick={() => pigeon.dispatch({ type: "show", view: QUESTION })}
      >
        Close
        <Key caps={caps("close", settings)} />
      </Button>
      <div className="fades relative flex min-h-[58px] flex-wrap items-center gap-x-3.5 gap-y-2 bg-background px-4 py-2">
        {shots.length > 1 && (
          <Group label="Pictures">
            <Key caps={caps("left", settings)} className="mx-1.5" />
            {shots.map(({ label }, i) => (
              <Button key={i} variant="ghost" aria-pressed={i === view.shot} onClick={() => show(i)}>
                {label}
              </Button>
            ))}
            <Key caps={caps("right", settings)} className="mx-1.5" />
          </Group>
        )}
        <Group label="Zoom">
          <Button variant="ghost" aria-label="Zoom out" onClick={() => setZoom(zoomStep(zoom, -1, media, stage))}>
            <MinusIcon />
          </Button>
          <output aria-label="Zoom" className="min-w-[4.5rem] text-center font-semibold">
            {Math.round(at.scale * 100)}%
          </output>
          <Button variant="ghost" aria-label="Zoom in" onClick={() => setZoom(zoomStep(zoom, 1, media, stage))}>
            <PlusIcon />
          </Button>
          <Button variant="ghost" onClick={() => setZoom(fitted)}>
            Fit
          </Button>
        </Group>
        {at.movable && (
          <Group label="Move the picture">
            <Mover label="left" of="moveLeft" onClick={() => push(stage.width / 4, 0)} />
            <Mover label="up" of="moveUp" onClick={() => push(0, stage.height / 4)} />
            <Mover label="down" of="moveDown" onClick={() => push(0, -stage.height / 4)} />
            <Mover label="right" of="moveRight" onClick={() => push(-stage.width / 4, 0)} />
          </Group>
        )}
        <DialogTitle className="ml-auto text-muted-foreground">{question.title}</DialogTitle>
        {shown.option && isWaiting(state, thread.number) && <AnswerButton option={shown.option} recommended={shown.option.id === question.recommend?.option} meant />}
      </div>
      <p aria-live="polite" className="sr-only">
        {shown.label}
      </p>
    </>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center rounded-button bg-secondary p-[3px]">
      {children}
    </div>
  );
}

function Mover({ label, of, onClick }: { label: string; of: Command; onClick: () => void }) {
  const { settings } = usePigeon().state;
  return (
    <Button variant="ghost" className="px-1.5" aria-label={`Move ${label}`} aria-keyshortcuts={ariaKeys(of, settings)} onClick={onClick}>
      <Key caps={caps(of, settings)} />
    </Button>
  );
}

type Change = (zoom: Zoom, picture: Size, stage: Size) => Zoom;

/**
 * Two fingers move the picture, pinching zooms at the pointer. Chrome sends a
 * pinch as wheel events with ctrlKey, the Mac's WebKit as gesture events.
 */
function usePinchAndScroll(area: HTMLDivElement | null, apply: (change: Change) => void) {
  const latest = useRef(apply);
  latest.current = apply;

  useEffect(() => {
    if (!area) return;
    const pointIn = (event: { clientX: number; clientY: number }): Point => {
      const { left, top } = area.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const zoomAt = (factor: number, point: Point) =>
      latest.current((zoom, picture, stage) => zoomBy(zoom, factor, picture, stage, point));

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      if (event.ctrlKey) zoomAt(Math.exp(-event.deltaY / 100), pointIn(event));
      else latest.current((zoom, picture, stage) => move(zoom, -event.deltaX, -event.deltaY, picture, stage));
    }

    type Gesture = Event & { scale: number; clientX: number; clientY: number };
    let last = 1;
    function onGesture(event: Event) {
      event.preventDefault();
      const gesture = event as Gesture;
      if (event.type === "gesturechange") zoomAt(gesture.scale / last, pointIn(gesture));
      last = event.type === "gesturechange" ? gesture.scale : 1;
    }

    const gestures = ["gesturestart", "gesturechange", "gestureend"];
    area.addEventListener("wheel", onWheel, { passive: false });
    for (const name of gestures) area.addEventListener(name, onGesture);
    return () => {
      area.removeEventListener("wheel", onWheel);
      for (const name of gestures) area.removeEventListener(name, onGesture);
    };
  }, [area]);
}
