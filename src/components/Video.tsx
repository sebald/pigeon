import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';

import { usePigeon } from '../context';
import { ariaKeys, caps } from '../keys';
import { lessMotion } from '../motion';
import { Group } from './FullSizeBar';
import { PlayIcon, SoundIcon } from './Icons';
import { Button } from './ui/button';
import { Slider } from './ui/slider';
import { Toggle } from './ui/toggle';

const asleep = () => document.visibilityState === 'hidden';

/**
 * macOS puts the page to sleep while the window can't be seen, and a video that is just loading fails after ten seconds.
 * So it loads only when the window can be seen, and once more if it slept in between.
 * `control` is what one uses while the video is there. "Try again" takes its place, and its focus.
 */
function useVideo(
  src: string | null,
  control: RefObject<HTMLElement | null>,
  sessionKey: string | null = src,
) {
  const video = useRef<HTMLVideoElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(() => !asleep());
  const [brokenFor, setBrokenFor] = useState<string | null>(null);
  const broken = sessionKey !== null && brokenFor === sessionKey;
  /** The window was out of sight since it last began to load. */
  const slept = useRef(false);
  /** The one that goes away has the focus. */
  const focused = useRef(false);

  const load = useCallback(() => {
    slept.current = asleep();
    focused.current =
      again.current !== null && document.activeElement === again.current;
    // A broken one isn't there any more. It comes back as a new one, which loads by itself.
    setBrokenFor(null);
    video.current?.load();
  }, []);

  useEffect(() => {
    if (sessionKey === null) return;
    return () => {
      slept.current = false;
      focused.current = false;
      setBrokenFor(current => (current === sessionKey ? null : current));
    };
  }, [sessionKey]);

  useEffect(() => {
    if (src === null) return;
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
  }, [src, load]);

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
    setBrokenFor(sessionKey);
  }

  return {
    video,
    again,
    broken,
    load,
    attributes: {
      ref: video,
      src: seen && src ? src : undefined,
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

const inQuestion = (shot: number) =>
  document.querySelector<HTMLVideoElement>(`[data-shot="${shot}"] video`);

/** Safari and the Mac's web view know the tracks, Chrome only what it has already played. */
type WithSound = HTMLVideoElement & {
  audioTracks?: { length: number };
  webkitAudioDecodedByteCount?: number;
};
const makesSound = (video: WithSound) =>
  (video.audioTracks?.length ?? video.webkitAudioDecodedByteCount ?? 0) > 0;

type PlaybackState = {
  key: string | null;
  paused: boolean;
  length: number;
  currentTime: number;
  hasSound: boolean;
  sound: boolean;
};

const initialPlayback = (key: string | null): PlaybackState => ({
  key,
  paused: lessMotion(),
  length: 0,
  currentTime: 0,
  hasSound: false,
  sound: false,
});

type VideoPlayerContextValue = {
  state: {
    active: boolean;
    sessionKey: string | null;
    open: boolean;
    shot: number;
    broken: boolean;
    paused: boolean;
    length: number;
    currentTime: number;
    hasSound: boolean;
    sound: boolean;
  };
  actions: {
    /** false when the current shot is not a video. */
    playOrPause: () => boolean;
    seek: (time: number) => void;
    setSound: (on: boolean) => void;
    retry: () => void;
    onLoadedMetadata: (video: HTMLVideoElement) => void;
    onLoadedData: (video: HTMLVideoElement) => void;
    onPlay: () => void;
    onPause: () => void;
    onTimeUpdate: (video: HTMLVideoElement) => void;
  };
  meta: {
    again: RefObject<HTMLButtonElement | null>;
    button: RefObject<HTMLButtonElement | null>;
    attributes: ReturnType<typeof useVideo>['attributes'];
  };
};

const VideoPlayerContext = createContext<VideoPlayerContextValue | null>(null);

export function useVideoPlayer() {
  const value = use(VideoPlayerContext);
  if (!value)
    throw new Error('useVideoPlayer must be used within VideoPlayerProvider');
  return value;
}

/** Lifts full-size video playback state so VideoStage and VideoControls share it without portals. */
export function VideoPlayerProvider({
  src,
  shot,
  open,
  children,
}: {
  src: string | null;
  shot: number;
  open: boolean;
  children: ReactNode;
}) {
  const sessionKey = src ? `${shot} ${src}` : null;
  const active = sessionKey !== null;
  const button = useRef<HTMLButtonElement>(null);
  const { video, again, broken, load, attributes } = useVideo(
    src,
    button,
    sessionKey,
  );
  const [raw, setRaw] = useState<PlaybackState>(() =>
    initialPlayback(sessionKey),
  );
  const playback = raw.key === sessionKey ? raw : initialPlayback(sessionKey);

  const update = useCallback(
    (patch: Partial<Omit<PlaybackState, 'key'>>) =>
      setRaw(current => ({
        ...(current.key === sessionKey ? current : initialPlayback(sessionKey)),
        ...patch,
      })),
    [sessionKey],
  );

  useEffect(() => {
    if (sessionKey === null) return;
    return () => {
      setRaw(current =>
        current.key === sessionKey ? initialPlayback(null) : current,
      );
    };
  }, [sessionKey]);

  // The web view may refuse to play. Then it is simply paused, and "Play" is there.
  const play = (element: HTMLVideoElement) =>
    void element.play().catch(() => update({ paused: element.paused }));

  function playOrPause() {
    if (!active) return false;
    const element = video.current;
    if (!element) return true;
    update({ paused: !playback.paused });
    if (playback.paused) play(element);
    else element.pause();
    return true;
  }

  function seek(next: number) {
    update({ currentTime: next });
    if (video.current)
      // oxlint-disable-next-line react/immutability -- jumping in a video means setting this
      video.current.currentTime = next;
  }

  // Closing, and going on to the next one. The one in the question then shows the same moment.
  useLayoutEffect(() => {
    if (!open || !active || broken) return;
    const element = video.current;
    return () => {
      const small = inQuestion(shot);
      if (!element || element.readyState === 0) return;
      element.pause();
      if (small) small.currentTime = element.currentTime;
    };
  }, [open, active, broken, shot, sessionKey, video]);

  // The browser itself tells the time only four times a second.
  useEffect(() => {
    if (!active || broken || playback.paused || !open) return;
    let frame = requestAnimationFrame(function next() {
      if (video.current) update({ currentTime: video.current.currentTime });
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, broken, playback.paused, open, update, video]);

  return (
    <VideoPlayerContext
      value={{
        state: {
          active,
          sessionKey,
          open,
          shot,
          broken,
          paused: playback.paused,
          length: playback.length,
          currentTime: playback.currentTime,
          hasSound: playback.hasSound,
          sound: playback.sound,
        },
        actions: {
          playOrPause,
          seek,
          setSound: sound => update({ sound }),
          retry: load,
          onLoadedMetadata: currentTarget => {
            const start = inQuestion(shot)?.currentTime ?? 0;
            currentTarget.currentTime = start;
            update({
              currentTime: start,
              // Some recordings don't know how long they are.
              length: Number.isFinite(currentTarget.duration)
                ? currentTarget.duration
                : 0,
            });
          },
          onLoadedData: currentTarget => {
            if (open && !playback.paused) play(currentTarget);
          },
          onPlay: () => update({ paused: false }),
          onPause: () => {
            if (open) update({ paused: true });
          },
          onTimeUpdate: currentTarget =>
            update({
              hasSound: makesSound(currentTarget),
              currentTime: currentTarget.currentTime,
            }),
        },
        meta: { again, button, attributes },
      }}
    >
      {children}
    </VideoPlayerContext>
  );
}

type VideoStageProps = {
  alt: string;
  style: CSSProperties;
  className: string;
  /** What moves when it opens and closes. */
  frame: Ref<HTMLDivElement>;
};

/** Full-size video canvas and playback element. Reads state from VideoPlayerProvider. */
export function VideoStage({ alt, style, className, frame }: VideoStageProps) {
  const { state, actions, meta } = useVideoPlayer();
  const still = useRef<HTMLCanvasElement>(null);

  // Until it has loaded one sees the picture that is in the question, so it doesn't open empty.
  useLayoutEffect(() => {
    if (!state.active || state.broken) return;
    const [small, canvas] = [inQuestion(state.shot), still.current];
    if (!small || !canvas || small.readyState < 2) return;
    [canvas.width, canvas.height] = [small.videoWidth, small.videoHeight];
    canvas.getContext('2d')?.drawImage(small, 0, 0);
  }, [state.active, state.shot, state.broken]);

  if (!state.active) return null;
  if (state.broken) {
    return (
      <div className="fades absolute inset-0 grid">
        <Broken
          size="tight"
          ref={meta.again}
          alt={alt}
          onAgain={actions.retry}
        />
      </div>
    );
  }
  return (
    <>
      <div ref={frame} style={style} className={`${className} overflow-hidden`}>
        <canvas ref={still} aria-hidden className="absolute size-full" />
        <video
          key={state.sessionKey}
          {...meta.attributes}
          aria-label={alt}
          muted={!state.sound}
          className="absolute size-full"
          onLoadedMetadata={({ currentTarget }) =>
            actions.onLoadedMetadata(currentTarget)
          }
          onLoadedData={({ currentTarget }) =>
            actions.onLoadedData(currentTarget)
          }
          onPlay={actions.onPlay}
          onPause={actions.onPause}
          onTimeUpdate={({ currentTarget }) =>
            actions.onTimeUpdate(currentTarget)
          }
        />
      </div>
      {state.paused && state.open && <PlaySign className="fades" />}
    </>
  );
}

/** Full-size video controls rendered directly in FullSizeBar via VideoPlayerProvider. */
export function VideoControls() {
  const { settings } = usePigeon().state;
  const { state, actions, meta } = useVideoPlayer();
  if (!state.active || state.broken) return null;
  return (
    <Group label="Video">
      <Button
        ref={meta.button}
        variant="ghost"
        size="bar"
        keys={caps('play', settings)}
        className="min-w-[5.5rem]"
        aria-keyshortcuts={ariaKeys('play', settings)}
        onClick={() => void actions.playOrPause()}
      >
        {state.paused ? 'Play' : 'Pause'}
      </Button>
      {state.length > 0 && (
        <Slider
          label="Time"
          min={0}
          max={state.length}
          step={Math.max(0.01, state.length / 100)}
          largeStep={Math.max(0.1, state.length / 10)}
          value={state.currentTime}
          getAriaValueText={value =>
            `${value.toFixed(1)} of ${state.length.toFixed(1)} seconds`
          }
          onValueChange={actions.seek}
        />
      )}
      {state.hasSound && (
        <Toggle
          variant="ghost"
          size="bar"
          before={<SoundIcon />}
          pressed={state.sound}
          onPressedChange={actions.setSound}
        >
          Sound
        </Toggle>
      )}
    </Group>
  );
}
