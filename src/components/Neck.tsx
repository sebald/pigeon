import { useLayoutEffect, useRef } from "react";
import leaning from "../../brand/leaning.png";
import { lessMotion, time } from "../motion";
import { run, share } from "../spring";

/** Degrees. So far down that nothing of it is seen. */
const HIDDEN = -62;
/** After the last answer the toast comes first. */
const AFTER_TOAST = 0.55;

/**
 * The pigeon looks out from behind the list, and ducks when somebody comes. It
 * turns around its foot: a heavy head on a long neck is slow to stop, but quick
 * to pull back.
 */
export function Neck() {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const image = box.current!.querySelector("img")!;
    if (lessMotion()) {
      image.animate({ opacity: [0, 1] }, time("--time-fade"));
      return;
    }
    const angle = share(HIDDEN, 120, 0.5);
    let wait = document.querySelector(".toast") ? AFTER_TOAST : 0;
    angle.to = 0;
    image.style.rotate = `${HIDDEN}deg`;
    let here = true;
    run((seconds) => {
      if (!here) return false;
      wait -= seconds;
      if (wait > 0) return true;
      const moves = angle.step(seconds);
      image.style.rotate = moves ? `${angle.x}deg` : "";
      return moves;
    });
    return () => {
      here = false;
      if (angle.x > HIDDEN + 1) duck(box.current!, angle);
    };
  }, []);

  return (
    <div ref={box} className="absolute inset-x-0 -top-20 bottom-0 overflow-hidden">
      <img
        src={leaning}
        alt=""
        className="neck absolute bottom-0 left-0 h-[calc((100%-5rem)*1.56)] max-h-[564px] max-w-none -translate-x-1/5 translate-y-[36.5%]"
      />
    </div>
  );
}

/** The question that came is there at once. What ducks away in front of it is only a copy. */
function duck(box: HTMLElement, angle: ReturnType<typeof share>) {
  const { left, top, width, height } = box.getBoundingClientRect();
  const copy = box.cloneNode(true) as HTMLElement;
  const image = copy.querySelector("img")!;
  copy.className = "ducks";
  Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.append(copy);
  Object.assign(angle, { pull: 420, soft: 1, to: HIDDEN });
  run((seconds) => {
    const moves = angle.step(seconds);
    image.style.rotate = `${angle.x}deg`;
    if (moves) return true;
    copy.remove();
    return false;
  });
}
