import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

import { PigeonContext, usePigeon } from '../context';
import { rowElement, useFocusBack } from '../focus';
import { ariaKeys, caps, type Command } from '../keys';
import { shots as shotsOf, type Size } from '../pictures';
import { openThread, type View } from '../state';
import { textsOf } from '../texts';
import type { Thread } from '../types.gen';
import { useFlight } from '../use-flight';
import { useLast } from '../use-last';
import {
  fitted,
  move,
  place,
  zoomBy,
  zoomStep,
  type Point,
  type Zoom,
} from '../zoom';
import { CloseFullSize, FullSizeBar, Group, Picker } from './FullSizeBar';
import { MinusIcon, PlusIcon } from './Icons';
import { LargeText } from './LargeText';
import { Player, type PlayerHandle } from './Video';

export type FullSizeHandle = {
  move(dx: number, dy: number): void;
  /** false: it is no video. */ playOrPause(): boolean;
};

/** A press that goes less far is a click. */
const CLICK_PX = 4;

type Full = Extract<View, { kind: 'full' }>;

export function FullSize({ ref }: { ref: Ref<FullSizeHandle> }) {
  const shared = usePigeon();
  const { state } = shared;
  const open = state.view.kind === 'full' ? state.view : null;
  // With the answer its question no longer waits. What can be answered stays as it was while it fades.
  const last = useLast(open && shared);
  const thread = useLast(open && openThread(state));
  const view = useLast<Full>(open);
  const popup = useRef<HTMLDivElement>(null);
  useFocusBack(open !== null, opener => {
    if (state.selected !== thread?.number) return null;
    if (view?.from === 'list') return rowElement();
    if (view?.from === 'opener') return opener;
    return view?.from === 'picture'
      ? document.querySelector<HTMLElement>(`[data-shot="${view.shot}"]`)
      : null;
  });
  if (!thread || !view || !last) return null;

  return (
    <Dialog open={open !== null}>
      <DialogContent
        ref={popup}
        initialFocus={popup}
        finalFocus={false}
        // What only fades answers nothing any more: a button in it would mean the next question.
        inert={open === null}
        className="full grid grid-rows-[minmax(0,1fr)_auto]"
      >
        <PigeonContext value={last}>
          {textsOf(thread.question).length > 0 ? (
            <LargeText ref={ref} thread={thread} view={view} />
          ) : (
            <Stage ref={ref} thread={thread} view={view} open={open !== null} />
          )}
        </PigeonContext>
      </DialogContent>
    </Dialog>
  );
}

