import { useRef } from 'react';

import preview from '../../.storybook/preview';
import { lessMotion } from '../../src/motion';
import { Do } from '../Playground';
import { Name, Page, Part } from './parts';
import { purposeOf, tokens } from './tokens';

const meta = preview.meta({ title: 'Motion/Motion values' });

const { times, curves } = tokens;
const ms = (value: string) =>
  parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
const longest = Math.max(...times.map(({ value }) => ms(value)));

/** Where something is on its way, from 0 to 1. The browser works it out, so any kind of curve can be drawn. */
function along(easing: string): number[] {
  const effect = new KeyframeEffect(null, null, {
    duration: 1000,
    easing,
    fill: 'both',
  });
  const animation = new Animation(effect);
  return Array.from({ length: 51 }, (_, i) => {
    animation.currentTime = i * 20;
    return effect.getComputedTiming().progress ?? 0;
  });
}

function Curve({ easing }: { easing: string }) {
  const line = along(easing)
    .map((y, i) => `${i * 2},${100 - y * 100}`)
    .join(' ');
  return (
    <svg
      aria-hidden
      viewBox="-1 -32 102 140"
      preserveAspectRatio="none"
      className="h-36 w-full fill-none text-foreground"
    >
      <path
        d="M0 0H100M0 100H100"
        className="stroke-muted-foreground"
        strokeWidth={1}
        strokeDasharray="2 3"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points={line}
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Moves() {
  const all = useRef<HTMLDivElement>(null);
  const still = lessMotion();
  const play = () => {
    for (const dot of all.current!.querySelectorAll<HTMLElement>(
      '[data-curve]',
    )) {
      const way = dot.parentElement!.clientWidth - dot.offsetWidth;
      dot.animate(
        { translate: ['0', `${way}px`] },
        { duration: 900, easing: dot.dataset.curve, fill: 'forwards' },
      );
    }
    for (const bar of all.current!.querySelectorAll<HTMLElement>(
      '[data-time]',
    )) {
      bar.animate({ scale: ['0 1', '1 1'] }, Number(bar.dataset.time));
    }
  };
  return (
    <div ref={all}>
      <div className="mt-4">
        {still ? (
          <p>“Reduce motion” is on, so nothing travels here either.</p>
        ) : (
          <Do onClick={play}>Show them moving</Do>
        )}
      </div>
      <Part
        title="Curves"
        about="From the start to the goal, with the time from left to right. The dots take 900 ms, so the difference can be seen."
      >
        <ul
          role="list"
          className="grid grid-cols-4 gap-3 small:grid-cols-2 narrow:grid-cols-1"
        >
          {curves.map(token => (
            <li
              key={token.name}
              className="min-w-0 rounded-field bg-muted px-4 py-3.5"
            >
              <Curve easing={token.value} />
              <span aria-hidden className="mt-1 mb-3 block overflow-visible">
                <span
                  data-curve={token.value}
                  className="block size-3.5 rounded-full bg-foreground"
                />
              </span>
              <Name of={token.name}>{purposeOf(token)}</Name>
              <p className="mt-1 text-small text-muted-foreground">
                {token.value.startsWith('linear(')
                  ? `linear() with ${token.value.split(',').length} points`
                  : token.value}
              </p>
            </li>
          ))}
        </ul>
      </Part>
      <Part
        title="Times"
        about="Out is quicker than in. Each bar is as long as its time."
      >
        <ul role="list" className="grid gap-4">
          {times.map(token => (
            <li
              key={token.name}
              className="grid grid-cols-2 items-center gap-x-6 gap-y-1.5 narrow:grid-cols-1"
            >
              <Name of={token.name}>{purposeOf(token)}</Name>
              <div className="flex items-center gap-3">
                <span className="w-14 shrink-0 text-right text-small tabular-nums">
                  {ms(token.value)} ms
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    aria-hidden
                    data-time={ms(token.value)}
                    className="block h-3 origin-left rounded-key bg-muted-foreground"
                    style={{ width: `${(ms(token.value) / longest) * 100}%` }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Part>
    </div>
  );
}

/** How long things take, and how they move. */
export const Motion = meta.story({
  name: 'Motion values',
  render: () => (
    <Page
      title="Motion"
      about="Motion shows where something came from and where it went. With “Reduce motion” there are only short fades. Springs have no fixed time, they are in src/spring.ts."
    >
      <Moves />
    </Page>
  ),
});
