import { useLayoutEffect, useRef, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils";
import { lessMotion } from "../motion";
import { run, Spring } from "../spring";

type Props = {
  /** Which way it grows and shrinks. */
  side?: "height" | "width";
  /** Inside of a button or a line of text. */
  as?: "div" | "span";
  className?: string;
  inner?: string;
  children: ReactNode;
};

/** As large as what is in it. When that changes, it doesn't jump there, it goes there, and pushes what is around it along. */
export function Grow({ side = "height", as: Tag = "div", className, inner, children, ...rest }: Props & Record<`data-${string}`, unknown>) {
  const outer = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const box = outer.current!;
    const content = box.firstElementChild!;
    // Not getBoundingClientRect: a dialog that is still coming up is smaller than its layout.
    const natural = () => (side === "height" ? (content as HTMLElement).offsetHeight : (content as HTMLElement).offsetWidth);
    const size = new Spring(natural(), 520);
    const step = (seconds: number) => {
      if (!box.isConnected) return false;
      const moves = size.step(seconds);
      // Free again when it is there, so that nothing is cut off, like the glow of the focus.
      Object.assign(box.style, { [side]: moves ? `${size.x}px` : "", overflow: moves ? "clip" : "" });
      return moves;
    };
    const observer = new ResizeObserver(() => {
      const next = natural();
      if (next === size.to) return;
      size.to = next;
      if (lessMotion()) return size.jump(next);
      Object.assign(box.style, { [side]: `${size.x}px`, overflow: "clip" });
      run(step);
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [side]);

  return (
    <Tag ref={outer as Ref<never>} className={className} {...rest}>
      <Tag className={cn(side === "height" ? "flow-root" : "block w-max", inner)}>{children}</Tag>
    </Tag>
  );
}
