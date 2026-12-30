/** A button goes to its other width when its key comes, goes or becomes another one. The answers have their own way: typing.spec.ts */
import { expect, test, type Page } from '@playwright/test';

import { open, sent, still, title, toasts } from './helpers';

type Frame = { at: number; width: number; height: number };

/** Notes the size of the first one in every frame. Call the result to get what was seen once nothing moves any more. */
async function watch(page: Page, selector: string) {
  await page.evaluate(selector => {
    const [frames, from]: [Frame[], number] = [[], performance.now()];
    Object.assign(window, { frames });
    const next = () => {
      const one = document.querySelector<HTMLElement>(selector);
      // Not getBoundingClientRect: a pressed one is drawn smaller.
      if (one)
        frames.push({
          at: performance.now() - from,
          width: parseFloat(getComputedStyle(one).width),
          height: one.offsetHeight,
        });
      if ((window as unknown as { frames: Frame[] }).frames === frames)
        requestAnimationFrame(next);
    };
    next();
  }, selector);
  return async () => {
    // What it does begins in the next frame.
    await page.evaluate(
      () =>
        new Promise(done =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );
    await still(page);
    const frames = await page.evaluate(() => {
      const { frames } = window as unknown as { frames: Frame[] };
      Object.assign(window, { frames: null });
      return frames;
    });
    return frames;
  };
}

/** From one width to the other, never back, never too far, and on the way in several frames. */
function glided(frames: Frame[], by: number) {
  const widths = frames.map(({ width }) => width);
  const [from, to] = [widths[0]!, widths.at(-1)!];
  expect(Math.abs(to - from)).toBeGreaterThan(by);
  const way = widths.map(width => (width - from) / (to - from));
  way.forEach((at, i) =>
    expect(at).toBeGreaterThanOrEqual((way[i - 1] ?? 0) - 0.001),
  );
  expect(Math.max(...way)).toBeLessThan(1.001);
  expect(way.filter(at => at > 0.02 && at < 0.98).length).toBeGreaterThan(2);
  expect(new Set(frames.map(({ height }) => height)).size).toBe(1);
}
function stayed(frames: Frame[]) {
  expect(frames.length).toBeGreaterThan(0);
  expect(new Set(frames.map(({ width }) => width)).size).toBe(1);
}

const OPENER = 'main [data-opener]';
const SEND = 'main [data-field] [data-slot=button]';
const ALL = '.full [aria-expanded]';
const undo = (nth: string) => `.toast:${nth} [data-toast-undo]`;

type Case = {
  scene: Parameters<typeof open>[1];
  which: string;
  by: number;
  before?: (page: Page) => Promise<unknown>;
  there: (page: Page) => Promise<unknown>;
  back: (page: Page) => Promise<unknown>;
};
const CASES: Record<string, Case> = {
  'the one that opens the pictures': {
    scene: 'inbox',
    which: OPENER,
    by: 8,
    there: page => page.locator('#note').focus(),
    back: page => page.locator('#note').blur(),
  },
  'Send, in the field': {
    scene: 'kinds',
    which: SEND,
    by: 20,
    before: async page => {
      await page.keyboard.press('Meta+6');
      await page.locator('#note[data-only]').fill('Hello');
    },
    there: page => page.locator('#list button').first().focus(),
    back: page => page.locator('#note').focus(),
  },
  'All answers, in full size': {
    scene: 'loose',
    which: ALL,
    by: 20,
    before: async page => {
      await page.keyboard.press('Meta+y');
      await expect(page.locator(ALL)).toBeVisible();
    },
    there: page => page.locator(ALL).click(),
    back: page => page.locator(ALL).click(),
  },
  'Undo, when there is a newer one': {
    scene: 'inbox',
    which: undo('nth-child(1)'),
    by: 20,
    before: page => page.keyboard.press('a'),
    there: page => page.keyboard.press('x'),
    back: page => page.keyboard.press('Meta+z'),
  },
};

for (const [name, { scene, which, by, before, there, back }] of Object.entries(
  CASES,
)) {
  test(`it glides there and back: ${name}`, async ({ page }) => {
    await open(page, scene);
    await before?.(page);
    await still(page);
    let seen = await watch(page, which);
    await there(page);
    const away = await seen();
    glided(away, by);
    seen = await watch(page, which);
    await back(page);
    const again = await seen();
    glided(again, by);
    expect(again.at(-1)!.width).toBeCloseTo(away[0]!.width, 1);
  });

  test(`with reduced motion it is there at once: ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, scene);
    await before?.(page);
    await still(page);
    const seen = await watch(page, which);
    await there(page);
    expect(new Set((await seen()).map(({ width }) => width)).size).toBe(2);
  });
}

test('it turns around where it is', async ({ page }) => {
  await open(page, 'inbox');
  await still(page);
  const pairs = await page.evaluate(async opener => {
    const field = document.querySelector<HTMLElement>('#note')!;
    const width = () =>
      parseFloat(getComputedStyle(document.querySelector(opener)!).width);
    const pairs: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const before = width();
      if (i % 2) field.blur();
      else field.focus();
      pairs.push([before, width()]);
      for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame);
    }
    return pairs;
  }, OPENER);
  for (const [before, after] of pairs)
    expect(Math.abs(after - before)).toBeLessThan(1);
  const all = pairs.flat();
  expect(
    all.some(
      width => width > Math.min(...all) + 1 && width < Math.max(...all) - 1,
    ),
  ).toBe(true);
});

// "media" has one that is answered in words: there the field gets the focus once the button is there.
for (const [scene, numbers] of [
  ['wide', [1, 2, 3, 2]],
  ['media', [2, 1, 2, 1]],
] as const)
  test(`nothing glides when a question opens, or another one: ${scene}`, async ({
    page,
  }) => {
    // Every size a button ever has, from the first frame on.
    await page.addInitScript(() => {
      const sizes = new Map<Element, Set<string>>();
      Object.assign(window, { sizes });
      const next = () => {
        for (const one of document.querySelectorAll(
          'main .key-room:not(.keyed *)',
        ))
          sizes.set(
            one,
            (sizes.get(one) ?? new Set()).add(getComputedStyle(one).width),
          );
        requestAnimationFrame(next);
      };
      next();
    });
    const most = () =>
      page.evaluate(() =>
        [
          ...(window as unknown as { sizes: Map<Element, Set<string>> }).sizes,
        ].map(([one, all]) => `${one.textContent}: ${[...all].join(', ')}`),
      );
    await open(page, scene);
    await still(page);
    const first = await page.evaluate(() =>
      [
        ...(
          window as unknown as { sizes: Map<Element, Set<string>> }
        ).sizes.values(),
      ]
        .map(all => [...all].map(parseFloat))
        .map(all => Math.max(...all) - Math.min(...all)),
    );
    // Its letters are a bit wider or narrower once the font is there, up to 0.125 px on Linux. A glide is more than 10.
    expect(
      Math.max(...first),
      `at the start: ${(await most()).join(' | ')}`,
    ).toBeLessThan(0.5);
    let all = 0;
    for (const from of ['title', 'note']) {
      for (const number of numbers) {
        if (from === 'note') await page.locator('#note').focus();
        await still(page);
        await page.evaluate(() =>
          (window as unknown as { sizes: Map<Element, unknown> }).sizes.clear(),
        );
        await page.keyboard.press(`Meta+${number}`);
        await still(page);
        // The one that was left had its own size before.
        const seen = await page.evaluate(() =>
          [...(window as unknown as { sizes: Map<Element, Set<string>> }).sizes]
            .filter(([one]) => one.isConnected)
            .map(([, all]) => all.size),
        );
        all += seen.length;
        expect(
          Math.max(1, ...seen),
          `${from}, ${number}: ${(await most()).join(' | ')}`,
        ).toBe(1);
      }
    }
    // Not every question has one.
    expect(all).toBeGreaterThan(5);
  });

test('what goes down after an answer stays as it was', async ({ page }) => {
  await open(page, 'inbox');
  await page.locator('#note').focus();
  await page.keyboard.type('Fine');
  await still(page);
  const width = await page
    .locator(OPENER)
    .evaluate(one => getComputedStyle(one).width);
  const seen = await watch(page, '.card [data-slot=button]:has(.with-space)');
  await page.keyboard.press('Meta+Enter');
  const frames = await seen();
  stayed(frames);
  expect(frames[0]!.width).toBeCloseTo(parseFloat(width), 1);
});

for (const side of ['left', 'right'] as const) {
  for (const [name, { scene, which, before, there }] of Object.entries(
    CASES,
  ).slice(0, 2)) {
    for (const when of ['at rest', 'on its way']) {
      test(`a slow click at its ${side} edge counts, ${when}: ${name}`, async ({
        page,
      }) => {
        await open(page, scene);
        await before?.(page);
        await still(page);
        await there(page);
        if (when === 'at rest') await still(page);
        // Fifty times slower, so the button goes down at a known place on the way.
        else
          expect(
            await page.evaluate(async () => {
              await new Promise(requestAnimationFrame);
              const all = document
                .getAnimations()
                .filter(
                  animation =>
                    (animation as CSSTransition).transitionProperty ===
                    'grid-template-columns',
                );
              for (const animation of all) animation.playbackRate = 0.02;
              return all.length;
            }),
          ).toBeGreaterThan(0);
        await page.evaluate(
          which =>
            addEventListener(
              'click',
              ({ target }) =>
                Object.assign(window, {
                  hit: !!(target as Element).closest(which),
                }),
              { capture: true },
            ),
          which,
        );
        const box = await page.locator(which).evaluate(one => {
          const { left, right, top, height } = one.getBoundingClientRect();
          return { left, right, y: top + height / 2 };
        });
        // Pressed, a button is 1.5 % smaller on each side.
        await page.mouse.move(
          side === 'left' ? box.left + 4 : box.right - 4,
          box.y,
        );
        await page.mouse.down();
        await page.waitForTimeout(350);
        await page.mouse.up();
        expect(
          await page.evaluate(
            () => (window as unknown as { hit?: boolean }).hit,
          ),
        ).toBe(true);
        if (which === SEND)
          expect(await sent(page)).toMatchObject([{ note: 'Hello' }]);
        else await expect(page.getByRole('dialog')).toBeVisible();
      });
    }
  }
}

test('words that wrap stay on their lines while it glides', async ({
  page,
}) => {
  // In a column this narrow the button that opens the pictures just fits.
  for (const [width, text] of [
    [1440, 100],
    [700, 100],
    [420, 100],
    [360, 100],
    [320, 100],
    [640, 200],
    [420, 200],
    [320, 200],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'wide');
    await page.addStyleTag({ content: `html { font-size: ${text}% }` });
    await expect(title(page)).toBeVisible();
    for (const act of ['focus', 'blur'] as const) {
      const seen = await watch(page, OPENER);
      await page
        .locator('#note')
        .evaluate((note, act) => (note as HTMLElement)[act](), act);
      expect(
        new Set((await seen()).map(({ height }) => height)).size,
        `${width}, ${text} %, ${act}`,
      ).toBe(1);
    }
  }
});

test('the toasts still end where they belong', async ({ page }) => {
  await open(page, 'inbox');
  for (const key of ['a', 'x']) {
    await page.keyboard.press(key);
    await still(page);
  }
  const right = () =>
    toasts(page)
      .last()
      .evaluate(one => Math.round(one.getBoundingClientRect().right));
  const before = await right();
  await page.keyboard.press('Meta+z');
  await still(page);
  await expect(toasts(page)).toHaveCount(1);
  expect(await right()).toBe(before);
});

for (const fanned of [false, true])
  test(`a toast goes straight to its place when it gets its key back${fanned ? ', fanned out' : ''}`, async ({
    page,
  }) => {
    await open(page, 'inbox');
    for (const key of ['a', 'x']) {
      await page.keyboard.press(key);
      await still(page);
    }
    if (fanned) {
      await toasts(page).last().hover();
      await still(page);
    }
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const next = () => {
        const { left, width } = document
          .querySelector('.toast:nth-child(1) [data-toast-icon]')!
          .getBoundingClientRect();
        seen.push(left + width / 2);
        requestAnimationFrame(next);
      };
      next();
    });
    await page.keyboard.press('Meta+z');
    await expect(toasts(page)).toHaveCount(1);
    await still(page);
    const seen = await page.evaluate(
      () => (window as unknown as { seen: number[] }).seen,
    );
    const [from, to] = [seen[0]!, seen.at(-1)!];
    // Not past its place on either side.
    expect(Math.max(...seen)).toBeLessThan(Math.max(from, to) + 2);
    expect(Math.min(...seen)).toBeGreaterThan(Math.min(from, to) - 2);
  });
