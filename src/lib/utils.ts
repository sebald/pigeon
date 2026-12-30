import { clsx, type ClassValue } from 'clsx';
import { defineConfig } from 'cva/config';
import { extendTailwindMerge } from 'tailwind-merge';

/** Our own text sizes, see app.css. Without them it takes `text-key` for a colour, and drops it when a real one follows. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title', 'title-small', 'dialog', 'body', 'small', 'tag', 'key'],
    },
  },
});

export const { cva, cx } = defineConfig({
  cx: (...inputs: ClassValue[]) => twMerge(clsx(inputs)),
});

export const cn = cx;

export type { ClassValue, VariantProps } from 'cva';
export { getSchema } from 'cva/tools';
