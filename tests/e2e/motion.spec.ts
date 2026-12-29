/** What moves, and that everything ends where it belongs. How it moves: DESIGN.md, "Motion". */
import { expect, test, type Page } from '@playwright/test';

import {
  arrive,
  field,
  list,
  open,
  sent,
  still,
  title,
  toasts,
  update,
  withdraw,
} from './helpers';

type Frame = { at: number; value: number };

/** Notes something in every frame. Call the result to get what was seen. */
async function watch(page: Page, look: () => number | null) {
  await page.evaluate(source => {
    const read = new Function(`return (${source})()`) as () => number | null;
    const frames: Frame[] = [];
    Object.assign(window, { frames });
    const from = performance.now();
    const next = () => {
      const value = read();
      if (value !== null) frames.push({ at: performance.now() - from, value });
      requestAnimationFrame(next);
    };
    next();
  }, look.toString());
  return () =>
    page.evaluate(() => (window as unknown as { frames: Frame[] }).frames);
}

const place = async (page: Page) => {
  const box = (await toasts(page).last().boundingBox())!;
  return {
    right: Math.round(box.x + box.width),
    bottom: Math.round(box.y + box.height),
  };
};
const nothingLeft = (page: Page) =>
  expect(page.locator('.card, .ducks, .toast[data-leaving]')).toHaveCount(0);

test('the toast is always at the same place, whatever the next question looks like', async ({
  page,
}) => {
  for (const scene of ['kinds', 'inbox'] as const) {
    await open(page, scene);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Meta+Enter');
      // One that asks again.
      if (await page.getByRole('alertdialog').isVisible())
        await page.keyboard.press('Meta+Shift+Enter');
      if (i === 3) break;
      await still(page);
      expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
    }
  }
});

test('one sees what was chosen, also if the first frame after it takes long', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.evaluate(() => {
    const seen = { from: 0, to: 0, toast: 0 };
    Object.assign(window, { seen });
    const slow = () => {
      const until = performance.now() + 250;
      while (performance.now() < until);
      seen.from = performance.now();
      requestAnimationFrame(look);
    };
    const look = () => {
      const toast = document.querySelector('.toast');
      if (
        !seen.toast &&
        toast &&
        toast.getBoundingClientRect().top < innerHeight
      )
        seen.toast = performance.now();
      if (!seen.to && !document.querySelector('.card'))
        seen.to = performance.now();
      if (!seen.to || !seen.toast) requestAnimationFrame(look);
    };
    addEventListener('keydown', () => requestAnimationFrame(slow), {
      once: true,
    });
  });
  await page.keyboard.press('b');
  await still(page);
  const { from, to, toast } = await page.evaluate(
    () =>
      (window as unknown as { seen: Record<'from' | 'to' | 'toast', number> })
        .seen,
  );
  expect(to - from).toBeGreaterThanOrEqual(95);
  // The toast is thrown when the question comes up, not before.
  expect(toast).toBeGreaterThanOrEqual(to - 1);
});

test('the toast flies too high, falls into its place and opens there', async ({
  page,
}) => {
  await open(page, 'inbox');
  const seen = await watch(page, () => {
    const toast = document.querySelector('.toast')?.getBoundingClientRect();
    return toast ? toast.bottom : null;
  });
  await page.keyboard.press('b');
  await still(page);
  const bottoms = (await seen()).map(frame => frame.value);
  expect(bottoms[0]).toBeGreaterThan(900);
  expect(Math.min(...bottoms)).toBeLessThan(884 - 35);
  expect(bottoms.at(-1)).toBeCloseTo(884, 0);
  await expect(toasts(page).getByRole('button', { name: 'Undo' })).toHaveCSS(
    'opacity',
    '1',
  );
});

