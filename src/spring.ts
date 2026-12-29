/**
 * A weight on a spring. It has no fixed time: it keeps its speed when the goal
 * changes, so everything can be interrupted. How a toast uses it was learned
 * from Ding (github.com/YusufCeng1z/ding, MIT), the code is our own.
 */
export class Spring {
  v = 0;
  to: number;

  /** `soft`: 1 arrives without any bounce, less gives a little. `fine`: how near counts as arrived. */
  constructor(
    public x: number,
    public pull = 420,
    public soft = 1,
    private fine = 0.05,
  ) {
    this.to = x;
  }

  /** Goes on by that many seconds. False when it lies still. */
  step(seconds: number): boolean {
    const damping = 2 * this.soft * Math.sqrt(this.pull);
    const steps = Math.max(1, Math.ceil(seconds * 480));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.v += (-this.pull * (this.x - this.to) - damping * this.v) * dt;
      this.x += this.v * dt;
    }
    if (
      Math.abs(this.v) >= this.fine * 10 ||
      Math.abs(this.x - this.to) >= this.fine
    )
      return true;
    this.jump(this.to);
    return false;
  }

  jump(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** For scales, shares and angles, which are small numbers. */
export const share = (x: number, pull = 420, soft = 1) =>
  new Spring(x, pull, soft, 0.002);

/** How far a spring goes past its goal grows with the way. A long way needs a calmer one, so that it is always the same few px. */
export function softFor(way: number, give = 2): number {
  const l = Math.log(Math.max(4 * give, way) / give);
  return l / Math.hypot(Math.PI, l);
}

export const clamp = (value: number, from = 0, to = 1) =>
  Math.min(to, Math.max(from, value));

/** Moves something on by that many seconds. False when it is done. */
type Task = (seconds: number) => boolean;
const tasks = new Set<Task>();
let last = 0;
/** Frames since it began to move. */
let frames = 0;
/** Slower only in the playground, see .storybook/preview.tsx. */
export const clock = { speed: 1 };

function tick(now: number) {
  // After a pause it goes on where it was. A frame's time can also lie before the moment it was asked for: never go back.
  // The first ones can take long, because everything on them is new. What moved meanwhile would never be seen.
  const seconds =
    clamp((now - last) / 1000, 0, ++frames <= 2 ? 1 / 60 : 0.05) * clock.speed;
  last = now;
  for (const task of tasks) if (!task(seconds)) tasks.delete(task);
  if (tasks.size > 0) requestAnimationFrame(tick);
  else document.documentElement.removeAttribute('data-moving');
}

/** One clock for everything that moves. The same task twice counts once. */
export function run(task: Task) {
  if (tasks.size === 0) {
    last = performance.now();
    frames = 0;
    document.documentElement.setAttribute('data-moving', '');
    requestAnimationFrame(tick);
  }
  tasks.add(task);
}

/** That long after what just changed is on the screen, however long the first frame takes. */
export const seenFor = (ms: number) =>
  new Promise<void>(done =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setTimeout(done, ms / clock.speed)),
    ),
  );
