import { useEffect } from 'react';

import type { Bridge } from './bridge';
import { LIST } from './focus';
import { keepPlace } from './keep-place';
import type { Pigeon } from './pigeon';
import { followed, opens, settleTime } from './swipe';

type Drag = {
  from: number;
  width: number;
  list: HTMLElement;
  parts: HTMLElement[];
};

/** The list follows two fingers on the trackpad. When they lift, it opens or closes. */
export function useSwipe(pigeon: Pigeon, onSwipe: Bridge['onSwipe']) {
  useEffect(() => {
    let drag: Drag | null = null;
    let stopped = false;

    function start(): Drag | null {
      const list = document.getElementById(LIST);
      if (!list) return null;
      // In one column it isn't beside the question and can't follow.
      const width = matchMedia('(width >= 40em)').matches
        ? list.offsetWidth
        : 0;
      // From where it is right now, it may still be on its way.
      const from =
        width > 0
          ? 1 + list.getBoundingClientRect().left / width
          : Number(pigeon.get().settings.sidebarOpen);
      const parts = [
        list,
        ...document.querySelectorAll<HTMLElement>('.question, .sender'),
      ];
      return { from, width, list, parts };
    }

    /** Straight onto the elements: nothing is laid out again while the fingers move. */
    function show({ list, parts, width }: Drag, position: number) {
      for (const part of parts) {
        part.style.transition = 'none';
        if (part === list) {
          part.style.translate = `${(position - 1) * width}px 0`;
          part.style.visibility = 'visible';
          part.style.opacity = '1';
        } else if (part.matches('.sender')) {
          part.style.setProperty('--beside', String(1 - position));
        } else {
          part.style.translate = `${position * width}px 0`;
        }
      }
    }

    function release({ parts }: Drag, open: boolean, time: number) {
      // Together, so that it goes on from where the fingers left it.
      keepPlace(() => pigeon.setSidebar(open));
      const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const part of parts) {
        part.removeAttribute('style');
        if (!lessMotion) part.style.setProperty('--time-list', `${time}ms`);
      }
      // Started with this time. The next one, by key or button, takes its usual time again.
      for (const part of parts) void getComputedStyle(part).translate;
      for (const part of parts) part.style.removeProperty('--time-list');
    }

    const stop = onSwipe(swipe => {
      if (stopped) return;
      if (
        !drag &&
        swipe.kind === 'move' &&
        pigeon.get().view.kind === 'question'
      )
        drag = start();
      if (!drag) return;
      const { from, width } = drag;
      // macOS counts in the window's points, the page in its own pixels.
      const zoom = pigeon.get().settings.zoom / 100;
      const followedTo = followed(from, swipe.x / zoom, width || innerWidth);
      const position = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? Math.min(1, followedTo)
        : followedTo;
      if (swipe.kind === 'move') {
        if (width > 0) show(drag, position);
        return;
      }
      const open = opens(position, swipe.speed);
      release(
        drag,
        open,
        settleTime(
          Math.abs(Number(open) - position) * width,
          swipe.speed / zoom,
        ),
      );
      drag = null;
    });
    return () => {
      stopped = true;
      stop();
    };
  }, [pigeon, onSwipe]);
}
