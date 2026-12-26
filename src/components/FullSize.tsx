import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePigeon } from "../context";
import { questionElement } from "../focus";
import { ariaKeys, hint } from "../keys";
import { fullSizeShots, type Size } from "../pictures";
import { MAIL } from "../state";
import type { Thread } from "../types.gen";
import { fitted, move, place, zoomBy, zoomStep, type Point, type Zoom } from "../zoom";
import { AnswerButton } from "./AnswerButton";
import { Key } from "./Key";

export type FullSizeHandle = { move(dx: number, dy: number): void };

type Props = { ref: Ref<FullSizeHandle>; thread: Thread; shot: number; from: "mail" | "picture" };

export function FullSize({ ref, thread, shot, from }: Props) {
  const { pigeon, picture } = usePigeon();
  const { mail } = thread;
  const shots = fullSizeShots(mail);
  const shown = shots[shot];

  // Stays the same when the picture changes, so the same spot can be compared.
  const [zoom, setZoom] = useState<Zoom>(fitted);
  const [stage, setStage] = useState<Size>({ width: innerWidth, height: innerHeight - 58 });
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const media = shown?.media;

  useImperativeHandle(ref, () => ({ move: (dx, dy) => media && setZoom((z) => move(z, dx, dy, media, stage)) }), [media, stage]);

  useLayoutEffect(() => {
    if (!area) return;
    const measure = () => setStage({ width: area.clientWidth, height: area.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);

  usePinchAndScroll(area, (change) => media && setZoom((z) => change(z, media, stage)));

  if (!shown || !media) return null;
  const at = place(zoom, media, stage);
  const show = (view: number) => pigeon.dispatch({ type: "show", view: { kind: "full", shot: view, from } });
  const push = (dx: number, dy: number) => setZoom(move(zoom, dx, dy, media, stage));

  return (
    <Dialog open>
      <DialogContent
        ref={popup}
        initialFocus={popup}
        finalFocus={() => {
          const button = from === "picture" && document.querySelector<HTMLElement>(`[data-shot="${shot}"]`);
          return (pigeon.get().selected === thread.number && button) || questionElement();
        }}
        className="grid grid-rows-[minmax(0,1fr)_auto]"
      >
        <div
          ref={setArea}
          className={`relative touch-none overflow-hidden ${at.movable ? "cursor-grab active:cursor-grabbing" : ""}`}
          onPointerDown={(event) => event.button === 0 && event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={(event) =>
            event.currentTarget.hasPointerCapture(event.pointerId) && push(event.movementX, event.movementY)
          }
        >
          <img
            src={picture(media.path)}
            alt={media.alt}
            draggable={false}
            style={{ left: at.left, top: at.top, width: at.width, height: at.height }}
            className={`absolute max-w-none select-none ${at.scale > 1 ? "[image-rendering:pixelated]" : ""}`}
          />
        </div>
        <Button
          // The focus line stays on the button, because the picture can have any colour.
          className="absolute top-3.5 right-3.5 -outline-offset-4"
          aria-keyshortcuts={ariaKeys("close", true)}
          onClick={() => pigeon.dispatch({ type: "show", view: MAIL })}
        >
          Close
          <Key always>{hint("close", true)}</Key>
        </Button>
        <div className="flex min-h-[58px] flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-2">
          {shots.length > 1 && (
            <Group label="Pictures">
              {shots.map(({ label }, i) => (
                <Button key={i} variant="ghost" aria-pressed={i === shot} onClick={() => show(i)}>
                  {label}
                </Button>
              ))}
            </Group>
          )}
          <Group label="Zoom">
            <Button variant="ghost" aria-label="Zoom out" onClick={() => setZoom(zoomStep(zoom, -1, media, stage))}>
              −
            </Button>
            <output aria-label="Zoom" className="min-w-[4.5rem] text-center font-semibold">
              {Math.round(at.scale * 100)}%
            </output>
            <Button variant="ghost" aria-label="Zoom in" onClick={() => setZoom(zoomStep(zoom, 1, media, stage))}>
              +
            </Button>
            <Button variant="ghost" onClick={() => setZoom(fitted)}>
              Fit
            </Button>
          </Group>
          {at.movable && (
            <Group label="Move the picture">
              <Mover label="left" sign="←" keys={ariaKeys("moveLeft", true)} onClick={() => push(stage.width / 4, 0)} />
              <Mover label="up" sign="↑" keys="ArrowUp" onClick={() => push(0, stage.height / 4)} />
              <Mover label="down" sign="↓" keys="ArrowDown" onClick={() => push(0, -stage.height / 4)} />
              <Mover label="right" sign="→" keys={ariaKeys("moveRight", true)} onClick={() => push(-stage.width / 4, 0)} />
            </Group>
          )}
          <DialogTitle className="ml-auto text-muted-foreground">{mail.question}</DialogTitle>
          {shown.option && <AnswerButton option={shown.option} recommended={shown.option.id === mail.recommend?.option} />}
        </div>
        <p aria-live="polite" className="sr-only">
          {shown.label}
        </p>
      </DialogContent>
    </Dialog>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center rounded-[14px] bg-secondary p-[3px]">
      {children}
    </div>
  );
}

function Mover({ label, sign, keys, onClick }: { label: string; sign: string; keys?: string; onClick: () => void }) {
  return (
    <Button variant="ghost" className="px-2.5 small:px-2" aria-label={`Move ${label}`} aria-keyshortcuts={keys} onClick={onClick}>
      {sign}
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
