import { expect, test, type Page } from '@playwright/test';

import type { Swipe } from '../../src/swipe';
import { list, open, still, title } from './helpers';

const swipe = (page: Page, ...swipes: Swipe[]) =>
  page.evaluate(all => {
    for (const one of all)
      (window as unknown as { pigeon: { swipe(s: Swipe): void } }).pigeon.swipe(
        one,
      );
  }, swipes);
const left = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate(e => Math.round(e.getBoundingClientRect().left));

test('the list and the question follow the fingers, and go on or back when they lift', async ({
  page,
}) => {
  await open(page, 'inbox');
  const width = await left(page, 'main');
  const size = () =>
    page.locator('main').evaluate(e => (e as HTMLElement).offsetWidth);
  const before = await size();
  await swipe(page, { kind: 'move', x: -40 }, { kind: 'move', x: -100 });
  expect(await left(page, '#list')).toBe(-100);
  expect(await left(page, 'main')).toBe(width - 100);
  expect(await size()).toBe(before); // nothing is laid out again meanwhile

  await swipe(page, { kind: 'end', x: -100, speed: 0 }); // stopped before the middle: back
  await still(page);
  expect(await left(page, '#list')).toBe(0);
  await expect(list(page)).toBeVisible();

  await swipe(
    page,
    { kind: 'move', x: -200 },
    { kind: 'end', x: -200, speed: 0 },
  );
  await expect(list(page)).toBeHidden();
  await still(page);
  expect(await left(page, 'main')).toBe(0);
  expect(
    await page
      .locator('#list, main, .sender')
      .evaluateAll(all =>
        all.map(e => e.getAttribute('style')).filter(Boolean),
      ),
  ).toEqual([]);
});

test('a short flick is enough, also while the list is still moving', async ({
  page,
}) => {
  await open(page, 'inbox');
  await swipe(
    page,
    { kind: 'move', x: -25 },
    { kind: 'end', x: -25, speed: -0.6 },
  );
  await page.waitForTimeout(60);
  const halfway = await left(page, '#list');
  await swipe(page, { kind: 'move', x: 10 });
  expect(await left(page, '#list')).toBeGreaterThan(halfway - 60); // from there, it doesn't jump
  await swipe(page, { kind: 'end', x: 10, speed: 0.6 });
  await expect(list(page)).toBeVisible();
  await still(page);
  expect(await left(page, '#list')).toBe(0);
});

test('nothing moves behind a dialog, and in one column it opens and closes at the end', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await swipe(
    page,
    { kind: 'move', x: -250 },
    { kind: 'end', x: -250, speed: -1 },
  );
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeVisible();

  await page.setViewportSize({ width: 500, height: 800 });
  await swipe(
    page,
    { kind: 'move', x: -80 },
    { kind: 'end', x: -80, speed: -1 },
  );
  await expect(list(page)).toBeHidden();
  await expect(title(page)).toBeVisible();
});