function Stage({
  ref,
  thread,
  view,
  open,
}: {
  ref: Ref<FullSizeHandle>;
  thread: Thread;
  view: Full;
  open: boolean;
}) {
  const { pigeon, picture } = usePigeon();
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
  const last = useRef<Point>(null);
  const media = shown?.media;
  const src = media && picture(media.path);
  const best =
    shown?.option != null && shown.option.id === question.recommend?.option;

  useImperativeHandle(ref, () => ({
    move: (dx, dy) => media && setZoom(z => move(z, dx, dy, media, stage)),
    playOrPause() {
      player.current?.playOrPause();
      return player.current !== null;
    },
  }));

  useLayoutEffect(() => {
    if (!area) return;
    // oxlint-disable-next-line react/set-state-in-effect -- it can only be measured once it is there, and before it is painted
    setStage({ width: area.clientWidth, height: area.clientHeight });
    // The size it tells, not the one of right now: that can be another one for a moment, and nobody would tell when it is back.
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setStage({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);

  usePinchAndScroll(
    area,
    change => media && setZoom(z => change(z, media, stage)),
  );
  useFlight(moving, { open, shot: view.shot, src, ready: measured !== null });

  if (!shown || !media || !src) return null;
  const at = place(zoom, media, stage);
  const film = media.kind === 'video';
  const look = {
    style: { left: at.left, top: at.top, width: at.width, height: at.height },
    className: `absolute max-w-none origin-top-left select-none ${at.scale > 1 ? '[image-rendering:pixelated]' : ''}`,
  };
  const push = (dx: number, dy: number) =>
    setZoom(move(zoom, dx, dy, media, stage));

  return (
    <>
      <div className="fades absolute inset-0 bg-background" />
      <div
        ref={setArea}
        className={`relative touch-none overflow-hidden data-flying:overflow-visible ${at.movable ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={event => {
          const on = event.target as Element;
          // "Try again" lies in here. The bar below doesn't, but its events come here too: the player puts its controls there.
          if (
            event.button !== 0 ||
            on.closest('button') ||
            !event.currentTarget.contains(on)
          )
            return;
          pressed.current = { x: event.clientX, y: event.clientY };
          last.current = pressed.current;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={({ clientX, clientY }) => {
          const from = pressed.current;
          pressed.current = null;
          // Otherwise it was moved.
          if (
            !from ||
            Math.hypot(clientX - from.x, clientY - from.y) >= CLICK_PX
          )
            return;
          if (view.answers)
            pigeon.dispatch({
              type: 'show',
              view: { ...view, answers: false },
            });
          else player.current?.playOrPause();
        }}
        onPointerMove={({ currentTarget, pointerId, clientX, clientY }) => {
          if (!currentTarget.hasPointerCapture(pointerId)) return;
          // Not movementX: with the page zoomed it needn't be counted in the page's pixels.
          const { x, y } = last.current!;
          last.current = { x: clientX, y: clientY };
          push(clientX - x, clientY - y);
        }}
      >
        {film ? (
          <Player
            key={`${view.shot} ${src}`}
            ref={player}
            src={src}
            alt={media.alt}
            shot={view.shot}
            open={open}
            frame={moving as Ref<HTMLDivElement>}
            controls={controls}
            {...look}
          />
        ) : (
          <img
            ref={moving as Ref<HTMLImageElement>}
            src={src}
            alt={media.alt}
            draggable={false}
            {...look}
          />
        )}
      </div>
      <CloseFullSize />
      <FullSizeBar thread={thread} view={view} height={stage.height}>
        <Picker
          label={
            shots.some(shot => shot.media.kind === 'video')
              ? 'Pictures and videos'
              : 'Pictures'
          }
          thread={thread}
          view={view}
        />
        {film && <Group label="Video" ref={setControls} />}
        <Group label="Zoom">
          <Button
            variant="ghost"
            size="bar"
            aria-label="Zoom out"
            onClick={() => setZoom(zoomStep(zoom, -1, media, stage))}
          >
            <MinusIcon />
          </Button>
          <output
            aria-label="Zoom"
            className="min-w-[4.5rem] text-center font-semibold"
          >
            {Math.round(at.scale * 100)}%
          </output>
          <Button
            variant="ghost"
            size="bar"
            aria-label="Zoom in"
            onClick={() => setZoom(zoomStep(zoom, 1, media, stage))}
          >
            <PlusIcon />
          </Button>
          <Button variant="ghost" size="bar" onClick={() => setZoom(fitted)}>
            Fit
          </Button>
        </Group>
        {/* On the picture, so zooming never changes the bar. Its box is as high as the picture, and begins at the top of the window
            even if they need more: then they reach a little into the bar. Is less of the picture left than a finger is wide, there is nothing to move. */}
        {at.movable && stage.height >= 24 && (
          <div
            className="@container pointer-events-none absolute inset-x-4 grid content-end justify-items-start pb-2"
            style={{ top: -stage.height, minHeight: stage.height }}
          >
            {/* 40 rem: the list and these side by side. 15 rem: these and the x. Asked of the box, because @media doesn't know how large the text is. A video that can't be played has "Try again" there. */}
            <Group
              label={film ? 'Move the video' : 'Move the picture'}
              className="pointer-events-auto in-has-data-broken:invisible @max-[40rem]:in-has-[[data-all-answers][data-open]]:invisible @max-[15rem]:*:px-1.5!"
            >
              <Mover
                label="left"
                of="moveLeft"
                onClick={() => push(stage.width / 4, 0)}
              />
              <Mover
                label="up"
                of="moveUp"
                onClick={() => push(0, stage.height / 4)}
              />
              <Mover
                label="down"
                of="moveDown"
                onClick={() => push(0, -stage.height / 4)}
              />
              <Mover
                label="right"
                of="moveRight"
                onClick={() => push(-stage.width / 4, 0)}
              />
            </Group>
          </div>
        )}
      </FullSizeBar>
      <p aria-live="polite" className="sr-only">
        {film && shown.option ? `${shown.label}, video` : shown.label}
        {best && ', recommended'}
      </p>
    </>
  );
}

function Mover({
  label,
  of,
  onClick,
}: {
  label: string;
  of: Command;
  onClick: () => void;
}) {
  const { settings } = usePigeon().state;
  return (
    <Button
      variant="ghost"
      size="key"
      keys={caps(of, settings)}
      aria-label={`Move ${label}`}
      aria-keyshortcuts={ariaKeys(of, settings)}
      onClick={onClick}
    />
  );
}

type Change = (zoom: Zoom, picture: Size, stage: Size) => Zoom;

/**
 * Two fingers move the picture, pinching zooms at the pointer. Chrome sends a
 * pinch as wheel events with ctrlKey, the Mac's WebKit as gesture events.
 */
function usePinchAndScroll(
  area: HTMLDivElement | null,
  apply: (change: Change) => void,
) {
  const { pigeon } = usePigeon();
  const latest = useRef(apply);
  useLayoutEffect(() => {
    latest.current = apply;
  });

  useEffect(() => {
    if (!area) return;
    const pointIn = (event: { clientX: number; clientY: number }): Point => {
      const { left, top } = area.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const zoomAt = (factor: number, point: Point) =>
      latest.current((zoom, picture, stage) =>
        zoomBy(zoom, factor, picture, stage, point),
      );

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      if (event.ctrlKey) zoomAt(Math.exp(-event.deltaY / 100), pointIn(event));
      else {
        // WebKit counts in the window's points, the page in its own pixels.
        const size = pigeon.get().settings.zoom / 100;
        const [x, y] = [-event.deltaX / size, -event.deltaY / size];
        latest.current((zoom, picture, stage) =>
          move(zoom, x, y, picture, stage),
        );
      }
    }

    type Gesture = Event & { scale: number; clientX: number; clientY: number };
    let last = 1;
    function onGesture(event: Event) {
      event.preventDefault();
      const gesture = event as Gesture;
      if (event.type === 'gesturechange')
        zoomAt(gesture.scale / last, pointIn(gesture));
      last = event.type === 'gesturechange' ? gesture.scale : 1;
    }

    const gestures = ['gesturestart', 'gesturechange', 'gestureend'];
    area.addEventListener('wheel', onWheel, { passive: false });
    for (const name of gestures) area.addEventListener(name, onGesture);
    return () => {
      area.removeEventListener('wheel', onWheel);
      for (const name of gestures) area.removeEventListener(name, onGesture);
    };
  }, [area]);
}
