import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

import { open, still } from './helpers';

/** How much of the fade is there, and whether it lies exactly on the edge. */
const edge = (page: Page, box: string, side: 'top' | 'bottom') =>
  page.locator(`${box} > .edge[data-edge=${side}]`).evaluate(element => {
    const [own, around] = [
      element.getBoundingClientRect(),
      element.parentElement!.getBoundingClientRect(),
    ];
    const layers = [...element.children].map(layer => getComputedStyle(layer));
    return {
      there: element.hasAttribute('data-away')
        ? 0
        : Number(layers.at(-1)!.opacity),
      blurs: layers.map(layer => layer.backdropFilter),
      off: Math.round(
        element.dataset.edge === 'top'
          ? own.top - around.top
          : own.bottom - around.bottom,
      ),
      wide: Math.round(own.width) === element.parentElement!.clientWidth,
      sideways:
        element.parentElement!.scrollWidth > element.parentElement!.clientWidth,
    };
  });
const scroll = (page: Page, box: string, to: 'start' | 'middle' | 'end') =>
  page.locator(box).evaluate((element, to) => {
    element.scrollTop =
      { start: 0, middle: 0.5, end: 1 }[to] *
      (element.scrollHeight - element.clientHeight);
  }, to);
const all = {
  there: 1,
  blurs: ['blur(0.5px)', 'blur(1px)', 'blur(2px)', 'blur(4px)', 'none'],
  off: 0,
  wide: true,
  sideways: false,
};

const LIST = '#list .scrolls';

test('the list fades and blurs only where one can scroll on', async ({
  page,
}) => {
  await open(page, 'many');
  await expect.poll(() => edge(page, LIST, 'top')).toMatchObject({ there: 0 });
  await expect.poll(() => edge(page, LIST, 'bottom')).toEqual(all);
  await scroll(page, LIST, 'middle');
  await expect.poll(() => edge(page, LIST, 'top')).toEqual(all);
  await expect.poll(() => edge(page, LIST, 'bottom')).toEqual(all);
  await scroll(page, LIST, 'end');
  await expect
    .poll(() => edge(page, LIST, 'bottom'))
    .toMatchObject({ there: 0 });
});

test('a list that fits has no fade', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page, 'inbox');
  for (const side of ['top', 'bottom'] as const)
    await expect.poll(() => edge(page, LIST, side)).toMatchObject({ there: 0 });
});

test('the question and a dialog fade the same way', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 480 });
  await open(page, 'inbox');
  await scroll(page, 'main [data-page]', 'middle');
  for (const side of ['top', 'bottom'] as const)
    await expect.poll(() => edge(page, 'main [data-page]', side)).toEqual(all);
  await page.keyboard.press('Meta+,');
  // While it opens, everything in it is a bit smaller.
  await still(page);
  await scroll(page, '[role=dialog]', 'middle');
  const header = (await page
    .locator('[data-slot=dialog-header]')
    .boundingBox())!.height;
  await expect
    .poll(() => edge(page, '[role=dialog]', 'top'))
    .toEqual({ ...all, off: Math.round(header) });
  await expect.poll(() => edge(page, '[role=dialog]', 'bottom')).toEqual(all);
});

for (const [name, keys] of [
  ['Settings', 'Meta+,'],
  ['Keys', '?'],
] as const) {
  test(`${name}: the title and Close stay while the rest scrolls, also with the arrow keys`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 480 });
    await open(page, 'inbox');
    await page.keyboard.press(keys);
    await still(page);
    const dialog = page.getByRole('dialog', { name });
    const close = dialog.getByRole('button', { name: 'Close' });
    const before = await close.boundingBox();
    const scrolled = () => dialog.evaluate(element => element.scrollTop);
    await close.focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(scrolled).toBeGreaterThan(0);
    await scroll(page, '[role=dialog]', 'end');
    expect(await close.boundingBox()).toEqual(before);
    await close.click();
    await expect(dialog).toBeHidden();
  });
}

test('with the keyboard nothing in the settings stays under the title', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 480 });
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    const [top, header] = await page.evaluate(() => {
      const focused = document.activeElement!;
      const header = document.querySelector('[data-slot=dialog-header]')!;
      return header.contains(focused)
        ? [1, 0]
        : [
            focused.getBoundingClientRect().top,
            header.getBoundingClientRect().bottom,
          ];
    });
    expect(top).toBeGreaterThanOrEqual(header!);
  }
});

test('in a very low window the title scrolls along', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 256 });
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await scroll(page, '[role=dialog]', 'middle');
  await expect(page.locator('[data-slot=dialog-header]')).not.toBeInViewport();
  await expect.poll(() => edge(page, '[role=dialog]', 'top')).toEqual(all);
});

for (const [width, height] of [
  [1440, 900],
  [1000, 600],
  [500, 700],
] as const) {
  test(`the empty inbox doesn't scroll, ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'empty');
    const further = () =>
      page.evaluate(() =>
        [document.querySelector('main')!, document.documentElement].map(
          box => box.scrollHeight - box.clientHeight,
        ),
      );
    expect(await further()).toEqual([0, 0]);
    // Also while the pigeon comes up.
    await still(page);
    expect(await further()).toEqual([0, 0]);
    await expect
      .poll(() => edge(page, 'main', 'bottom'))
      .toMatchObject({ there: 0 });
  });
}

test('in one column the fade is at the edge of the window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 500, height: 600 });
  await open(page, 'many');
  await page.evaluate(() => scrollTo(0, 300));
  const top = page.locator(`${LIST} > .edge[data-edge=top]`);
  await expect
    .poll(() =>
      top.evaluate(element => [
        element.getBoundingClientRect().top,
        getComputedStyle(element.lastElementChild!).opacity,
      ]),
    )
    .toEqual([0, '1']);
});

test("what gets the focus by keyboard doesn't stay under the fade", async ({
  page,
}) => {
  await open(page, 'many');
  await page.locator('#list [aria-current]').focus();
  for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowDown');
  const free = () =>
    page.locator('#list [aria-current]').evaluate(row => {
      const [own, box] = [
        row.getBoundingClientRect(),
        row.closest('.scrolls')!.getBoundingClientRect(),
      ];
      return own.top >= box.top + 55 && own.bottom <= box.bottom - 55;
    });
  await expect.poll(free).toBe(true);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`at the edge itself nothing shines through, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 1000, height: 560 });
    await open(page, 'many');
    // Letters, pictures and a grey row pass below it.
    for (const box of [LIST, 'main [data-page]']) {
      for (const top of [16, 60, 97, 130]) {
        await page
          .locator(box)
          .evaluate((element, top) => void (element.scrollTop = top), top);
        await expect
          .poll(() => edge(page, box, 'top'))
          .toMatchObject({ there: 1 });
        const { x, y, width, height } = (await page
          .locator(box)
          .boundingBox())!;
        for (const at of [Math.ceil(y), Math.floor(y + height) - 4]) {
          const strip = await page.screenshot({
            clip: { x, y: at, width, height: 4 },
          });
          const { channels } = await sharp(strip).removeAlpha().stats();
          for (const { min, max } of channels)
            expect(max - min, `${box} at ${top}`).toBeLessThanOrEqual(3);
        }
      }
    }
  });
}
