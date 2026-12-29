import { expect, test, type Page } from '@playwright/test';

import { capsOf, open, sent, still, title } from './helpers';

const opener = (page: Page) => page.locator('main [data-opener]');
const full = (page: Page) => page.getByRole('dialog');
const down = async (page: Page, times: number) => {
  for (let n = 0; n < times; n++) await page.keyboard.press('Meta+ArrowDown');
};

test.describe('the button says what there is', () => {
  for (const [name, scene, steps, words] of [
    ['one picture', 'wide', 1, 'Open picture'],
    ['pictures of the answers', 'wide', 0, 'Open 4 pictures'],
    ['a video', 'video', 0, 'Play video'],
    ['pictures and a video', 'mixed', 0, 'Open all 3'],
    ['several answers', 'loose', 0, 'Open picture'],
    ['parts', 'loose', 1, 'Open picture'],
    ['own words', 'media', 0, 'Open picture'],
    ['pictures and a video of the question', 'media', 1, 'Open all 3'],
    ['several videos', 'media', 2, 'Open 2 videos'],
    ['an answered one', 'answered', 0, 'Open 3 pictures'],
  ] as const) {
    test(`${name}: ${words}`, async ({ page }) => {
      await open(page, scene);
      // The order of the list isn't what this is about.
      if (scene === 'wide')
        await page.locator(`[data-row="${steps ? 39 : 40}"]`).click();
      else await down(page, steps);
      await expect(opener(page)).toHaveText(new RegExp(`^${words}`));
      await opener(page).click();
      await expect(full(page)).toBeVisible();
      expect(await sent(page)).toEqual([]);
    });
  }
});

test('without media there is no button and no key', async ({ page }) => {
  await open(page, 'pull-request');
  await expect(opener(page)).toHaveCount(0);
  await page.keyboard.press('Space');
  await page.keyboard.press('Meta+y');
  await expect(full(page)).toHaveCount(0);
  await expect(title(page)).toHaveText('Merge the date picker fix?');
});

