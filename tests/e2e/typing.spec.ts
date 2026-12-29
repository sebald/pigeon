/** While one types, an answer has no key and is only as wide as its words. See src/key-room.ts. */
import { expect, test, type Page } from '@playwright/test';

import { open, sent, still, title } from './helpers';

const NAMES = ['Yes, merge it', 'Not yet', 'See my comments', 'Show me'];
const button = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name, exact: true });

type Box = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
};
const boxes = (page: Page, what: string) =>
  page.locator(`main :is(${what})`).evaluateAll(all =>
    all.map((one): Box => {
      const { left, right, top, bottom, width } = one.getBoundingClientRect();
      return { left, right, top, bottom, width };
    }),
  );
const ANSWERS = '[data-option] [data-slot=button]';
/** Everything that has to stay where it is. */
const REST =
  '#note, [data-field], [data-shot], figcaption p, [data-page], [data-footer]';
const close = (one: number[], other: number[]) =>
  one.forEach((value, i) =>
    expect(Math.abs(value - other[i]!)).toBeLessThan(0.6),
  );

/** Into the note field without a key, so that also "&letters=off" can be tested. */
const type = async (page: Page) => {
  await page.locator('#note').focus();
  await still(page);
};

for (const [name, more] of [
  ['with letters', ''],
  ['without letters', '&letters=off'],
  ['with Return chosen', '&accept=return'],
] as const) {
  test(`only the words while one types, everything again afterwards, ${name}`, async ({
    page,
  }) => {
    await open(page, 'pull-request', more);
    const before = await boxes(page, ANSWERS);
    const rest = await boxes(page, REST);
    const keys = await button(page, 'Yes, merge it').getAttribute(
      'aria-keyshortcuts',
    );

    await type(page);
    const typing = await boxes(page, ANSWERS);
    const words = await page.locator(`main ${ANSWERS}`).evaluateAll(all =>
      all.map(one => {
        const range = document.createRange();
        range.selectNodeContents(one.firstChild!);
        const { left, right } = range.getBoundingClientRect();
        const box = one.getBoundingClientRect();
        return [left - box.left, box.right - right];
      }),
    );
    for (const [left, right] of words) close([left!, right!], [20, 20]);
    expect(typing[0]!.width).toBeLessThan(before[0]!.width - 15);
    // They close up, with the same gap as always.
    close([typing[0]!.left], [before[0]!.left]);
    for (let i = 1; i < typing.length; i++)
      close([typing[i]!.left - typing[i - 1]!.right], [8]);
    for (const box of typing)
      expect(Math.min(box.width, box.bottom - box.top)).toBeGreaterThanOrEqual(
        24,
      );
    expect(await boxes(page, REST)).toEqual(rest);
    expect(
      await button(page, 'Yes, merge it').getAttribute('aria-keyshortcuts'),
    ).toBe(keys);

    await page.keyboard.press('Escape');
    await still(page);
    expect(await boxes(page, ANSWERS)).toEqual(before);
  });
}

test('Send beside the field is only its words when one leaves it, and nothing else moves', async ({
  page,
}) => {
  await open(page, 'pull-request');
  await type(page);
  await page.keyboard.type('Looks good');
  await still(page);
  const [send] = await boxes(page, '[data-note] [data-slot=button]');
  const rest = await boxes(page, REST);

  await page.keyboard.press('Escape');
  await still(page);
  const [left] = await boxes(page, '[data-note] [data-slot=button]');
  expect(left!.width).toBeLessThan(send!.width - 15);
  close([left!.right], [send!.right]);
  expect(await boxes(page, REST)).toEqual(rest);

  await type(page);
  expect(await boxes(page, '[data-note] [data-slot=button]')).toEqual([send]);
  // Clicked while one types: it doesn't get away from under the pointer.
  await button(page, 'Send as my own answer').click();
  expect(await sent(page)).toMatchObject([
    { option: null, note: 'Looks good' },
  ]);
});

