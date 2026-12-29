import { lessMotion, setting, time } from './motion';

/** Comes in the way everything new does: a short way from the right. The same as .glides in app.css, for what is already there. */
export function glide(elements: Element[]) {
  elements.forEach((element, i) => {
    const how = {
      duration: time('--time-arrive'),
      delay: i * 40,
      easing: setting('--ease'),
      fill: 'backwards',
    } as const;
    element.animate(
      lessMotion()
        ? { opacity: [0, 1] }
        : { opacity: [0, 1], transform: ['translateX(1.5rem)', 'none'] },
      how,
    );
  });
}
