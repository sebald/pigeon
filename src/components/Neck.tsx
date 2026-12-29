import { useLayoutEffect, useRef } from 'react';

import lids from '../../brand/lids.png';
import peeking from '../../brand/peeking.png';
import { usePigeon } from '../context';
import { lessMotion, time } from '../motion';
import { run, share } from '../spring';

/** How far down it is when nothing of it is seen, in its own heights. */
const HIDDEN = 1.05;
/** After the last answer the toast comes first. */
const AFTER_TOAST = 0.55;

/** Where the lids begin and end in the picture, in percent. brand/build.mjs says it. */
const LIDS = { top: 8, bottom: 34 };
/** Down fast, shut for a moment, up slower. */
const BLINK = { duration: 260, shut: 0.32, opens: 0.48 };
/** In milliseconds. Never in the same rhythm, and one in five is a double one. */
const nextBlink = () => 3000 + Math.random() * 5000;
const DOUBLE = 0.2;

type Body = { up: ReturnType<typeof share>; head: ReturnType<typeof share> };
const pose = (bird: HTMLElement, { up, head }: Body, moves: boolean) =>
  void (bird.style.transform = moves
    ? `translateY(${up.x * 100}%) rotate(${head.x}deg)`
    : '');

/** The pigeon pops up from below, its heavy head swings after it, and it ducks when somebody comes. In between it blinks. */
export function Neck() {
  const box = useRef<HTMLDivElement>(null);
  const moves = usePigeon().state.settings.pigeonPopsUp;

  useLayoutEffect(() => {
    const bird = box.current!.querySelector<HTMLElement>('.neck')!;
    if (!moves) return;
    if (lessMotion()) {
      bird.animate({ opacity: [0, 1] }, time('--time-fade'));
      return;
    }
    const body: Body = {
      up: share(HIDDEN, 190, 0.74),
      head: share(-9, 90, 0.32),
    };
    let wait = document.querySelector('.toast') ? AFTER_TOAST : 0;
    body.up.to = body.head.to = 0;
    pose(bird, body, true);
    let here = true;
    run(seconds => {
      if (!here) return false;
      wait -= seconds;
      if (wait > 0) return true;
      const goesOn = [body.up.step(seconds), body.head.step(seconds)].includes(
        true,
      );
      pose(bird, body, goesOn);
      return goesOn;
    });
    return () => {
      here = false;
      if (body.up.x < 1) duck(box.current!, body);
    };
  }, [moves]);

  useLayoutEffect(() => {
    if (!moves || lessMotion()) return;
    const upper = box.current!.querySelector<HTMLElement>('.lids')!;
    let timer = 0;
    const wait = (time: number) =>
      void (timer = window.setTimeout(blink, time));
    function blink() {
      if (!document.hidden) {
        const double = Math.random() < DOUBLE;
        const [open, shut] = [LIDS.top, LIDS.bottom].map(
          to => `inset(0 0 ${100 - to}% 0)`,
        ) as [string, string];
        upper.animate(
          [
            { clipPath: open, easing: 'ease-in' },
            { clipPath: shut, offset: BLINK.shut },
            { clipPath: shut, offset: BLINK.opens, easing: 'ease-out' },
            { clipPath: open },
          ],
          { duration: BLINK.duration, iterations: double ? 2 : 1 },
        );
      }
      wait(nextBlink());
    }
    wait(nextBlink());
    return () => clearTimeout(timer);
  }, [moves]);

  return (
    <div
      ref={box}
      className="peeks absolute inset-x-0 bottom-0 h-full max-h-80"
    >
      {/* Longer than what is seen, so that it never comes off the ground. */}
      <div className="flex h-[134%] justify-center pt-1.5">
        <div className="neck relative aspect-[621/1000] h-full shrink-0">
          <img src={peeking} alt="" className="size-full max-w-none" />
          <img
            src={lids}
            alt=""
            className="lids absolute inset-0 size-full max-w-none"
          />
        </div>
      </div>
    </div>
  );
}

/** The question that came is there at once. What ducks away in front of it is only a copy. */
function duck(box: HTMLElement, body: Body) {
  const { left, top, width, height } = box.getBoundingClientRect();
  const copy = box.cloneNode(true) as HTMLElement;
  const bird = copy.querySelector<HTMLElement>('.neck')!;
  copy.className = 'peeks ducks';
  Object.assign(copy.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  });
  document.body.append(copy);
  Object.assign(body.up, { pull: 420, soft: 1, to: HIDDEN });
  run(seconds => {
    const moves = body.up.step(seconds);
    pose(bird, body, true);
    if (moves) return true;
    copy.remove();
    return false;
  });
}
