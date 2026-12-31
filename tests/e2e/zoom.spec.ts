import { expect, test, type Page } from '@playwright/test';

import type { Demo } from '../../src/demo';
import { open, still, title } from './helpers';

// View, Larger and Smaller. A browser has what the app's zoom does to the page: a window
// of 1200 px at 200 % is a viewport of 600 px. `?zoom` is what the app tells the page.

/** Where macOS draws the red, yellow and green buttons, in the window's points. They never scale. */
const BUTTONS = { left: 22, top: 16, right: 82, bottom: 30 };

async function zoomed(
  page: Page,
  [width, height]: readonly [number, number],
  percent: number,
  more = '',
) {
  const factor = percent / 100;
  await page.setViewportSize({
    width: Math.round(width / factor),
    height: Math.round(height / factor),
  });
  await open(page, 'inbox', `&zoom=${percent}${more}`);
  await still(page);
  // In one column the question is brought into view, the list and its button are above it.
  await page.evaluate(() => scrollTo(0, 0));
}

/** In the window's points. */
async function inWindow(page: Page, selector: string, percent: number) {
  const box = (await page.locator(selector).first().boundingBox())!;
  const factor = percent / 100;
  return {
    left: box.x * factor,
    top: box.y * factor,
    right: (box.x + box.width) * factor,
    bottom: (box.y + box.height) * factor,
  };
}

const clear = (box: typeof BUTTONS) =>
  box.left >= BUTTONS.right || box.top >= BUTTONS.bottom;

const toList = '[aria-label^="Question list"]';

for (const size of [
  [1200, 800],
  [480, 480],
] as const) {
  for (const percent of [80, 100, 150, 200]) {
    const at = `${size.join(' by ')} at ${percent} %`;

    test(`${at}: the button for the list is beside the window's buttons`, async ({
      page,
    }) => {
      await zoomed(page, size, percent, '&update');
      const button = await inWindow(page, toList, percent);
      expect(clear(button)).toBe(true);
      // Level with them, as far as the window's top edge lets it.
      const middle = (button.top + button.bottom) / 2;
      expect(middle).toBeCloseTo(Math.max(23, 14 * (percent / 100)), 0);
      // Nothing lies on top of it, so it can be clicked.
      expect(
        await page.locator(toList).evaluate(element => {
          const { x, y, width, height } = element.getBoundingClientRect();
          const on = document.elementFromPoint(x + width / 2, y + height / 2);
          return element.contains(on);
        }),
      ).toBe(true);
    });

    test(`${at}: without the list the sender is beside it, on the same line`, async ({
      page,
    }) => {
      await zoomed(page, size, percent);
      await page.locator(toList).click();
      await still(page);
      await page.evaluate(() => scrollTo(0, 0));
      const button = await inWindow(page, toList, percent);
      const sender = await inWindow(page, '.sender span', percent);
      expect(clear(sender)).toBe(true);
      expect(sender.left).toBeGreaterThanOrEqual(button.right);
      // Where the line wraps, the first one sits higher than the button, as it does without zoom.
      const middle = (sender.top + sender.bottom) / 2;
      const level = Math.abs(middle - (button.top + button.bottom) / 2);
      if (size[0] > 480 || percent < 150) expect(level).toBeLessThanOrEqual(2);
      else expect(middle).toBeGreaterThan(button.top);
    });
  }
}

test('the list follows the fingers as far as they go, also zoomed', async ({
  page,
}) => {
  await zoomed(page, [1600, 900], 200);
  await page.evaluate(() =>
    (window as unknown as { pigeon: Demo }).pigeon.swipe({
      kind: 'move',
      // macOS counts in the window's points.
      x: -100,
    }),
  );
  expect((await page.locator('#list').boundingBox())!.x).toBeCloseTo(-50, 0);
});

test('chosen while Pigeon is open, the page makes room at once', async ({
  page,
}) => {
  await zoomed(page, [1200, 800], 100);
  const before = await page.locator(toList).boundingBox();
  await page.evaluate(() =>
    (window as unknown as { pigeon: Demo }).pigeon.zoom(200),
  );
  await expect
    .poll(async () => (await page.locator(toList).boundingBox())!.x)
    .toBeCloseTo(before!.x / 2, 0);
});

test('two fingers move a large picture as far as they go, also zoomed', async ({
  page,
}) => {
  await open(page, 'wide', '&zoom=200');
  await page.keyboard.press('Space');
  const large = page.getByRole('dialog').locator('img');
  await expect(large).toBeVisible();
  for (let i = 0; i < 4; i++)
    await page.getByRole('button', { name: 'Zoom in' }).click();
  await still(page);
  const before = (await large.boundingBox())!.x;
  await page.mouse.move(600, 300);
  // WebKit counts in the window's points, whatever the zoom.
  await page.mouse.wheel(-60, 0);
  await expect
    .poll(async () => (await large.boundingBox())!.x - before)
    .toBeCloseTo(30, 0);
});

test('dragging a large picture goes by where the pointer is', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('Space');
  const large = page.getByRole('dialog').locator('img');
  await expect(large).toBeVisible();
  for (let i = 0; i < 4; i++)
    await page.getByRole('button', { name: 'Zoom in' }).click();
  await still(page);
  // As if movementX counted something else than the page's pixels.
  await page.evaluate(() =>
    Object.defineProperty(MouseEvent.prototype, 'movementX', {
      get: () => 999,
    }),
  );
  const before = (await large.boundingBox())!.x;
  await page.mouse.move(600, 300);
  await page.mouse.down();
  await page.mouse.move(630, 300, { steps: 3 });
  await page.mouse.up();
  expect((await large.boundingBox())!.x - before).toBeCloseTo(30, 0);
});

// 480 by 480 at 200 % leaves 240 px, and the bar below the picture takes nearly all of them.
for (const scene of ['inbox', 'video'] as const) {
  test(`the x of full size can be clicked in the lowest window, ${scene}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 240, height: 240 });
    await open(page, scene, '&zoom=200');
    await title(page).focus();
    await page.keyboard.press('Meta+y');
    const full = page.getByRole('dialog');
    await expect(full).toBeVisible();
    await still(page);
    // A real click: it fails if something lies on top of the button.
    await full.getByRole('button', { name: 'Close' }).click({ timeout: 3000 });
    await expect(full).toBeHidden();
  });
}
