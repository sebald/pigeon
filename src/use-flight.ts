import { useLayoutEffect, useRef, type RefObject } from 'react';

import { lessMotion, setting, time } from './motion';

type Place = { element: HTMLElement; box: DOMRect; round: number };

/** Where the same picture is in the question. null if it can't be seen there, or is a different one by now. */
function placeInQuestion(shot: number, src: string | undefined): Place | null {
  const element = document.querySelector<HTMLElement>(
    `[data-shot="${shot}"] [data-picture]`,
  );
  const frame = element?.closest('button')?.getBoundingClientRect();
  if (!element || !frame || element.dataset.picture !== src) return null;
  const box = element.getBoundingClientRect();
  const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const page = element.closest('[data-page]')?.getBoundingClientRect();
  const seen =
    page &&
    middle.x > page.left &&
    middle.x < page.right &&
    middle.y > Math.max(0, page.top) &&
    middle.y < Math.min(innerHeight, page.bottom);
  if (!seen) return null;
  // A picture that fills its frame gets the frame's round corners.
  return {
    element,
    box,
    round:
      frame.width - box.width < 2 && frame.height - box.height < 2 ? 18 : 0,
  };
}

/** The picture grows out of its place in the question and goes back into it. If that can't be seen, it only fades. */
export function useFlight(
  picture: RefObject<HTMLElement | null>,
  {
    open,
    shot,
    src,
    ready,
  }: { open: boolean; shot: number; src: string | undefined; ready: boolean },
) {
  const flight = useRef<Animation>(null);
  const end = useRef(() => {});

  useLayoutEffect(() => {
    const image = picture.current;
    if (!image || !ready) return;
    const from =
      flight.current?.playState === 'running'
        ? image.getBoundingClientRect()
        : null;
    end.current();
    const question = lessMotion() ? null : placeInQuestion(shot, src);
    const easing = setting('--ease');
    if (!question) {
      const fade = image.animate(
        { opacity: open ? [0, 1] : [1, 0] },
        {
          duration: time(open ? '--time-dialog' : '--time-shrink'),
          easing,
          fill: 'both',
        },
      );
      end.current = () => fade.cancel();
      return;
    }

    const own = image.getBoundingClientRect();
    const at = (box: DOMRect, round: number): Keyframe => ({
      transform: `translate(${box.left - own.left}px, ${box.top - own.top}px) scale(${box.width / own.width}, ${box.height / own.height})`,
      borderRadius: `${(round * own.width) / box.width}px`,
    });
    const start = from ?? (open ? question.box : own);
    const animation = image.animate(
      [
        at(start, open ? question.round : 0),
        open ? at(own, 0) : at(question.box, question.round),
      ],
      {
        duration: time(open ? '--time-grow' : '--time-shrink'),
        easing,
        fill: 'both',
      },
    );
    const stage = image.parentElement;
    // There is only one of it: while it is on its way, its place in the question is empty.
    question.element.style.opacity = '0';
    stage?.toggleAttribute('data-flying', true);
    flight.current = animation;
    end.current = () => {
      end.current = () => {};
      question.element.style.opacity = '';
      // The sign of a video stayed behind. It comes back softly.
      question.element
        .querySelector('[data-sign]')
        ?.animate(
          { opacity: [0, 1] },
          { duration: time('--time-fade'), easing },
        );
      stage?.toggleAttribute('data-flying', false);
      animation.cancel();
    };
    // On the way back it stays where it landed until the view is gone.
    if (open)
      void animation.finished.then(
        () => flight.current === animation && end.current(),
        () => {},
      );
  }, [picture, open, ready]);

  useLayoutEffect(() => () => end.current(), []);
}
