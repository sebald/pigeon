import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

import {
  block,
  contrast,
  pointsTo,
  read,
  roleOf,
  type Theme,
} from '../../stories/foundations/css';
import {
  PRINCIPLES,
  type Principle,
} from '../../stories/foundations/principles';
import {
  FONTS,
  PURPOSE,
  SIGNS,
  SIZES,
  TEXT,
  WEIGHTS,
} from '../../stories/foundations/words';

const colors = readFileSync('design/colors.css', 'utf8');
const app = readFileSync('src/app.css', 'utf8');
const tokens = read(colors, app);
const {
  steps,
  roles,
  aliases,
  shadows,
  times,
  curves,
  lengths,
  fonts,
  sizes,
  radii,
  utilities,
  rest,
  valuesIn,
} = tokens;
const code = globSync('src/**/*.tsx').map(file => readFileSync(file, 'utf8'));

test('every value in the CSS is on one of the pages under Foundations or Motion', () => {
  expect(rest).toEqual([]);
  // Counted without our own reader, in case that one misses some.
  const top = [colors, app.slice(0, app.indexOf('@layer base'))]
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^@media[\s\S]*?^\}/gm, '');
  const names = new Set(
    [...top.matchAll(/--([\w-]+):/g)]
      .map(([, name]) => name!)
      .filter(name => !name.endsWith('--line-height')),
  );
  const shown = [
    steps,
    roles,
    aliases,
    shadows,
    times,
    curves,
    lengths,
    fonts,
    sizes,
    radii,
    utilities,
  ]
    .flat()
    .map(({ name }) => name);
  expect([...names].filter(name => !shown.includes(name))).toEqual([]);
});

test('the comments in the CSS stay with their value', () => {
  const [one, two, three] = block(
    ':root {\n  /* about a */\n  --a: 1px; /* a; really */\n  --b:\n    0 1px,\n    0 2px;\n  color-scheme: light;\n  --c: 2px;\n}\n@media print {\n  :root {\n    --d: 1px;\n  }\n}\n',
    ':root',
  );
  expect([one, two, three]).toEqual([
    { name: 'a', value: '1px', above: 'about a', note: 'a; really' },
    { name: 'b', value: '0 1px, 0 2px' },
    { name: 'c', value: '2px' },
  ]);
});

test('everything says what it is for', () => {
  // The other names only point to a role, which says it.
  const need = [
    roles,
    aliases.filter(
      ({ name }) =>
        ![valuesIn.light, valuesIn.dark].every(values =>
          pointsTo(values[name]!),
        ),
    ),
    shadows,
    times,
    curves,
    lengths,
    radii,
  ].flat();
  expect(
    need
      .filter(({ name, note }) => !note && !PURPOSE[name])
      .map(({ name }) => name),
  ).toEqual([]);
  expect(
    Object.keys(PURPOSE).filter(
      name => !need.some(token => token.name === name),
    ),
  ).toEqual([]);
  expect(Object.keys(FONTS).sort()).toEqual(
    fonts.map(({ name }) => name).sort(),
  );
  expect(Object.keys(SIZES).sort()).toEqual(
    sizes.map(({ name }) => name).sort(),
  );
});

test('the weights are the ones the app uses', () => {
  const used = new Set(
    code.flatMap(
      text =>
        text.match(
          /\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/g,
        ) ?? [],
    ),
  );
  used.add('font-normal'); // what everything is without one of them
  expect([...used].sort()).toEqual(Object.keys(WEIGHTS).sort());
});

/** What stands between quotes. A template is cut at the quotes in it, its branches are never on together. */
const stringsIn = (text: string) =>
  [...text.matchAll(/"([^"]*)"|'([^'\n]*)'|`([^`]*)`/g)].flatMap(
    ([, double, single, template]) =>
      (double ?? single ?? template ?? '').split(/['"]/),
  );

test('every colour that text has in the app is measured, and so is every pair in one class name', () => {
  const known = [...TEXT.flatMap(({ pairs }) => pairs), ...SIGNS];
  const names = [...tokens.roles, ...aliases].map(({ name }) => name);
  for (const { front, back } of known)
    expect(names).toEqual(expect.arrayContaining([front, back]));

  const colour = (name: string) =>
    utilities
      .find(utility => utility.name === `color-${name}`)
      ?.value.slice(6, -1);
  const missing = new Set<string>();
  for (const theme of ['light', 'dark'] as Theme[]) {
    const same = (one: string, other: string) =>
      roleOf(tokens, one, theme) === roleOf(tokens, other, theme);
    for (const classes of code.flatMap(stringsIn)) {
      const found = (kind: string) =>
        [
          ...classes.matchAll(
            new RegExp(`(?<![\\w:-])${kind}-([a-z-]+)(?![\\w/-])`, 'g'),
          ),
        ].flatMap(([, name]) => colour(name!) ?? []);
      for (const front of found('text')) {
        if (!known.some(pair => same(pair.front, front))) missing.add(front);
        for (const back of found('bg'))
          if (
            !known.some(
              pair => same(pair.front, front) && same(pair.back, back),
            )
          )
            missing.add(`${front} on ${back}`);
      }
    }
  }
  expect([...missing]).toEqual([]);
});

test('contrast is counted as in WCAG', () => {
  expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21);
  expect(contrast([118, 118, 118], [255, 255, 255])).toBeCloseTo(4.54, 2);
  expect(valuesIn.dark.ink).not.toBe(valuesIn.light.ink);
});

test('every principle still quotes its section word for word', () => {
  const principles: readonly Principle[] = PRINCIPLES;
  const gone = principles
    .flatMap(({ from }) => from)
    .filter(({ file, section, quote }) => {
      const text = readFileSync(file, 'utf8')
        .split(/^#+ /m)
        .find(part => part.startsWith(`${section}\n`));
      return !text?.replaceAll('**', '').includes(quote);
    });
  expect(gone).toEqual([]);
});
