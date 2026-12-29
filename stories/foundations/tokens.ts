import colors from '../../design/colors.css?raw';
import app from '../../src/app.css?raw';
import { contrast, read, type Theme, type Token } from './css';
import { PURPOSE, type Pair } from './words';

export const tokens = read(colors, app);

/** The list is narrower in a small window. */
export const smallListWidth =
  /^@media \(width < 68\.75em\) \{\s*:root \{\s*--list-width: ([^;]+);/m.exec(
    app,
  )?.[1];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const purposeOf = ({ name, note }: Token) =>
  capital(note ?? PURPOSE[name] ?? '');

/** "gray: with a hint of violet", without the name. */
export const aboutHue = (hue: string) =>
  capital(
    (tokens.steps.find(step => step.hue === hue)?.above ?? '').replace(
      new RegExp(`^${hue}[:,]?\\s*`),
      '',
    ),
  );

const code = Object.values(
  import.meta.glob<string>('../../src/**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('\n');
/** Whether anything but its own definition names it, as a variable or as one of Tailwind's classes. */
export function isUsed(name: string): boolean {
  const end = '(?![\\w-])';
  const utility = name.replace(/^radius-/, 'rounded-');
  return (
    new RegExp(`--${name}${end}(?!:)`).test(colors + app + code) ||
    (/^(rounded|text|font|ease|shadow)-/.test(utility) &&
      new RegExp(`(?<![\\w-])${utility}${end}`).test(code))
  );
}

/** A value in words: `color-mix(in oklab, var(--recommend) 14%, var(--surface))` is "14 % recommend in surface". */
export function inWords(value: string): string {
  const plain = value.replace(/var\(--([\w-]+)\)/g, '$1');
  const [, one, share, other, otherShare] =
    /^color-mix\(in \w+, ([^ ,]+)(?: ([\d.]+)%)?, ([^ ,]+)(?: ([\d.]+)%)?\)$/.exec(
      plain,
    ) ?? [];
  if (!one) return plain;
  if (other === 'transparent') return `${share} % ${one}, see-through`;
  if (share) return `${share} % ${one} in ${other}`;
  return otherShare
    ? `${one} with ${otherShare} % ${other}`
    : `half ${one}, half ${other}`;
}

/** All variables of one theme. On an element they count for everything inside of it, so light and dark can be seen side by side. */
export const variablesOf = (theme: Theme) => ({
  ...Object.fromEntries(
    Object.entries(tokens.valuesIn[theme]).map(([name, value]) => [
      `--${name}`,
      value,
    ]),
  ),
  colorScheme: theme,
});

const canvas = document
  .createElement('canvas')
  .getContext('2d', { willReadFrequently: true })!;
/** What one sees when these lie on top of each other, the last one on top. The browser works them out, so `color-mix()` and see-through colours count too. */
function paint(theme: Theme, layers: string[]): number[] {
  const probe = document.createElement('i');
  for (const [name, value] of Object.entries(variablesOf(theme)))
    probe.style.setProperty(name, value);
  document.body.append(probe);
  canvas.clearRect(0, 0, 1, 1);
  for (const layer of layers) {
    probe.style.color = layer;
    canvas.fillStyle = getComputedStyle(probe).color;
    canvas.fillRect(0, 0, 1, 1);
  }
  probe.remove();
  return [...canvas.getImageData(0, 0, 1, 1).data];
}

/** As #rrggbb, or nothing if one can see through it. */
export function hexOf(theme: Theme, name: string): string | undefined {
  const [r = 0, g = 0, b = 0, alpha] = paint(theme, [`var(--${name})`]);
  return alpha === 255
    ? `#${[r, g, b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
    : undefined;
}

/** The fill of a key, as in Key.tsx. */
export const capOf = (front: string) =>
  `color-mix(in oklab, var(--${front}) 12%, transparent)`;

export function contrastOf(theme: Theme, { front, back, key }: Pair): number {
  const below = [`var(--${back})`, ...(key ? [capOf(front)] : [])];
  return contrast(
    paint(theme, below).slice(0, 3),
    paint(theme, [...below, `var(--${front})`]).slice(0, 3),
  );
}