test('it stands on a line of its own: below the text, above the pictures, in line with both', async ({
  page,
}) => {
  await open(page, 'wide');
  const [text, button, pictures] = await Promise.all(
    ['#context', 'main [data-opener]', 'main ul:has([data-shot])'].map(
      async at => (await page.locator(at).boundingBox())!,
    ),
  );
  expect(button!.y - (text!.y + text!.height)).toBeGreaterThanOrEqual(12);
  expect(pictures!.y - (button!.y + button!.height)).toBeGreaterThanOrEqual(16);
  expect(button!.x).toBeCloseTo(text!.x, 0);
  expect(button!.x).toBeCloseTo(pictures!.x, 0);
});

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
] as const) {
  test(`it takes a line, but four pictures are still seen at once: ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'wide');
    await still(page);
    await expect(page.locator('main [data-shot]')).toHaveCount(4);
    expect(
      await page
        .locator('[data-page]')
        .evaluate(element => element.scrollHeight - element.clientHeight),
    ).toBeLessThanOrEqual(1);
  });
}

test('it starts with the recommended one, and is grey', async ({ page }) => {
  await open(page, 'wide');
  const grey = await page
    .getByRole('button', { name: "Keep today's" })
    .evaluate(button => getComputedStyle(button).backgroundColor);
  await expect(opener(page)).toHaveCSS('background-color', grey);
  await opener(page).click();
  await expect(
    full(page).getByRole('button', { name: /^A/, pressed: true }),
  ).toBeVisible();
});

test.describe('Cmd + Y', () => {
  test('while writing: opens, closes, and one writes on', async ({ page }) => {
    await open(page, 'wide');
    await page.keyboard.press('n');
    await page.keyboard.type('A bit ');
    await page.keyboard.press('Meta+y');
    await expect(full(page)).toBeVisible();
    await page.keyboard.press('Meta+y');
    await expect(full(page)).toBeHidden();
    await expect(page.locator('#note')).toBeFocused();
    await page.keyboard.type('darker');
    await expect(page.locator('#note')).toHaveValue('A bit darker');
    expect(await sent(page)).toEqual([]);
  });

  test('with the focus on Yes or No it opens the picture and answers nothing', async ({
    page,
  }) => {
    await open(page, 'wide');
    await page.locator('[data-row="39"]').click();
    await page.keyboard.press('ArrowRight');
    const no = page
      .locator('main')
      .getByRole('button', { name: 'No, remove it' });
    await expect(no).toBeFocused();
    await page.keyboard.press('Meta+y');
    await expect(full(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(no).toBeFocused();
    expect(await sent(page)).toEqual([]);
  });

  test('from the list: a row, and what else is there, get the focus back', async ({
    page,
  }) => {
    await open(page, 'wide');
    await page.keyboard.press('Meta+ArrowLeft');
    const row = page.locator('[data-row="40"]');
    const tab = page.locator('#list').getByRole('tab', { selected: true });
    for (const place of [row, tab]) {
      await place.focus();
      await page.keyboard.press('Meta+y');
      await expect(full(page)).toBeVisible();
      await page.keyboard.press('Meta+y');
      await expect(place).toBeFocused();
    }
    expect(await sent(page)).toEqual([]);
  });

  test('in the middle of the parts: back to the part one is at', async ({
    page,
  }) => {
    await open(page, 'loose');
    await down(page, 1);
    await page.keyboard.press('a');
    const part = page.getByRole('heading', { name: /How long should it be/ });
    await expect(part).toBeFocused();
    for (const key of ['Meta+y', 'Space']) {
      await page.keyboard.press(key);
      await expect(full(page)).toBeVisible();
      await page.keyboard.press(key);
      await expect(part).toBeFocused();
    }
  });

  test('opens the picture that has the focus, or whose answer has it, and goes back there', async ({
    page,
  }) => {
    await open(page, 'wide');
    const picture = page.locator('main [data-shot="2"]');
    await picture.focus();
    await page.keyboard.press('Meta+y');
    await expect(
      full(page).getByRole('button', { name: /^B/, pressed: true }),
    ).toBeVisible();
    await page.keyboard.press('Meta+y');
    await expect(picture).toBeFocused();
    const answer = page.locator('main').getByRole('button', { name: 'Use C' });
    await answer.focus();
    await page.keyboard.press('Meta+y');
    await expect(
      full(page).getByRole('button', { name: /^C/, pressed: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(answer).toBeFocused();
  });
});

test('the button by keyboard: Return and Space open, the focus comes back to it', async ({
  page,
}) => {
  await open(page, 'wide');
  for (const key of ['Enter', 'Space']) {
    await opener(page).focus();
    await page.keyboard.press(key);
    await expect(full(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener(page)).toBeFocused();
  }
});

test.describe('a key held a bit too long while closing does nothing below', () => {
  async function closeHeld(page: Page) {
    await page.keyboard.press('Meta+y');
    await expect(full(page)).toBeVisible();
    // The first one closes, the others are what a held key does.
    for (let n = 0; n < 4; n++) {
      await page.keyboard.down('Space');
      await page.waitForTimeout(60);
    }
    await page.keyboard.up('Space');
    await expect(full(page)).toBeHidden();
  }

  test('no answer, and the next tap still presses it', async ({ page }) => {
    await open(page, 'wide');
    await page.locator('[data-row="39"]').click();
    const no = page
      .locator('main')
      .getByRole('button', { name: 'No, remove it' });
    await no.focus();
    await closeHeld(page);
    await expect(no).toBeFocused();
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('Space');
    await expect.poll(() => sent(page)).toHaveLength(1);
  });

  test('no restart', async ({ page }) => {
    await open(page, 'wide', '&update');
    const restart = page.getByRole('button', { name: /Restart/ });
    await restart.focus();
    await closeHeld(page);
    await expect(restart).toBeFocused();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { pigeon: { restarts: number } }).pigeon
            .restarts,
      ),
    ).toBe(0);
  });

  test('Return held on Close neither sends the note nor writes into it', async ({
    page,
  }) => {
    await open(page, 'wide');
    await page.keyboard.press('n');
    await page.keyboard.type('ab');
    await page.keyboard.press('Meta+y');
    await full(page)
      .getByRole('button', { name: /^Close/ })
      .focus();
    for (let n = 0; n < 4; n++) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(60);
    }
    await page.keyboard.up('Enter');
    await expect(full(page)).toBeHidden();
    await expect(page.locator('#note')).toBeFocused();
    await expect(page.locator('#note')).toHaveValue('ab');
    expect(await sent(page)).toEqual([]);
  });

  test('a button held from the start is still pressed once', async ({
    page,
  }) => {
    await open(page, 'wide');
    await page.locator('[data-row="39"]').click();
    await page
      .locator('main')
      .getByRole('button', { name: 'No, remove it' })
      .focus();
    for (let n = 0; n < 3; n++) await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    await expect.poll(() => sent(page)).toHaveLength(1);
  });
});

test('it shows Space only where Space opens the pictures, otherwise Cmd + Y', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.locator('[data-row="39"]').click();
  await expect(title(page)).toBeFocused();
  await expect.poll(() => capsOf(opener(page))).toEqual(['Space']);
  await page.keyboard.press('ArrowRight'); // on "No", there Space would answer
  await expect.poll(() => capsOf(opener(page))).toEqual(['⌘Y']);
  await page.keyboard.press('n');
  await expect.poll(() => capsOf(opener(page))).toEqual(['⌘Y']);
  await page.keyboard.press('Escape');
  await expect.poll(() => capsOf(opener(page))).toEqual(['Space']);
  await page.keyboard.press('Meta+ArrowLeft'); // from the list it works too
  await expect.poll(() => capsOf(opener(page))).toEqual(['Space']);
  await page.locator('main [data-shot="0"]').focus();
  await expect.poll(() => capsOf(opener(page))).toEqual(['Space']);
});

test('the hints below no longer say it a second time', async ({ page }) => {
  await open(page, 'wide');
  await expect(page.locator('[data-footer]')).toContainText('next question');
  await expect(page.locator('[data-footer]')).not.toContainText('full size');
});

for (const font of [150, 200]) {
  test(`320 px and ${font} % text together: no word breaks, and a key stays in its cap`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, 'wide');
    await page.addStyleTag({
      content: `html { font-size: ${font}% !important }`,
    });
    await still(page);
    const broken = await opener(page).evaluate(button => {
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const found: string[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        for (const word of node.textContent!.matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const rects = [...range.getClientRects()];
          const cap =
            node.parentElement!.closest('kbd')?.getBoundingClientRect() ??
            button.getBoundingClientRect();
          if (
            new Set(rects.map(({ top }) => Math.round(top))).size > 1 ||
            rects.some(
              ({ left, right }) => left < cap.left || right > cap.right,
            )
          )
            found.push(word[0]);
        }
      return found;
    });
    expect(broken).toEqual([]);
    const box = (await opener(page).boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });
}

for (const [name, size, font] of [
  ['320 px', { width: 320, height: 640 }, ''],
  ['200 % text', { width: 1280, height: 800 }, '200%'],
] as const) {
  test(`${name}: the whole button is there, on one line`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, 'wide');
    if (font)
      await page.addStyleTag({
        content: `html { font-size: ${font} !important }`,
      });
    await still(page);
    await opener(page).scrollIntoViewIfNeeded();
    const box = (await opener(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(
      await opener(page).evaluate(
        button => button.scrollWidth - button.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}