test('every toast leaves to the right, also from behind another one, and never in front of it', async ({
  page,
}) => {
  await page.clock.install();
  // Both stay pending until dismissed. Close the older one behind the newer one.
  await open(page, 'inbox', '&taker=nobody');
  // From here on only runFor moves it, however busy the computer is.
  await page.clock.pauseAt(Date.now() + 2000);
  await page.keyboard.press('b');
  await page.clock.runFor(2000);
  await page.keyboard.press('x');
  await page.clock.runFor(1500);
  await expect(toasts(page)).toHaveCount(2);
  const both = () =>
    page.locator('.toast').evaluateAll(all =>
      all.map(toast => ({
        left: toast.getBoundingClientRect().left,
        z: Number(toast.style.zIndex),
        leaving: toast.hasAttribute('data-leaving'),
      })),
    );
  // On a busy computer it may still be opening.
  while (await page.locator('html[data-moving]').count())
    await page.clock.runFor(50);
  const front = (await toasts(page).last().boundingBox())!;
  const lefts = [(await both())[0]!.left];
  await toasts(page)
    .first()
    .getByRole('button', { name: 'Close' })
    .dispatchEvent('click');
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(17);
    const [older, newer] = await both();
    if (!newer) break;
    expect(older!.z).toBeLessThan(newer.z);
    if (older!.leaving) lefts.push(older!.left);
  }
  expect(lefts.length).toBeGreaterThan(3);
  // The first frame is still at its place.
  for (let i = 2; i < lefts.length; i++)
    expect(lefts[i]).toBeGreaterThan(lefts[i - 1]!);
  expect(lefts.at(-1)).toBeGreaterThan(1200);
  await page.clock.runFor(1000);
  await expect(page.locator('.toast')).toHaveCount(1);
  expect(await page.locator('.toast').boundingBox()).toEqual(front);
});

test('taking back the front one brings the older one forward, with its words', async ({
  page,
}) => {
  await open(page, 'inbox');
  for (const key of ['b', 'x']) {
    await page.keyboard.press(key);
    await still(page);
  }
  await page.keyboard.press('Meta+z');
  await still(page);
  await expect(toasts(page)).toHaveCount(1);
  await expect(toasts(page).locator('p')).toHaveCSS('opacity', '1');
  expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
  await nothingLeft(page);
});

for (const ms of [0, 40, 90, 130, 200, 350]) {
  test(`taken back ${ms} ms after the answer: everything is as before`, async ({
    page,
  }) => {
    await open(page, 'inbox');
    await page.keyboard.press('b');
    await page.waitForTimeout(ms);
    await page.keyboard.press('Meta+z');
    await still(page);
    await expect(title(page)).toHaveText('Which hat should Pip get?');
    await expect(page.locator('.toast')).toHaveCount(0);
    await nothingLeft(page);
    expect(await sent(page)).toEqual([]);
    // Nothing of the press stays on the real page.
    expect(
      await page
        .locator('main > *')
        .evaluateAll(all =>
          all.map(e => e.style.transform + e.style.opacity).join(''),
        ),
    ).toBe('');
  });
}

test('the button for a key gets smaller with it, and comes back with it', async ({
  page,
}) => {
  await open(page, 'kinds');
  await page.keyboard.press('Meta+ArrowDown');
  const button = page.getByRole('checkbox', { name: /Toast covers a button/ });
  await page.keyboard.down('c');
  await expect(button).toHaveAttribute('data-down');
  await expect(button).toHaveCSS('scale', '0.985');
  await expect(button).toBeChecked();
  await page.keyboard.up('c');
  await expect(button).not.toHaveAttribute('data-down');
  await expect(button).toHaveCSS('scale', 'none');
});

test('a pressed button gets smaller, and never moves', async ({ page }) => {
  await open(page, 'inbox');
  const button = page.getByRole('button', { name: 'Use B' }).last();
  await expect(button).toHaveCSS('cursor', 'pointer');
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveCSS('scale', '0.97');
  await expect(button).toHaveCSS('translate', 'none');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(button).toHaveCSS('scale', 'none');
});

test('the ring of the recommended picture gets smaller with it, as one piece', async ({
  page,
}) => {
  for (const scene of ['inbox', 'wide'] as const) {
    await open(page, scene);
    const ringed = page.locator('.ringed').first();
    await ringed.hover();
    await page.mouse.down();
    await expect(ringed).toHaveCSS('scale', '0.985');
    await expect(ringed.locator('> .pressable')).toHaveCSS('scale', 'none');
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
});

test('a toast goes to the back without a wiggle, and only once the new one has landed', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'inbox');
  await page.clock.pauseAt(Date.now() + 2000);
  await page.keyboard.press('b');
  await page.clock.runFor(1500);
  await page.keyboard.press('x');
  const frames: {
    right: number;
    top: number;
    words: number;
    landed: boolean;
  }[] = [];
  for (let i = 0; i < 70; i++) {
    await page.clock.runFor(17);
    frames.push(
      await toasts(page).evaluateAll(([older, newer]) => {
        const { right, top } = older!.getBoundingClientRect();
        return {
          right,
          top,
          words: Number(
            older!.querySelector<HTMLElement>('[data-toast-words]')!.style
              .opacity,
          ),
          landed: newer!.getBoundingClientRect().width > 60,
        };
      }),
    );
  }
  const landing = frames.findIndex(frame => frame.landed);
  expect(landing).toBeGreaterThan(15);
  for (const frame of frames.slice(0, landing - 1)) {
    expect(frame.right).toBeCloseTo(1400, 0);
    expect(frame.words).toBeGreaterThan(0.99);
  }
  frames.forEach((frame, i) => {
    if (i === 0) return;
    expect(frame.right).toBeLessThanOrEqual(frames[i - 1]!.right + 0.1);
    expect(frame.top).toBeLessThanOrEqual(frames[i - 1]!.top + 0.01);
  });
  expect(frames.at(-1)!.words).toBe(0);
});

