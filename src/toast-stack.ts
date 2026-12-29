import { lessMotion, time } from './motion';
import { clamp, run, seenFor, share, softFor, Spring } from './spring';

/** px per second². Real gravity, no curve. */
const GRAVITY = 14500;
/** How far above its place a toast flies. */
const HIGH = 50;
/** Where it starts, under the lower edge of the window. */
const BELOW = 90;
/** How much speed is left after it hits the ground. */
const HOP = 0.3;
/** px per second. Out is quicker than in, and moves at once. */
const OUT = 2600;
/** Behind the front one so many can still be seen, each this much higher. */
export const BEHIND = 2;
export const EDGE = 8;
const GAP = 8;
/** Seconds between one and the next when they fan out. */
const DEAL = 0.045;

/**
 * A toast out of a toaster: thrown up from below the edge, slower and slower, a
 * bit too high, then it falls into its place. The impact squashes it, and that
 * force pushes it open. Its symbol lands where it stays, so nothing in it moves
 * while it opens.
 */
class Toast {
  private readonly icon: HTMLElement;
  private readonly body: HTMLElement;
  private readonly words: HTMLElement;
  private readonly button: HTMLElement | null;
  private x = new Spring(0, 460);
  private y = new Spring(0, 460);
  private w: Spring;
  private h: Spring;
  private scale = share(1, 460);
  private flat = share(0, 1100, 0.42);
  private turn = share(0, 260, 0.6);
  private seen = share(1, 900);
  /** 0: grows to the right, away from its symbol. 1: its right edge stays where it is. */
  private pin = share(0, 460);
  private waits = false;
  private later = 0;
  private deep = false;
  private air = false;
  private open = false;
  private leaving: (() => void) | null = null;
  /** As small as it gets: a circle. */
  private dot = 56;
  private full = { width: 56, height: 56 };
  /** Where the words end. */
  private text = 56;
  private left = 0;

  constructor(
    readonly element: HTMLElement,
    private readonly stack: ToastStack,
  ) {
    const part = (name: string) =>
      element.querySelector<HTMLElement>(`[data-toast-${name}]`);
    this.icon = part('icon')!;
    this.body = part('content')!;
    this.words = part('words')!;
    this.button = this.body.querySelector('button');
    this.measure();
    this.w = new Spring(this.dot, 380);
    this.h = new Spring(this.dot, 380);
  }

  get landed() {
    return this.open;
  }

  get size() {
    return this.full;
  }

  measure() {
    this.dot = this.icon.offsetWidth;
    this.full = {
      width: this.dot + this.body.offsetWidth,
      height: Math.max(this.dot, this.body.offsetHeight),
    };
    this.text = this.dot + this.words.offsetWidth;
    this.left = this.element.parentElement!.clientWidth - this.full.width;
    // Its key went to a newer one, for example. Its right edge stays where it is.
    if (this.open) this.pin.jump(1);
  }

  arrive() {
    if (lessMotion()) {
      this.open = true;
      this.element.animate({ opacity: [0, 1] }, time('--time-fade'));
      return;
    }
    // Together with the question that comes up, see departure.ts.
    this.waits = true;
    void seenFor(time('--time-mark')).then(() => (this.waits = false));
    this.y.x = BELOW;
    this.y.v = -Math.sqrt(2 * GRAVITY * (BELOW + HIGH));
    this.turn.x = -0.5;
    this.air = true;
    this.move();
  }

  /** `at`: how many are in front of it, `above`: the room they need when all are fanned out. */
  place(
    at: number,
    above: number,
    fanned: boolean,
    front: Toast,
    level: number,
  ) {
    const covered = at > 0 && !fanned;
    const depth = Math.min(at, BEHIND);
    this.element.style.zIndex = String(level);
    this.element.toggleAttribute('data-behind', covered);
    this.deep = covered && at > BEHIND;
    // Dealt from the front to the back. Together again at once.
    if (fanned && this.y.to !== -above) this.later = at * DEAL;
    if (!fanned) this.later = 0;
    if (!this.air) {
      this.y.to = fanned ? -above : -EDGE * depth;
      this.y.soft = fanned ? softFor(above, 3) : 1;
      this.scale.to = covered ? 1 - 0.05 * depth : 1;
    }
    this.seen.to = covered ? 0 : 1;
    // What it says goes while the front one closes over it, not before.
    this.seen.pull = covered ? 200 : 700;
    if (this.open) {
      this.w.to = covered
        ? front.full.width
        : fanned
          ? Math.max(this.full.width, front.full.width)
          : this.full.width;
      this.h.to = covered ? front.full.height : this.full.height;
      if (at > 0 || fanned) {
        // Only the one that just landed opens with a swing.
        this.w.soft = this.h.soft = 1;
        this.pin.to = 1;
        if (Math.abs(this.w.x - this.full.width) < 1) this.pin.jump(1);
      }
    }
    this.move();
  }

  /** As it is, out to the right. */
  leave(gone: () => void) {
    if (this.leaving) return;
    this.leaving = gone;
    this.element.removeAttribute('data-hidden');
    if (lessMotion()) {
      void this.element
        .animate(
          { opacity: [1, 0] },
          { duration: time('--time-fade'), fill: 'forwards' },
        )
        .finished.then(gone, gone);
      return;
    }
    this.air = false;
    this.later = 0;
    this.y.to = this.y.x;
    this.seen.to = 1;
    this.x.v = OUT;
    this.move();
  }

