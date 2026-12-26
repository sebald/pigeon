import { lessMotion, time } from "./motion";
import { clamp, run, share, softFor, Spring } from "./spring";

/** px per second². Real gravity, no curve. */
const GRAVITY = 8600;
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
  private wait = 0;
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
    const part = (name: string) => element.querySelector<HTMLElement>(`[data-toast-${name}]`);
    this.icon = part("icon")!;
    this.body = part("content")!;
    this.words = part("words")!;
    this.button = this.body.querySelector("button");
    this.measure();
    this.w = new Spring(this.dot, 380);
    this.h = new Spring(this.dot, 380);
  }

  get size() {
    return this.full;
  }

  measure() {
    this.dot = this.icon.offsetWidth;
    this.full = { width: this.dot + this.body.offsetWidth, height: Math.max(this.dot, this.body.offsetHeight) };
    this.text = this.dot + this.words.offsetWidth;
    this.left = this.element.parentElement!.clientWidth - this.full.width;
  }

  arrive() {
    if (lessMotion()) {
      this.open = true;
      this.element.animate({ opacity: [0, 1] }, time("--time-fade"));
      return;
    }
    // Together with the question that comes up, see departure.ts.
    this.wait = time("--time-mark") / 1000;
    this.y.x = BELOW;
    this.y.v = -Math.sqrt(2 * GRAVITY * (BELOW + HIGH));
    this.turn.x = -0.5;
    this.air = true;
    this.move();
  }

  /** `at`: how many are in front of it, `above`: the room they need when all are fanned out. */
  place(at: number, above: number, fanned: boolean, front: Toast) {
    const covered = at > 0 && !fanned;
    this.element.style.zIndex = String(20 - at);
    this.element.toggleAttribute("data-hidden", covered && at > BEHIND);
    this.element.toggleAttribute("data-behind", covered);
    const { width, height } = covered ? front.full : this.full;
    if (!this.air) {
      this.x.to = covered ? front.left - this.left : 0;
      this.y.to = fanned ? -above : -EDGE * at;
      this.scale.to = covered ? 1 - 0.05 * at : 1;
    }
    this.seen.to = covered ? 0 : 1;
    if (this.open) {
      this.w.to = width;
      this.h.to = height;
    }
    this.move();
  }

  /** As it is, out to the right. */
  leave(gone: () => void) {
    if (this.leaving) return;
    this.leaving = gone;
    this.element.removeAttribute("data-hidden");
    if (lessMotion()) {
      void this.element.animate({ opacity: [1, 0] }, { duration: time("--time-fade"), fill: "forwards" }).finished.then(gone, gone);
      return;
    }
    this.air = false;
    this.y.to = this.y.x;
    this.seen.to = 1;
    this.x.v = OUT;
    this.move();
  }

  private readonly step = (seconds: number): boolean => {
    if (!this.element.isConnected) return false;
    if (this.wait > 0 && !this.leaving) {
      this.wait -= seconds;
      return true;
    }
    let moves = false;
    for (const spring of [this.w, this.h, this.scale, this.flat, this.turn, this.seen]) moves = spring.step(seconds) || moves;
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
      this.flat.v = hit * 0.011;
      this.w.soft = this.h.soft = softFor(this.full.width - this.dot, 7);
      this.w.v = hit * 1.5;
      this.stack.hit(this, hit);
    }
    y.v = -hit * HOP;
    if (y.v > -70) {
      y.v = 0;
      this.air = false;
    }
    this.stack.arrange();
  }

  /** Something landed on it. */
  pressed(hit: number) {
    this.flat.v += hit * 0.006;
    this.move();
  }

  private move() {
    if (lessMotion()) for (const spring of [this.x, this.y, this.w, this.h, this.scale, this.seen]) spring.jump(spring.to);
    this.draw();
    if (!lessMotion()) run(this.step);
  }

  private draw() {
    const { x, y, dot, text, full } = this;
    const width = Math.max(dot, this.w.x);
    const height = Math.max(dot, this.h.x);
    const round = clamp(1 - (width - dot) / 40);
    // Fast things get a bit longer in the direction they move. Only the shell: the picture in it keeps its shape.
    const long = this.leaving ? 0 : clamp(Math.abs(y.v) / 14000, 0, 0.12) * round;
    const flat = this.flat.x;
    const { style } = this.element;
    style.left = `${this.left}px`;
    style.width = `${width}px`;
    style.height = `${height}px`;
    style.transform = `translate(${x.x}px, ${y.x}px) scale(${this.scale.x}) translateY(${(flat * height) / 2}px) scale(${
      (1 + flat * 0.6 * (0.25 + 0.75 * round)) * (1 - long * 0.7)
    }, ${(1 - flat) * (1 + long)})`;
    this.icon.style.transform = `scale(${1 / (1 - long * 0.7)}, ${1 / (1 + long)}) rotate(${this.turn.x}rad)`;
    this.icon.style.opacity = String(clamp(this.seen.x));
    this.reveal(this.words, (width - dot - 20) / (text - dot - 20));
    if (this.button) this.reveal(this.button, (width - text) / Math.max(1, full.width - text - 6));
  }

  /** They follow the real width, so the box and what is in it always belong together. */
  private reveal({ style }: HTMLElement, part: number) {
    const shown = clamp(part);
    style.opacity = String(shown * clamp(this.seen.x));
    style.filter = shown < 0.98 ? `blur(${(1 - shown) * 2}px)` : "";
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
    const all = order.flatMap((key) => this.toasts.get(key) ?? []);
    let above = 0;
    all.forEach((toast, i) => {
      toast.place(i, above, fanned, all[0]!);
      above += toast.size.height + GAP;
    });
    if (all.length === 0) return 0;
    return fanned ? above - GAP : all[0]!.size.height + Math.min(all.length - 1, BEHIND) * EDGE;
  }

  measure() {
    for (const toast of this.toasts.values()) toast.measure();
  }

  hit(by: Toast, speed: number) {
    const below = this.toasts.get(this.order[1]!);
    if (below && below !== by) below.pressed(speed);
  }
}
