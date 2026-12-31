// Ctrl + C. Left alone it would end Node at once, without cleaning up. Only ignored, it would be lost whenever the
// program that runs at that moment doesn't stop by it, and the release would go on. So it is remembered.
import { setImmediate } from 'node:timers/promises';

let stopped = false;

export function rememberStop() {
  process.on('SIGINT', () => {
    stopped = true;
  });
}

/** Before everything that others can see, and before the build. */
export async function goOn() {
  // While another program runs, Node hears nothing. It gets to the signal in here.
  await setImmediate();
  await setImmediate();
  if (stopped)
    throw new Error(
      'Stopped with Ctrl + C. How to go on: "Recover without repeating a release" in .github/RELEASING.md',
    );
}