test('nothing else moves in between, in no window: no line breaks at another place', async ({
  page,
}) => {
  for (const [scene, width] of [
    ['pull-request', 700],
    ['pull-request', 560],
    ['pull-request', 320],
    ['many', 700],
    ['many', 320],
    ['inbox', 1200],
    ['wide', 1440],
    ['three', 1440],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, scene);
    await still(page);
    const moved = await page.evaluate(
      ({ rest, answers }) => {
        const all = [...document.querySelectorAll<HTMLElement>('main .keyed')];
        const look = () =>
          JSON.stringify([
            [...document.querySelectorAll(`main :is(${rest})`)].map(one =>
              one.getBoundingClientRect(),
            ),
            [...document.querySelectorAll(`main ${answers}`)].map(one => [
              one.getBoundingClientRect().top,
              one.getBoundingClientRect().bottom,
            ]),
          ]);
        const before = look();
        const wrong: number[] = [];
        for (const place of all) place.style.transition = 'none';
        for (let i = 0; i <= 200; i++) {
          for (const place of all)
            place.style.setProperty('--typing', String(i / 200));
          if (look() !== before) wrong.push(i / 200);
        }
        return { wrong, answers: all.length };
      },
      { rest: REST, answers: ANSWERS },
    );
    expect(moved.answers).toBeGreaterThan(1);
    expect(moved.wrong, `${scene}, ${width}`).toEqual([]);
  }
});

test('below pictures the answers stay on their shared line', async ({
  page,
}) => {
  for (const [scene, side] of [
    ['inbox', 'left'],
    ['wide', 'right'],
  ] as const) {
    // Not beside the words in a smaller window, but below them.
    await page.setViewportSize({
      width: side === 'left' ? 1200 : 1440,
      height: 900,
    });
    await open(page, scene);
    const [before, rest] = [
      await boxes(page, ANSWERS),
      await boxes(page, REST),
    ];
    await type(page);
    const typing = await boxes(page, ANSWERS);
    close(
      typing.map(box => box[side]),
      before.map(box => box[side]),
    );
    typing.forEach((box, i) =>
      expect(box.width).toBeLessThan(before[i]!.width - 15),
    );
    expect(await boxes(page, REST)).toEqual(rest);
  }
});

for (const how of ['while one types', 'while they grow'] as const) {
  for (const name of NAMES) {
    test(`a slow click ${how} takes the answer it began on: ${name}`, async ({
      page,
    }) => {
      await open(page, 'pull-request');
      await type(page);
      // Fifty times slower, so the button goes down at a known place on the way.
      if (how === 'while they grow') {
        const slowed = await page.evaluate(async () => {
          (document.activeElement as HTMLElement).blur();
          await new Promise(requestAnimationFrame);
          const all = document
            .getAnimations()
            .filter(
              animation =>
                (animation as CSSTransition).transitionProperty === '--typing',
            );
          for (const animation of all) animation.playbackRate = 0.02;
          return all.length;
        });
        expect(slowed).toBe(NAMES.length);
      }
      await page.evaluate(() =>
        addEventListener(
          'pointerdown',
          ({ target }) =>
            Object.assign(window, {
              began: (target as Element).closest('button')?.textContent ?? '',
            }),
          { once: true, capture: true },
        ),
      );
      // At its left end: the ones before it would push it away from there.
      const { x, y } = await button(page, name).evaluate(one => {
        const box = one.getBoundingClientRect();
        return { x: box.left + 8, y: box.top + box.height / 2 };
      });
      await page.mouse.move(x, y);
      await page.mouse.down();
      const pressed = await boxes(page, ANSWERS);
      await page.waitForTimeout(how === 'while they grow' ? 1500 : 300);
      // Pressed it gets a bit smaller, but its middle stays.
      const middles = (all: Box[]) =>
        all.map(box => (box.left + box.right) / 2);
      close(middles(await boxes(page, ANSWERS)), middles(pressed));
      await page.mouse.up();

      expect(
        await page.evaluate(
          () => (window as unknown as { began: string }).began,
        ),
      ).toContain(name);
      if (name === 'Yes, merge it')
        await expect(page.getByRole('alertdialog')).toBeVisible();
      else
        expect(await sent(page)).toMatchObject([
          {
            option: {
              'Not yet': 'no',
              'See my comments': 'comments',
              'Show me': 'show',
            }[name],
          },
        ]);
    });
  }
}

