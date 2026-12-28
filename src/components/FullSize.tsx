import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { CloseButton, Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePigeon } from "../context";
import { rowElement, useFocusBack } from "../focus";
import { ariaKeys, caps, type Command } from "../keys";
import { shots as shotsOf, type Size } from "../pictures";
import { isWaiting, QUESTION, openThread, type View } from "../state";
import type { Thread } from "../types.gen";
import { useFlight } from "../use-flight";
import { useLast } from "../use-last";
import { fitted, move, place, zoomBy, zoomStep, type Point, type Zoom } from "../zoom";
import { FullSizeAnswers } from "./FullSizeAnswers";
import { MinusIcon, PlusIcon } from "./Icons";
import { Key } from "./Key";
import { Player, type PlayerHandle } from "./Video";

export type FullSizeHandle = { move(dx: number, dy: number): void; /** false: it is a picture. */ playOrPause(): boolean };

/** A press that goes less far is a click. */
const CLICK_PX = 4;

type Full = Extract<View, { kind: "full" }>;

export function FullSize({ ref }: { ref: Ref<FullSizeHandle> }) {
  const { state } = usePigeon();
  const open = state.view.kind === "full" ? state.view : null;
  const thread = useLast(open && openThread(state));
  const view = useLast<Full>(open);
  const popup = useRef<HTMLDivElement>(null);
  useFocusBack(open !== null, (opener) => {
    if (state.selected !== thread?.number) return null;
    if (view?.from === "list") return rowElement();
    if (view?.from === "opener") return opener;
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
  const shots = shotsOf(question);
  const shown = shots[view.shot];

  // Stays the same when the picture changes, so the same spot can be compared.
  const [zoom, setZoom] = useState<Zoom>(fitted);
  const [measured, setStage] = useState<Size | null>(null);
  const stage = measured ?? { width: innerWidth, height: innerHeight - 58 };
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  const moving = useRef<HTMLElement>(null);
  const player = useRef<PlayerHandle>(null);
  const [controls, setControls] = useState<HTMLElement | null>(null);
  const pressed = useRef<Point>(null);
  const media = shown?.media;
  const src = media && picture(media.path);
  const best = shown?.option != null && shown.option.id === question.recommend?.option;

  useImperativeHandle(ref, () => ({
    move: (dx, dy) => media && setZoom((z) => move(z, dx, dy, media, stage)),
    playOrPause() {
      player.current?.playOrPause();
      return player.current !== null;
    },
  }));

  useLayoutEffect(() => {
    if (!area) return;
    const measure = () => setStage({ width: area.clientWidth, height: area.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);

  usePinchAndScroll(area, (change) => media && setZoom((z) => change(z, media, stage)));
  useFlight(moving, { open, shot: view.shot, src, ready: measured !== null });

  if (!shown || !media || !src) return null;
  const at = place(zoom, media, stage);
  const film = media.kind === "video";
  const look = {
    style: { left: at.left, top: at.top, width: at.width, height: at.height },
    className: `absolute max-w-none origin-top-left select-none ${at.scale > 1 ? "[image-rendering:pixelated]" : ""}`,
  };
  const show = (shot: number) => pigeon.dispatch({ type: "show", view: { ...view, shot } });
  const push = (dx: number, dy: number) => setZoom(move(zoom, dx, dy, media, stage));

  return (
    <>
      <div className="fades absolute inset-0 bg-background" />
      <div
        ref={setArea}
        className={`relative touch-none overflow-hidden data-flying:overflow-visible ${at.movable ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(event) => {
          // "Try again" lies in here.
          if (event.button !== 0 || (event.target as Element).closest("button")) return;
          pressed.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={({ clientX, clientY }) => {
          const from = pressed.current;
          pressed.current = null;
          // Otherwise it was moved.
          if (!from || Math.hypot(clientX - from.x, clientY - from.y) >= CLICK_PX) return;
          if (view.answers) pigeon.dispatch({ type: "show", view: { ...view, answers: false } });
          else player.current?.playOrPause();
        }}
        onPointerMove={(event) =>
          event.currentTarget.hasPointerCapture(event.pointerId) && push(event.movementX, event.movementY)
        }
      >
        {film ? (
          <Player key={`${view.shot} ${src}`} ref={player} src={src} alt={media.alt} shot={view.shot} open={open} frame={moving as Ref<HTMLDivElement>} controls={controls} {...look} />
        ) : (
          <img ref={moving as Ref<HTMLImageElement>} src={src} alt={media.alt} draggable={false} {...look} />
        )}
      </div>
      <CloseButton
        // The focus line stays on the button, because the picture can have any colour.
        className="fades absolute top-3.5 right-3.5 -outline-offset-4"
        aria-keyshortcuts={ariaKeys("close", settings)}
        onClick={() => pigeon.dispatch({ type: "show", view: QUESTION })}
      />
      <div
        className="relative isolate flex min-h-[58px] flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-2"
        // The list stays below the x, which grows with the text, unless the window is very low.
        style={{ "--room": `max(${stage.height}px - 3.625rem, ${Math.min(stage.height - 8, 240)}px)` } as CSSProperties}
      >
        <div className="fades absolute inset-0 -z-10 bg-background" />
        {shots.length > 1 && (
          <Group label={shots.some((shot) => shot.media.kind === "video") ? "Pictures and videos" : "Pictures"}>
            <Key caps={caps("left", settings)} className="mx-1.5" />
            {shots.map(({ label, option }, i) => {
              const recommended = option !== null && option.id === question.recommend?.option;
              return (
                <Button
                  key={i}
                  variant="ghost"
                  aria-pressed={i === view.shot}
                  title={recommended ? "Recommended" : undefined}
                  className={recommended ? "text-recommend not-aria-pressed:hover:bg-recommend-soft not-aria-pressed:active:bg-recommend-soft aria-pressed:bg-recommend-shown aria-pressed:text-on-recommend-shown" : ""}
                  onClick={() => show(i)}
                >
                  {label}
                  {recommended && <span className="sr-only">Recommended</span>}
                </Button>
              );
            })}
            <Key caps={caps("right", settings)} className="mx-1.5" />
          </Group>
        )}
        {film && <Group label="Video" ref={setControls} />}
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
          <Group label={film ? "Move the video" : "Move the picture"}>
            <Mover label="left" of="moveLeft" onClick={() => push(stage.width / 4, 0)} />
            <Mover label="up" of="moveUp" onClick={() => push(0, stage.height / 4)} />
            <Mover label="down" of="moveDown" onClick={() => push(0, -stage.height / 4)} />
            <Mover label="right" of="moveRight" onClick={() => push(-stage.width / 4, 0)} />
          </Group>
        )}
        {/* Never takes room from the picture: it is only there where some is left, and two small lines are as high as a button. */}
        <DialogTitle className="sr-only">{question.title}</DialogTitle>
        <div aria-hidden className="fades @container -ml-3.5 flex min-w-0 flex-[1_1_0] justify-end text-small leading-[1.4] text-muted-foreground">
          {/* Not aligned right: Chrome puts the … outside then, where it is cut off. */}
          <span className="ml-3.5 hidden wrap-anywhere @min-[8rem]:line-clamp-2">{question.title}</span>
        </div>
        {isWaiting(state, thread.number) && <FullSizeAnswers thread={thread} view={view} />}
      </div>
      <p aria-live="polite" className="sr-only">
        {film && shown.option ? `${shown.label}, video` : shown.label}
        {best && ", recommended"}
      </p>
    </>
  );
}

function Group({ label, children, ref }: { label: string; children?: React.ReactNode; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} role="group" aria-label={label} className="fades flex max-w-full shrink-0 empty:hidden flex-wrap items-center rounded-button bg-secondary p-[3px]">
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