test('fanned out, one after the other comes up, all at least as wide as the front one', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'inbox');
  await page.clock.pauseAt(Date.now() + 2000);
  for (const key of ['b', 'x', 'a']) {
    await page.keyboard.press(key);
    await page.clock.runFor(1500);
  }
  await toasts(page).last().hover();
  const look = () =>
    toasts(page).evaluateAll(all =>
      all.map(toast => ({
        top: toast.getBoundingClientRect().top,
        right: toast.getBoundingClientRect().right,
        width: (toast as HTMLElement).offsetWidth,
      })),
    );
  const start = await look();
  const began = [0, 0, 0];
  for (let i = 1; i < 40; i++) {
    await page.clock.runFor(17);
    (await look()).forEach((toast, n) => {
      if (!began[n] && start[n]!.top - toast.top > 2) began[n] = i;
    });
  }
  expect(began[2]).toBe(0);
  expect(began[1]).toBeGreaterThan(0);
  expect(began[0]).toBeGreaterThan(began[1]!);
  await page.clock.runFor(1000);
  const end = await look();
  for (const toast of end) {
    expect(toast.right).toBeCloseTo(1400, 0);
    expect(toast.width).toBeGreaterThanOrEqual(end.at(-1)!.width);
  }
});

test('a toast can be closed, by pointer and keyboard, and the answer can still be taken back', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await still(page);
  const close = toasts(page).getByRole('button', { name: 'Close' });
  await expect(close).toHaveCSS('opacity', '0');
  await toasts(page).hover();
  await expect(close).toHaveCSS('opacity', '1');
  await close.click();
  await expect(toasts(page)).toHaveCount(0);
  await still(page);
  await page.keyboard.press('Meta+z');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await still(page);
  await page.keyboard.press('b');
  await still(page);
  await page.mouse.move(0, 0);
  await close.focus();
  await expect(close).toHaveCSS('opacity', '1');
  await page.keyboard.press('Enter');
  await expect(toasts(page)).toHaveCount(0);
  await expect(title(page)).toBeFocused();
});

test('a toast may lie on buttons, but lets clicks beside it through', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await open(page, 'pull-request');
  await page.keyboard.press('Meta+1');
  await page.keyboard.press('a');
  await still(page);
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  const under = await page.evaluate(() => {
    const [area, toast] = [
      document.querySelector('.toasts')!.getBoundingClientRect(),
      document.querySelector('.toast')!.getBoundingClientRect(),
    ];
    return {
      beside:
        document
          .elementFromPoint((area.left + toast.left) / 2, toast.top + 28)
          ?.closest('.toasts') ?? null,
      room: toast.left - area.left,
    };
  });
  expect(under.room).toBeGreaterThan(10);
  expect(under.beside).toBeNull();
});

test('a new question glides into the list from the right', async ({ page }) => {
  await open(page, 'inbox');
  const seen = await watch(
    page,
    () =>
      document
        .querySelector('.row[data-arrived="new"] button')
        ?.getBoundingClientRect().left ?? null,
  );
  await arrive(page);
  await still(page);
  const lefts = (await seen()).map(frame => frame.value);
  expect(lefts[0]! - lefts.at(-1)!).toBeGreaterThan(40);
  for (let i = 1; i < lefts.length; i++)
    expect(lefts[i]).toBeLessThanOrEqual(lefts[i - 1]!);
  expect(
    await list(page).evaluate(nav =>
      [...nav.querySelectorAll('div')].every(div => div.scrollLeft === 0),
    ),
  ).toBe(true);
});

