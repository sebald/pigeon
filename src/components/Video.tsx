import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type Ref,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

import { usePigeon } from '../context';
import { ariaKeys, caps } from '../keys';
import { lessMotion } from '../motion';
import { PlayIcon, SoundIcon } from './Icons';
import { Button } from './ui/button';
import { Toggle } from './ui/toggle';

const asleep = () => document.visibilityState === 'hidden';

/**
 * macOS puts the page to sleep while the window can't be seen, and a video that is just loading fails after ten seconds.
 * So it loads only when the window can be seen, and once more if it slept in between.
 * `control` is what one uses while the video is there. "Try again" takes its place, and its focus.
 */
function useVideo(src: string, control: RefObject<HTMLElement | null>) {
  const video = useRef<HTMLVideoElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(() => !asleep());
  const [broken, setBroken] = useState(false);
  /** The window was out of sight since it last began to load. */
  const slept = useRef(false);
  /** The one that goes away has the focus. */
  const focused = useRef(false);

  function load() {
    slept.current = asleep();
    focused.current =
      again.current !== null && document.activeElement === again.current;
    // A broken one isn't there any more. It comes back as a new one, which loads by itself.
    setBroken(false);
    video.current?.load();
  }

  useEffect(() => {
    function change() {
      if (asleep()) {
        slept.current = true;
        return;
      }
      setSeen(true);
      if (!video.current || video.current.error) load();
    }
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  useLayoutEffect(() => {
    if (focused.current) (broken ? again : control).current?.focus();
    focused.current = false;
  }, [broken, control]);

  function onError() {
    // Still asleep: it loads as soon as the window is back.
    if (asleep()) return;
    if (slept.current) return load();
    focused.current =
      control.current !== null && document.activeElement === control.current;
    setBroken(true);
  }

  return {
    video,
    again,
    broken,
    load,
    attributes: {
      ref: video,
      src: seen ? src : undefined,
      preload: 'auto',
      loop: true,
      playsInline: true,
      onError,
    } as const,
  };
}

type BrokenProps = { alt: string; onAgain: () => void } & Omit<
  ComponentProps<typeof Button>,
  'onClick'
>;

function Broken({ alt, onAgain, ...again }: BrokenProps) {
  return (
    <div
      role="group"
      aria-label={alt}
      className="m-auto flex flex-col items-center gap-3 p-4 text-center"
    >
      <p role="alert">This video can&apos;t be played.</p>
      <Button {...again} onClick={onAgain}>
        Try again
      </Button>
    </div>
  );
}

const PlaySign = ({ className = '' }: { className?: string }) => (
  <span
    data-sign
    className={`pointer-events-none absolute inset-0 grid place-items-center ${className}`}
  >
    <span className="grid size-14 place-items-center rounded-full bg-background text-foreground">
      <PlayIcon className="size-6" />
    </span>
  </span>
);

type Opener = ComponentProps<'button'> & {
  'data-stop'?: string;
  'data-shot'?: number;
};
type Props = {
  src: string;
  alt: string;
  style?: CSSProperties;
  opener: Opener;
};

/** In the question it is a button like a picture and never plays: it does that in full size. */
export function Video({ src, alt, style, opener }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const { again, broken, load, attributes } = useVideo(src, button);
  if (broken)
    return (
      <Broken
        ref={again}
        alt={alt}
        onAgain={load}
        data-stop={opener['data-stop']}
        data-shot={opener['data-shot']}
      />
    );
  return (
    <button ref={button} {...opener}>
      <span data-picture={src} className="relative" style={style}>
        <video
          {...attributes}
          muted
          aria-hidden
          tabIndex={-1}
          className="size-full"
        />
        <PlaySign />
      </span>
      <span className="sr-only">{alt}, video, play in full size</span>
    </button>
  );
}

/** One of an earlier question: it plays right there, with the browser's own controls. */
export function EarlierVideo({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const element = useRef<HTMLVideoElement>(null);
  const { video, again, broken, load, attributes } = useVideo(src, element);
  if (broken) return <Broken ref={again} alt={alt} onAgain={load} />;
  return (
    <video
      {...attributes}
      // oxlint-disable-next-line react/immutability -- both are refs, this is where they are set
      ref={there => void ((video.current = there), (element.current = there))}
      controls
      muted
      aria-label={alt}
      className={className}
    />
  );
}

export type PlayerHandle = { playOrPause(): void };

type PlayerProps = {
  src: string;
  alt: string;
  shot: number;
  open: boolean;
  style: CSSProperties;
  className: string;
  /** What moves when it opens and closes. */
  frame: Ref<HTMLDivElement>;
  /** Where its buttons go. */
  controls: HTMLElement | null;
  ref: Ref<PlayerHandle>;
};

const inQuestion = (shot: number) =>
  document.querySelector<HTMLVideoElement>(`[data-shot="${shot}"] video`);

/** Safari and the Mac's web view know the tracks, Chrome only what it has already played. */
type WithSound = HTMLVideoElement & {
  audioTracks?: { length: number };
  webkitAudioDecodedByteCount?: number;
};
const makesSound = (video: WithSound) =>
  (video.audioTracks?.length ?? video.webkitAudioDecodedByteCount ?? 0) > 0;

const spoken = (video: HTMLVideoElement) =>
  `${video.currentTime.toFixed(1)} of ${video.duration.toFixed(1)} seconds`;

/** In full size it plays by itself, without sound, and goes on where it was the last time. */
export function Player({
  src,
  alt,
  shot,
  open,
  style,
  className,
  frame,
  controls,
  ref,
}: PlayerProps) {
  const { settings } = usePigeon().state;
  const button = useRef<HTMLButtonElement>(null);
  const { video, again, broken, load, attributes } = useVideo(src, button);
  const still = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLInputElement>(null);
  const [paused, setPaused] = useState(lessMotion);
  const [length, setLength] = useState(0);
  const [hasSound, setHasSound] = useState(false);
  const [sound, setSound] = useState(false);

  // The web view may refuse to play. Then it is simply paused, and "Play" is there.
  const play = (element: HTMLVideoElement) =>
    void element.play().catch(() => setPaused(element.paused));

  function playOrPause() {
    const element = video.current;
    if (!element) return;
    setPaused(!paused);
    if (paused) play(element);
    else element.pause();
  }
  useImperativeHandle(ref, () => ({ playOrPause }));

  // Until it has loaded one sees the picture that is in the question, so it doesn't open empty.
  useLayoutEffect(() => {
    const [small, canvas] = [inQuestion(shot), still.current];
    if (!small || !canvas || small.readyState < 2) return;
    [canvas.width, canvas.height] = [small.videoWidth, small.videoHeight];
    canvas.getContext('2d')?.drawImage(small, 0, 0);
  }, [shot, broken]);

  // Closing, and going on to the next one. The one in the question then shows the same moment.
  useLayoutEffect(() => {
    if (!open) return;
    return () => {
      const [element, small] = [video.current, inQuestion(shot)];
      if (!element || element.readyState === 0) return;
      element.pause();
      if (small) small.currentTime = element.currentTime;
    };
  }, [open, shot, video]);

  function follow() {
    if (!video.current || !line.current) return;
    line.current.value = String(video.current.currentTime);
    line.current.setAttribute('aria-valuetext', spoken(video.current));
  }
  // The browser itself tells the time only four times a second.
  useEffect(() => {
    if (paused || !open) return;
    let frame = requestAnimationFrame(function next() {
      if (video.current && line.current)
        line.current.value = String(video.current.currentTime);
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [paused, open, video]);

  if (broken) {
    return (
      <div className="fades absolute inset-0 grid">
        <Broken size="tight" ref={again} alt={alt} onAgain={load} />
      </div>
    );
  }
  return (
    <>
      <div ref={frame} style={style} className={`${className} overflow-hidden`}>
        <canvas ref={still} aria-hidden className="absolute size-full" />
        <video
          {...attributes}
          aria-label={alt}
          muted={!sound}
          className="absolute size-full"
          onLoadedMetadata={({ currentTarget }) => {
            currentTarget.currentTime = inQuestion(shot)?.currentTime ?? 0;
            // Some recordings don't know how long they are.
            setLength(
              Number.isFinite(currentTarget.duration)
                ? currentTarget.duration
                : 0,
            );
          }}
          onLoadedData={({ currentTarget }) =>
            open && !paused && play(currentTarget)
          }
          onPlay={() => setPaused(false)}
          onPause={() => open && setPaused(true)}
          onTimeUpdate={({ currentTarget }) => {
            setHasSound(makesSound(currentTarget));
            follow();
          }}
        />
      </div>
      {paused && open && <PlaySign className="fades" />}
      {controls &&
        createPortal(
          <>
            <Button
              ref={button}
              variant="ghost"
              size="bar"
              keys={caps('play', settings)}
              className="min-w-[5.5rem]"
              aria-keyshortcuts={ariaKeys('play', settings)}
              onClick={playOrPause}
            >
              {paused ? 'Play' : 'Pause'}
            </Button>
            {length > 0 && (
              <input
                ref={line}
                type="range"
                aria-label="Time"
                className="timeline"
                min={0}
                max={length}
                step="any"
                defaultValue={video.current?.currentTime}
                onChange={({ currentTarget }) => {
                  if (video.current)
                    // oxlint-disable-next-line react/immutability -- jumping in a video means setting this
                    video.current.currentTime = Number(currentTarget.value);
                }}
              />
            )}
            {hasSound && (
              <Toggle
                variant="ghost"
                size="bar"
                before={<SoundIcon />}
                pressed={sound}
                onPressedChange={setSound}
              >
                Sound
              </Toggle>
            )}
          </>,
          controls,
        )}
    </>
  );
}