  private readonly step = (seconds: number): boolean => {
    if (!this.element.isConnected) return false;
    if (this.waits && !this.leaving) return true;
    if (this.later > 0) {
      this.later -= seconds;
      return true;
    }
    let moves = false;
    for (const spring of [
      this.w,
      this.h,
      this.scale,
      this.flat,
      this.turn,
      this.seen,
      this.pin,
    ])
      moves = spring.step(seconds) || moves;
    if (this.air) {
      this.fall(seconds);
      moves = true;
    } else moves = this.y.step(seconds) || moves;
    if (this.leaving) {
      this.x.x += this.x.v * seconds;
      moves = true;
      if (this.element.getBoundingClientRect().left > innerWidth + 20) {
        this.leaving();
        return false;
      }
    } else moves = this.x.step(seconds) || moves;
    this.draw();
    return moves;
  };

  private fall(seconds: number) {
    const { y } = this;
    y.x += y.v * seconds + (GRAVITY * seconds * seconds) / 2;
    y.v += GRAVITY * seconds;
    if (y.x < 0 || y.v < 0) return;
    const hit = y.v;
    y.x = 0;
    if (!this.open) {
      this.open = true;
      this.flat.v = hit * 0.0085;
      this.w.soft = this.h.soft = softFor(this.full.width - this.dot, 7);
      this.w.v = hit * 1.15;
    }
    y.v = -hit * HOP;
    if (y.v > -70) {
      y.v = 0;
      this.air = false;
    }
    this.stack.arrange();
  }

  private move() {
    if (lessMotion())
      for (const spring of [
        this.x,
        this.y,
        this.w,
        this.h,
        this.scale,
        this.seen,
        this.pin,
      ])
        spring.jump(spring.to);
    this.draw();
    if (!lessMotion()) run(this.step);
  }

  private draw() {
    const { x, y, dot, text, full } = this;
    const width = Math.max(dot, this.w.x);
    const height = Math.max(dot, this.h.x);
    const round = clamp(1 - (width - dot) / 40);
    // Fast things get a bit longer in the direction they move. Only the shell: the picture in it keeps its shape.
    const long = this.leaving
      ? 0
      : clamp(Math.abs(y.v) / 14000, 0, 0.12) * round;
    const flat = this.flat.x;
    const more = width - full.width;
    const { style } = this.element;
    // Up from behind the others, and gone behind them only when it is there.
    this.element.toggleAttribute(
      'data-hidden',
      this.deep && Math.abs(y.x - y.to) < 1,
    );
    style.left = `${this.left}px`;
    style.width = `${width}px`;
    style.height = `${height}px`;
    style.transform = `translate(${x.x - more * this.pin.x}px, ${y.x}px) scale(${this.scale.x}) translateY(${(flat * height) / 2}px) scale(${
      (1 + flat * 0.6 * (0.25 + 0.75 * round)) * (1 - long * 0.7)
    }, ${(1 - flat) * (1 + long)})`;
    this.icon.style.transform = `scale(${1 / (1 - long * 0.7)}, ${1 / (1 + long)}) rotate(${this.turn.x}rad)`;
    this.icon.style.opacity = String(clamp(this.seen.x));
    this.reveal(this.words, (width - dot - 20) / (text - dot - 20));
    if (this.button) {
      this.reveal(
        this.button,
        (width - text) / Math.max(1, full.width - text - 6),
      );
      // As wide as a longer one in front: its button stays at the right end.
      this.button.style.transform =
        more > 0 ? `translateX(${more * this.pin.x}px)` : '';
    }
  }

  /** They follow the real width, so the box and what is in it always belong together. */
  private reveal({ style }: HTMLElement, part: number) {
    const shown = clamp(part);
    style.opacity = String(shown * clamp(this.seen.x));
    style.filter = shown < 0.98 ? `blur(${(1 - shown) * 2}px)` : '';
  }
}

/** The newest is in front, the older ones are tucked in behind it. With the pointer or the focus on them they fan out. */
export class ToastStack {
  private toasts = new Map<number, Toast>();
  /** From the front to the back. */
  private order: number[] = [];
  private fanned = false;

  add(key: number, element: HTMLElement): () => void {
    const toast = new Toast(element, this);
    this.toasts.set(key, toast);
    toast.arrive();
    return () => void this.toasts.delete(key);
  }

  leave = (key: number, gone: () => void) => this.toasts.get(key)?.leave(gone);

  /** Returns how high all of them are together. */
  arrange(order = this.order, fanned = this.fanned): number {
    Object.assign(this, { order, fanned });
    const all = order.flatMap(key => this.toasts.get(key) ?? []);
    let above = 0;
    // One that is still in the air covers nothing. The others go to the back when it lands.
    const landed = all.findIndex(toast => toast.landed);
    const first = fanned || landed < 0 ? 0 : landed;
    all.forEach((toast, i) => {
      toast.place(
        Math.max(0, i - first),
        above,
        fanned,
        all[i < first ? i : first]!,
        20 - i,
      );
      above += toast.size.height + GAP;
    });
    if (all.length === 0) return 0;
    return fanned
      ? above - GAP
      : all[0]!.size.height + Math.min(all.length - 1, BEHIND) * EDGE;
  }

  measure() {
    for (const toast of this.toasts.values()) toast.measure();
  }
}
