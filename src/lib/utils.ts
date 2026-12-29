import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** Our own text sizes, see app.css. Without them it takes `text-key` for a colour, and drops it when a real one follows. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title', 'title-small', 'dialog', 'body', 'small', 'tag', 'key'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