test('let go beside it, they grow anyway', async ({ page }) => {
  await open(page, 'pull-request');
  const before = await boxes(page, ANSWERS);
  await type(page);
  await button(page, 'Not yet').hover();
  await page.mouse.down();
  await page.mouse.move(700, 400);
  await page.mouse.up();
  await expect(page.locator('[data-still-typing]')).toHaveCount(0);
  await still(page);
  // The pressed one has the focus, so it has the key of Cmd + Return now.
  const pressed = await boxes(page, ANSWERS);
  expect(pressed[1]!.width).toBeGreaterThan(before[1]!.width + 10);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await still(page);
  expect(await boxes(page, ANSWERS)).toEqual(before);
  expect(await sent(page)).toEqual([]);
});

test("they turn around where they are, and typing doesn't wait", async ({
  page,
}) => {
  await open(page, 'pull-request');
  const [wide] = await boxes(page, ANSWERS);
  await type(page);
  const [narrow] = await boxes(page, ANSWERS);
  const seen = await page.evaluate(async answers => {
    const field = document.querySelector<HTMLElement>('#note')!;
    const width = () =>
      document.querySelector(`main ${answers}`)!.getBoundingClientRect().width;
    const pairs: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame);
      const before = width();
      if (i % 2) field.focus();
      else field.blur();
      pairs.push([before, width()]);
    }
    return pairs;
  }, ANSWERS);
  for (const [before, after] of seen)
    expect(Math.abs(after - before)).toBeLessThan(1);
  expect(
    seen.some(([at]) => at > narrow!.width + 1 && at < wide!.width - 1),
  ).toBe(true);
  await page.locator('#note').focus();
  await page.keyboard.type('at once');
  await expect(page.locator('#note')).toHaveValue('at once');
});

test('with reduced motion they have their other size at once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'pull-request');
  const [wide] = await boxes(page, ANSWERS);
  const widths = await page.evaluate(answers => {
    const field = document.querySelector<HTMLElement>('#note')!;
    const width = () =>
      document.querySelector(`main ${answers}`)!.getBoundingClientRect().width;
    field.focus();
    const typing = width();
    field.blur();
    return [typing, width()];
  }, ANSWERS);
  expect(widths[0]).toBeLessThan(wide!.width - 15);
  expect(widths[1]).toBe(wide!.width);
});

test('after an answer the next question has its keys from the start', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+ArrowDown');
  await type(page);
  await page.keyboard.type('Not now');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Which title screen?');
  expect(
    await page
      .locator('main .keyed')
      .evaluateAll(all =>
        all.map(one => getComputedStyle(one).getPropertyValue('--typing')),
      ),
  ).toEqual(['0', '0', '0', '0']);
  // What goes down is still as it was.
  const copy = await page
    .locator('.card .keyed:not(.keyed-in-field)')
    .evaluateAll(all =>
      all.map(one => getComputedStyle(one).getPropertyValue('--typing')),
    );
  expect(copy.every(value => value === '1')).toBe(true);
});

test('a key never gives away more room than it has, or WebKit makes its answer wider for a moment', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?scene=inbox&accept=return');
  await page.locator('#title').waitFor();
  await page.locator('#note').focus();
  await still(page);
  // In every frame, from the first letter to the end of the glide.
  const least = page.evaluate(async () => {
    let least = Infinity;
    const start = performance.now();
    while (performance.now() - start < 600) {
      const key = document.querySelector('main .keyed[data-wider] kbd');
      if (key) {
        const { width, marginLeft, marginRight } = getComputedStyle(key);
        least = Math.min(
          least,
          parseFloat(width) + parseFloat(marginLeft) + parseFloat(marginRight),
        );
      }
      await new Promise(requestAnimationFrame);
    }
    return least;
  });
  await page.keyboard.type('h');
  expect(await least).toBeGreaterThan(-0.1);
  expect(await least).toBeLessThan(100);
});