test('a wrong try shakes the merge dialog, and it makes room for the reason instead of jumping', async ({
  page,
}) => {
  await open(page, 'pull-request');
  await page.keyboard.press('Meta+Enter');
  await still(page);
  const dialog = page.getByRole('alertdialog');
  const small = (await dialog.boundingBox())!;
  // After the size was set for this frame, so it is what one sees.
  const seen = await watch(
    page,
    () =>
      document.querySelector('[role=alertdialog]')?.getBoundingClientRect()
        .left ?? null,
  );
  await page.evaluate(() => {
    const heights: number[] = [];
    Object.assign(window, { heights });
    new ResizeObserver(([entry]) =>
      heights.push(entry!.borderBoxSize[0]!.blockSize),
    ).observe(document.querySelector('[role=alertdialog]')!);
  });
  await page.keyboard.press('Meta+Enter');
  await expect(dialog.getByRole('alert')).toHaveText(
    'Almost! Hold Shift ⇧ as well.',
  );
  await still(page);
  const lefts = (await seen()).map(frame => frame.value);
  // First to the right, then to the left, 6 px each.
  const [right, left] = [Math.max(...lefts), Math.min(...lefts)];
  expect(right - lefts[0]!).toBeGreaterThan(4);
  expect(right - lefts[0]!).toBeLessThanOrEqual(6.1);
  expect(lefts[0]! - left).toBeGreaterThan(4);
  expect(lefts[0]! - left).toBeLessThanOrEqual(6.1);
  expect(lefts.indexOf(right)).toBeLessThan(lefts.indexOf(left));
  expect(lefts.at(-1)).toBeCloseTo(lefts[0]!, 0);
  const large = (await dialog.boundingBox())!;
  expect(large.height - small.height).toBeGreaterThan(20);
  const heights = await page.evaluate(
    () => (window as unknown as { heights: number[] }).heights,
  );
  expect(heights.length).toBeGreaterThan(5);
  // On its last keys nothing lights up or moves.
  await page.keyboard.down('Meta');
  await expect(dialog.locator('[data-down], .key-cap')).toHaveCount(0);
  await page.keyboard.up('Meta');
  expect(await sent(page)).toEqual([]);
});

test("an answered row leaves in teal, one that was taken back doesn't", async ({
  page,
}) => {
  await open(page, 'inbox');
  await withdraw(page, 40);
  await expect(list(page).locator('li[data-leaving]')).toHaveCount(1);
  await expect(list(page).locator('li[data-answered]')).toHaveCount(0);
  await still(page);
  const seen = await watch(page, () =>
    document.querySelector('li[data-answered]') ? 1 : null,
  );
  await page.keyboard.press('b');
  await still(page);
  expect((await seen()).length).toBeGreaterThan(3);
  await expect(page.getByRole('tab', { name: 'Inbox, 3' })).toBeVisible();
});

test('the pigeon looks out after the toast has landed, and ducks when a question comes', async ({
  page,
}) => {
  await open(page, 'empty');
  await arrive(page);
  await still(page);
  // The question that just came can't be answered blindly.
  await page.waitForTimeout(750);
  const seen = await watch(page, () => {
    const neck = document.querySelector<HTMLElement>('main .neck');
    return neck
      ? parseFloat(neck.style.transform.slice('translateY('.length) || '0')
      : null;
  });
  await page.keyboard.press('n');
  await page.keyboard.type('Clear');
  await page.keyboard.press('Meta+Enter');
  await expect(title(page)).toHaveText('Nobody is waiting');
  await still(page);
  const angles = await seen();
  const start = angles[0]!;
  expect(start.value).toBeCloseTo(105, 0);
  // Not at once, and a bit too far.
  expect(
    angles.find(frame => frame.value < 100)!.at - start.at,
  ).toBeGreaterThan(400);
  expect(Math.min(...angles.map(frame => frame.value))).toBeLessThan(-0.5);
  expect(angles.at(-1)!.value).toBeCloseTo(0, 1);

  await arrive(page);
  await expect(page.locator('.ducks')).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  await still(page);
  await nothingLeft(page);
});

test('hidden down there, nothing of the pigeon is seen', async ({ page }) => {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 700, height: 560 },
    { width: 1180, height: 1000 },
  ]) {
    await page.setViewportSize(size);
    await open(page, 'empty');
    await still(page);
    const box = page.locator('main .peeks');
    await page
      .locator('.neck')
      .evaluate(neck => (neck.style.visibility = 'hidden'));
    const without = await box.screenshot();
    await page
      .locator('.neck')
      .evaluate(
        neck => (
          (neck.style.visibility = ''),
          (neck.style.transform = 'translateY(105%) rotate(-9deg)')
        ),
      );
    expect((await box.screenshot()).equals(without)).toBe(true);
  }
});

