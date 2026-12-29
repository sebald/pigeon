import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, test } from 'vitest';

test('every component has its own story', () => {
  const stories = globSync('stories/components/*.stories.tsx').map(file =>
    readFileSync(file, 'utf8'),
  );
  const missing = globSync('src/components/**/*.tsx')
    .filter(file => {
      const path = file.replace('src/components/', '').replace('.tsx', '');
      return !stories.some(story => story.includes(`src/components/${path}'`));
    })
    .map(file => basename(file));
  expect(missing).toEqual([]);
});

test('every story is written out, Storybook leaves out what a helper function returns', () => {
  const hidden = globSync('stories/**/*.stories.tsx').flatMap(file =>
    [
      ...readFileSync(file, 'utf8').matchAll(
        /^export const (\w+) = (?!meta\.story\()/gm,
      ),
    ].map(([, name]) => `${basename(file)}: ${name}`),
  );
  expect(hidden).toEqual([]);
});
