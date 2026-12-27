import { useLayoutEffect, useRef } from "react";
import peeking from "../../brand/peeking.png";
import { usePigeon } from "../context";
import { lessMotion, time } from "../motion";
import { run, share } from "../spring";

/** How far down it is when nothing of it is seen, in its own heights. */
const HIDDEN = 1.05;
/** After the last answer the toast comes first. */
const AFTER_TOAST = 0.55;

type Body = { up: ReturnType<typeof share>; head: ReturnType<typeof share> };
const pose = (image: HTMLElement, { up, head }: Body, moves: boolean) =>
  void (image.style.transform = moves ? `translateY(${up.x * 100}%) rotate(${head.x}deg)` : "");

/** The pigeon pops up from below, its heavy head swings after it, and it ducks when somebody comes. */
export function Neck() {
  const box = useRef<HTMLDivElement>(null);
  const moves = usePigeon().state.settings.pigeonPopsUp;

  useLayoutEffect(() => {
    const image = box.current!.querySelector("img")!;
    if (!moves) return;
    if (lessMotion()) {
      image.animate({ opacity: [0, 1] }, time("--time-fade"));
      return;
    }
    const body: Body = { up: share(HIDDEN, 190, 0.74), head: share(-9, 90, 0.32) };
    let wait = document.querySelector(".toast") ? AFTER_TOAST : 0;
    body.up.to = body.head.to = 0;
    pose(image, body, true);
    let here = true;
    run((seconds) => {
      if (!here) return false;
      wait -= seconds;
      if (wait > 0) return true;
      const goesOn = [body.up.step(seconds), body.head.step(seconds)].includes(true);
      pose(image, body, goesOn);
      return goesOn;
    });
    return () => {
      here = false;
      if (body.up.x < 1) duck(box.current!, body);
    };
  }, [moves]);

  return (
    <div ref={box} className="peeks absolute inset-x-0 bottom-0 h-full max-h-80">
      {/* Longer than what is seen, so that it never comes off the ground. */}
      <div className="flex h-[134%] justify-center pt-1.5">
        <img src={peeking} alt="" className="neck h-full max-w-none" />
      </div>
    </div>
  );
}

/** The question that came is there at once. What ducks away in front of it is only a copy. */
function duck(box: HTMLElement, body: Body) {
  const { left, top, width, height } = box.getBoundingClientRect();
  const copy = box.cloneNode(true) as HTMLElement;
  const image = copy.querySelector("img")!;
  copy.className = "peeks ducks";
  Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.append(copy);
  Object.assign(body.up, { pull: 420, soft: 1, to: HIDDEN });
  run((seconds) => {
    const moves = body.up.step(seconds);
    pose(image, body, true);
    if (moves) return true;
    copy.remove();
    return false;
  });
}