test('the choice in the settings slides, and lies under what is chosen', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  const group = page.getByRole('radiogroup', { name: 'Appearance' });
  for (const name of ['Light', 'Dark', 'System']) {
    await group.getByRole('radio', { name }).click();
    await still(page);
    const [pill, radio] = await Promise.all([
      group.locator('> span').first().boundingBox(),
      group.getByRole('radio', { name }).boundingBox(),
    ]);
    for (const side of ['x', 'y', 'width', 'height'] as const)
      expect(Math.abs(pill![side] - radio![side])).toBeLessThan(1);
  }
});

test('an update while a toast is there changes nothing about it', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await still(page);
  await update(page, 41, 'One more file.');
  await still(page);
  expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
});

test('a dialog comes up from below while one can see it, and shrinks away without moving', async ({
  page,
}) => {
  await open(page, 'inbox');
  // How far below its place it is, as soon as it is at least half there.
  const look = () => {
    const dialog = document.querySelector<HTMLElement>('.dialog');
    if (!dialog) return null;
    const { opacity, translate } = getComputedStyle(dialog);
    return Number(opacity) < 0.5
      ? null
      : Number.parseFloat(translate.split(' ')[1] ?? '0');
  };
  const coming = await watch(page, look);
  await page.keyboard.press('Meta+,');
  await expect(page.getByRole('dialog')).toBeVisible();
  await still(page);
  const up = (await coming()).map(({ value }) => value);
  expect(up[0]).toBeGreaterThan(3);
  for (let i = 1; i < up.length; i++)
    expect(up[i]).toBeLessThanOrEqual(up[i - 1]!);
  expect(up.at(-1)).toBe(0);
  // How large it is. 9 would mean that it also moves.
  const going = await watch(page, () => {
    const dialog = document.querySelector<HTMLElement>('.dialog');
    if (!dialog) return null;
    const { scale, translate } = getComputedStyle(dialog);
    return Number.parseFloat(translate.split(' ')[1] ?? '0')
      ? 9
      : Number.parseFloat(scale) || 1;
  });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const sizes = (await going()).map(({ value }) => value);
  expect(Math.max(...sizes)).toBe(1);
  expect(Math.min(...sizes)).toBeLessThan(0.97);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.95);
});

test.describe('the pigeon blinks', () => {
  type Blinks = Window & { blinks: number[] };
  const count = (page: Page) =>
    page.evaluate(() => (window as unknown as Blinks).blinks);
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      Math.random = () => 0; // the shortest wait, 3 seconds
      const blinks = ((window as unknown as Blinks).blinks = [] as number[]);
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...how) {
        if (this.matches('.lids')) blinks.push(performance.now());
        return animate.apply(this, how);
      };
    }),
  );

  test('again and again, its eyes are open in between, and no longer once it is gone', async ({
    page,
  }) => {
    await open(page, 'empty');
    await still(page);
    const bird = page.locator('main .neck');
    await expect
      .poll(() => bird.evaluate(neck => neck.style.transform))
      .toBe('');
    const awake = await bird.screenshot();
    // The second one, held where they are shut.
    await page.waitForFunction(
      () => {
        const blink = document.querySelector('.lids')!.getAnimations()[0];
        if (!blink || (window as unknown as Blinks).blinks.length < 2)
          return false;
        blink.pause();
        blink.currentTime = 100;
        return true;
      },
      null,
      { polling: 'raf', timeout: 9000 },
    );
    expect((await bird.screenshot()).equals(awake)).toBe(false);
    await page.evaluate(() =>
      document.querySelector('.lids')!.getAnimations()[0]!.finish(),
    );
    // Not only once: on a busy computer the picture can be taken in the middle of the next blink.
    await expect
      .poll(async () => (await bird.screenshot()).equals(awake))
      .toBe(true);
    await arrive(page);
    const before = (await count(page)).length;
    await page.waitForTimeout(3500);
    expect((await count(page)).length).toBe(before);
  });

  test('not with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'empty');
    await page.waitForTimeout(3700);
    expect(await count(page)).toEqual([]);
  });

  test("not when it doesn't pop up either", async ({ page }) => {
    await open(page, 'empty');
    await page.keyboard.press('Meta+,');
    await page.getByRole('switch', { name: 'The pigeon pops up' }).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(3700);
    expect(await count(page)).toEqual([]);
  });
});
