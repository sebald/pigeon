import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { open } from './helpers';

/** Where each part of every tile is, from the start of its own tile and from the top of the page. */
const places = (page: Page) =>
  page.locator('main li[data-option]:has(figure)').evaluateAll(tiles =>
    tiles.map(tile => {
      const left = tile.getBoundingClientRect().left;
      const at = (part: string) => {
        const box = tile.querySelector(part)!.getBoundingClientRect();
        return {
          x: Math.round(box.left - left),
          y: Math.round(box.top),
          right: Math.round(tile.getBoundingClientRect().right - box.right),
          bottom: Math.round(box.bottom),
        };
      };
      const [picture, words, button] = [
        at('figure > div'),
        at('figcaption b'),
        at('figcaption button'),
      ];
      return { picture, words, button, text: at('figcaption > div') };
    }),
  );

const looks: { scene: Scene; width: number; beside: boolean }[] = [
  { scene: 'mixed', width: 1200, beside: false },
  { scene: 'inbox', width: 1200, beside: false },
  { scene: 'mixed', width: 1680, beside: true },
  { scene: 'wide', width: 1000, beside: true },
];

for (const { scene, width, beside } of looks) {
  test(`${scene}, ${width} px: pictures, words and answers are in line, however long a text is`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, scene);
    const caption = page.locator('main figcaption p + p').first();
    await expect(caption).toBeVisible();

    const inLine = async () => {
      const tiles = await places(page);
      for (const top of new Set(tiles.map(({ picture }) => picture.y))) {
        const row = tiles.filter(({ picture }) => picture.y === top);
        const [first, ...others] = row;
        for (const tile of others) {
          expect(tile.words.y).toBe(first!.words.y);
          expect(tile.button.y).toBe(first!.button.y);
          expect(beside ? tile.button.right : tile.button.x).toBe(
            beside ? first!.button.right : first!.button.x,
          );
        }
        for (const { button, text } of row)
          if (!beside) expect(button.y).toBeGreaterThanOrEqual(text.bottom);
      }
      return Math.max(...tiles.map(({ text }) => text.bottom - text.y));
    };
    const before = await inLine();

    await caption.evaluate(
      element =>
        (element.textContent =
          'Says a lot more about this one than the others do about theirs, so that it needs several lines'),
    );
    await expect
      .poll(async () =>
        (await places(page)).some(
          ({ text }) => text.bottom - text.y > before + 15,
        ),
      )
      .toBe(true);
    await inLine();
    const lost = await page
      .locator('main [data-page]')
      .evaluate(element => element.scrollWidth - element.clientWidth);
    expect(lost).toBe(0);
  });
}

test('each answer is one stop for the arrow keys, also with a video', async ({
  page,
}) => {
  await open(page, 'mixed');
  const stops = await page
    .locator('main [data-stop]')
    .evaluateAll(all => all.map(element => element.getAttribute('data-stop')));
  expect(stops).toEqual(['today', 'A', 'B']);
});

test('the recommended picture says so below it, only that one', async ({
  page,
}) => {
  await open(page, 'wide');
  const says = page.locator('main').getByText('Recommended', { exact: true });
  await expect(says).toHaveCount(1);
  const recommended = page.locator('main li[data-option=A]');
  await expect(recommended.locator('figcaption p').first()).toHaveText(
    'ARecommended',
  );
  const picture = (await recommended.locator('img').first().boundingBox())!;
  const word = (await recommended
    .getByText('Recommended', { exact: true })
    .boundingBox())!;
  expect(word.y).toBeGreaterThanOrEqual(picture.y + picture.height);
});
