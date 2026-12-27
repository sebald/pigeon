import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./ui/button";

type Props = { src: string; alt: string; style?: React.CSSProperties };

const asleep = () => document.visibilityState === "hidden";

/**
 * macOS puts the page to sleep while the window can't be seen, and a video that is just loading fails after ten seconds.
 * So it loads only when the window can be seen, and once more if it slept in between.
 */
export function Video({ src, alt, style }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(() => !asleep());
  const [broken, setBroken] = useState(false);
  /** The window was out of sight since it last began to load. */
  const slept = useRef(false);

  function load() {
    slept.current = asleep();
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
      if (video.current?.error) load();
    }
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  // The one with the focus goes away: it moves to the other one.
  useLayoutEffect(() => {
    if (broken && document.activeElement === video.current) again.current?.focus();
  }, [broken]);

  return (
    <>
      <video
        ref={video}
        src={seen ? src : undefined}
        aria-label={alt}
        controls
        loop
        muted
        playsInline
        style={style}
        className={`m-auto max-h-full max-w-full rounded-picture ${broken ? "sr-only" : ""}`}
        aria-hidden={broken || undefined}
        tabIndex={broken ? -1 : undefined}
        onError={() => {
          // Still asleep: it loads as soon as the window is back.
          if (asleep()) return;
          if (slept.current) load();
          else setBroken(true);
        }}
      />
      {broken && (
        <div role="group" aria-label={alt} className="m-auto flex flex-col items-center gap-3 p-4 text-center">
          <p role="alert">This video can't be played.</p>
          <Button
            ref={again}
            onClick={() => {
              video.current?.focus();
              load();
            }}
          >
            Try again
          </Button>
        </div>
      )}
    </>
  );
}
