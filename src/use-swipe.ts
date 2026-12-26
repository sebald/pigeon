import { useEffect, useRef } from "react";
import { noSwipe, swipe } from "./swipe";

function scrollsSideways(target: EventTarget | null): boolean {
  for (let element = target instanceof Element ? target : null; element; element = element.parentElement) {
    if (element.scrollWidth <= element.clientWidth) continue;
    const { overflowX } = getComputedStyle(element);
    if (overflowX === "auto" || overflowX === "scroll") return true;
  }
  return false;
}

export function useSwipe(blocked: () => boolean, onSwipe: (direction: "left" | "right") => void) {
  const latest = useRef({ blocked, onSwipe });
  latest.current = { blocked, onSwipe };

  useEffect(() => {
    let state = noSwipe;
    function onWheel(event: WheelEvent) {
      // WebKit says when "natural scrolling" is off. Then the numbers mean the other direction.
      const natural = (event as { webkitDirectionInvertedFromDevice?: boolean }).webkitDirectionInvertedFromDevice ?? true;
      const [next, direction] = swipe(state, {
        dx: natural ? event.deltaX : -event.deltaX,
        dy: event.deltaY,
        at: event.timeStamp,
        blocked: event.ctrlKey || latest.current.blocked() || scrollsSideways(event.target),
      });
      state = next;
      if (direction) latest.current.onSwipe(direction);
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);
}
