import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { capsOf, open, sent, still, title } from './helpers';

const FILE = /harbor-light.*\.mp4/;
const video = (page: Page) => page.locator('main video');
const opener = (page: Page) =>
  page.getByRole('button', { name: /its light comes on, video/ });
const ready = (page: Page) =>
  expect
    .poll(() => video(page).evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThan(0);
const failed = (page: Page) =>
  expect
    .poll(() => video(page).evaluate((v: HTMLVideoElement) => v.error !== null))
    .toBe(true);
const message = (page: Page) => page.getByText("This video can't be played.");

/** What macOS tells the page when the window goes out of sight and comes back. */
async function sight(page: Page, seen: boolean) {
  await page.evaluate(s => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (s ? 'visible' : 'hidden'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, seen);
}

test('a video that arrives while the window is out of sight loads when it can be seen', async ({
  page,
}) => {
  let asked = 0;
  page.on(
    'request',
    request =>
      FILE.test(request.url()) && request.resourceType() === 'media' && asked++,
  );
  await page.addInitScript(() =>
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    }),
  );
  await open(page, 'video');
  await expect(video(page)).toBeVisible();
  expect(asked).toBe(0);
  await sight(page, true);
  await ready(page);
});

for (const when of ['before', 'after'] as const) {
  test(`a video that failed while the page slept loads again, told ${when} the window is back`, async ({
    page,
  }) => {
    let fail = () => {};
    const held = new Promise<void>(resolve => (fail = resolve));
    let first = true;
    await page.route(FILE, async route => {
      if (route.request().resourceType() !== 'media' || !first)
        return route.continue();
      first = false;
      await held;
      await route.abort('timedout');
    });
    await open(page, 'video');
    await sight(page, false);
    if (when === 'before') {
      fail();
      await failed(page);
      await sight(page, true);
    } else {
      await sight(page, true);
      fail();
    }
    await ready(page);
    await expect(message(page)).toHaveCount(0);
  });
}

test("a video that can't be played says so and can be tried again with the keyboard", async ({
  page,
}) => {
  let broken = true;
  await page.route(FILE, route =>
    broken && route.request().resourceType() === 'media'
      ? route.abort()
      : route.continue(),
  );
  await open(page, 'video');
  await expect(message(page)).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include('main').analyze()).violations,
  ).toEqual([]);
  const again = page.getByRole('button', { name: 'Try again' });
  await again.focus();
  await page.keyboard.press('Enter');
  await expect(again).toBeFocused();
  broken = false;
  await page.keyboard.press('Space');
  await ready(page);
  await expect(message(page)).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
});

const full = (page: Page) => page.getByRole('dialog');
const player = (page: Page) => full(page).locator('video');
const at = (page: Page) =>
  player(page).evaluate((v: HTMLVideoElement) => v.currentTime);
const plays = async (page: Page) => {
  await expect
    .poll(() =>
      player(page).evaluate(
        (v: HTMLVideoElement) => !v.paused && v.currentTime > 0,
      ),
    )
    .toBe(true);
};
const paused = (page: Page) =>
  expect
    .poll(() =>
      player(page).evaluate(
        (v: HTMLVideoElement) => v.paused && v.readyState > 1,
      ),
    )
    .toBe(true);
const playing = (page: Page) =>
  page.evaluate(
    () => [...document.querySelectorAll('video')].filter(v => !v.paused).length,
  );
const shown = (page: Page) =>
  full(page)
    .getByRole('group', { name: 'Pictures and videos' })
    .locator('[aria-pressed=true]');

test('a click opens a video in full size, where it plays by itself; closing stops it, at the same moment', async ({
  page,
}) => {
  await open(page, 'video');
  await ready(page);
  await opener(page).click();
  await expect(full(page)).toBeVisible();
  await plays(page);
  expect(await playing(page)).toBe(1);
  await page.keyboard.press('p');
  await paused(page);
  const moment = await at(page);
  await page.keyboard.press('Escape');
  await expect(full(page)).toHaveCount(0);
  expect(await playing(page)).toBe(0);
  expect(
    await video(page).evaluate((v: HTMLVideoElement) => v.currentTime),
  ).toBeCloseTo(moment, 1);
});

test('a click on the timeline goes to that moment, and the video plays on or stays paused', async ({
  page,
}) => {
  await open(page, 'video');
  await ready(page);
  await opener(page).click();
  await plays(page);
  await still(page);
  // Counts, because a moment later it could be playing again.
  await player(page).evaluate((v: HTMLVideoElement) => {
    v.addEventListener('pause', () => (v.dataset.paused = 'yes'));
    v.addEventListener('play', () => (v.dataset.played = 'yes'));
  });
  const line = full(page).getByRole('slider', { name: 'Time' });
  const click = async (part: number) => {
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width * part, box.y + box.height / 2);
  };
  await click(0.5);
  await page.waitForTimeout(200);
  await expect(player(page)).not.toHaveAttribute('data-paused');
  await page.keyboard.press('p');
  await paused(page);
  await click(0.2);
  const length = await player(page).evaluate(
    (v: HTMLVideoElement) => v.duration,
  );
  await expect.poll(() => at(page)).toBeCloseTo(length * 0.2, 0);
  await page.waitForTimeout(200);
  await expect(player(page)).not.toHaveAttribute('data-played');
  // On the picture itself a click still plays it.
  await player(page).click();
  await plays(page);
});

test('a playing video stops as soon as the full-size view closes', async ({
  page,
}) => {
  await open(page, 'video');
  await ready(page);
  await page.addStyleTag({ content: ':root { --time-shrink: 5s !important }' });
  await page.keyboard.press('Space');
  await plays(page);
  await page.keyboard.press('Space');
  await expect.poll(() => playing(page)).toBe(0);
  await expect(player(page)).toHaveCount(1);
});

test('Sound turns the sound on and off again', async ({ page }) => {
  // The example has no sound, and this is how Chrome says that a video has some.
  await page.addInitScript(() =>
    Object.defineProperty(
      HTMLMediaElement.prototype,
      'webkitAudioDecodedByteCount',
      { get: () => 1 },
    ),
  );
  await open(page, 'video');
  await ready(page);
  await opener(page).click();
  const sound = full(page).getByRole('button', { name: 'Sound' });
  const muted = () => player(page).evaluate((v: HTMLVideoElement) => v.muted);
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await muted()).toBe(true);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  expect(await muted()).toBe(false);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await muted()).toBe(true);
});

for (const key of ['Space', 'Enter']) {
  test(`${key} on a video opens it, and closing gives the focus back to it`, async ({
    page,
  }) => {
    await open(page, 'mixed');
    await page.keyboard.press('ArrowDown');
    await expect(opener(page)).toBeFocused();
    await page.keyboard.press(key);
    await plays(page);
    await page.keyboard.press('Space');
    await expect(full(page)).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
  });
}

test('left and right go through pictures and videos in their order, only the shown one plays', async ({
  page,
}) => {
  await open(page, 'mixed');
  await ready(page);
  await page.keyboard.press('Space'); // the recommended one is the video
  await plays(page);
  await expect(shown(page)).toHaveText('ARecommended'); // the word is only for screen readers
  await page.keyboard.press('ArrowRight');
  await expect(shown(page)).toHaveText('B');
  await expect(
    full(page).getByRole('img', { name: /falls across the sky/ }),
  ).toBeVisible();
  await expect(player(page)).toHaveCount(0);
  expect(await playing(page)).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect(shown(page)).toHaveText('Today');
  await page.keyboard.press('ArrowRight');
  await expect(shown(page)).toHaveText('ARecommended'); // the word is only for screen readers
  await plays(page);
  expect(
    await capsOf(full(page).getByRole('button', { name: 'Use A' })),
  ).toEqual(['⌘↵']);
  await page.keyboard.press('Meta+Enter');
  expect(await sent(page)).toMatchObject([{ option: 'A' }]);
});

test("a video grows out of its place in the question and isn't empty on the way", async ({
  page,
}) => {
  await open(page, 'mixed');
  await ready(page);
  await page.addStyleTag({ content: ':root { --time-grow: 5s !important }' });
  const place = (await opener(page).boundingBox())!;
  await page.keyboard.press('Space');
  const start = await player(page).evaluate(v => {
    const frame = v.parentElement!;
    const canvas = frame.querySelector('canvas')!;
    return {
      moves: frame
        .getAnimations()
        .flatMap(animation =>
          Object.keys((animation.effect as KeyframeEffect).getKeyframes()[0]!),
        ),
      width: frame.getBoundingClientRect().width,
      drawn: canvas
        .getContext('2d')!
        .getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3],
    };
  });
  expect(start.moves).toContain('transform');
  expect(start.width).toBeLessThan(place.width * 1.5);
  expect(start.drawn).toBe(255);
});

test('in full size: P, the button and a click pause it, on the timeline only up and down go through it', async ({
  page,
}) => {
  await open(page, 'mixed');
  await page.keyboard.press('Space');
  await plays(page);
  await still(page);
  const button = full(page).getByRole('button', { name: /^(Pause|Play)$/ });
  await expect(button).toHaveText(/Pause/);
  await button.focus();
  await page.keyboard.press('Space');
  await paused(page);
  await expect(button).toHaveText(/Play/);
  await player(page).click();
  await plays(page);
  await page.keyboard.press('p');
  await paused(page);

  // Dragging an enlarged one moves it and nothing else.
  for (let i = 0; i < 5; i++)
    await full(page).getByRole('button', { name: 'Zoom in' }).click();
  const before = (await player(page).boundingBox())!;
  await page.mouse.move(700, 400);
  await page.mouse.down();
  await page.mouse.move(760, 400, { steps: 4 });
  await page.mouse.up();
  expect((await player(page).boundingBox())!.x).toBeCloseTo(before.x + 60, 0);
  await paused(page);

  const timeline = full(page).getByRole('slider', { name: 'Time' });
  await timeline.focus();
  await page.keyboard.press('Home');
  await expect.poll(() => at(page)).toBe(0);
  await page.keyboard.press('PageUp');
  await expect.poll(() => at(page)).toBeGreaterThan(0.1);
  const moment = await at(page);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => at(page)).toBeGreaterThan(moment);
  await page.keyboard.press('ArrowRight');
  await expect(shown(page)).toHaveText('B');
});

test('with less motion a video waits until one plays it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'video');
  await page.keyboard.press('Space');
  await paused(page);
  await page.waitForTimeout(300);
  await paused(page);
  expect(await at(page)).toBe(0);
  await expect(full(page).locator('[data-sign]')).toBeVisible();
  await full(page).getByRole('button', { name: 'Play' }).click();
  await plays(page);
  await expect(full(page).locator('[data-sign]')).toHaveCount(0);
});

test("a video that isn't allowed to play waits, without an error", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () =>
      Promise.reject(new DOMException('No', 'NotAllowedError'));
  });
  await open(page, 'video');
  await page.keyboard.press('Space');
  await expect(full(page).getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(full(page).locator('[data-sign]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("a video that can't be played in full size says so, can be tried again, and doesn't hold up the arrows", async ({
  page,
}) => {
  await open(page, 'mixed');
  await ready(page);
  let broken = true;
  await page.route(FILE, route =>
    broken && route.request().resourceType() === 'media'
      ? route.abort()
      : route.continue(),
  );
  await page.keyboard.press('Space');
  await expect(full(page).getByRole('alert')).toHaveText(
    "This video can't be played.",
  );
  await expect(
    full(page).getByRole('group', { name: 'Video', exact: true }),
  ).toBeHidden();
  await still(page);
  expect(
    (await new AxeBuilder({ page }).include('[role=dialog]').analyze())
      .violations,
  ).toEqual([]);
  await page.keyboard.press('ArrowRight');
  await expect(shown(page)).toHaveText('B');
  await page.keyboard.press('ArrowLeft');
  const again = full(page).getByRole('button', { name: 'Try again' });
  await again.focus();
  await page.keyboard.press('Enter');
  await expect(again).toBeFocused();
  broken = false;
  await again.click();
  await plays(page);
  await expect(full(page).getByRole('button', { name: 'Pause' })).toBeFocused();
});

test('a video in full size that failed while the page slept loads again and plays', async ({
  page,
}) => {
  await open(page, 'video');
  await ready(page);
  let first = true;
  let fail = () => {};
  const held = new Promise<void>(resolve => (fail = resolve));
  await page.route(FILE, async route => {
    if (route.request().resourceType() !== 'media' || !first)
      return route.continue();
    first = false;
    await held;
    await route.abort('timedout');
  });
  await page.keyboard.press('Space');
  await expect(player(page)).toBeVisible();
  await sight(page, false);
  fail();
  await expect
    .poll(() =>
      player(page).evaluate((v: HTMLVideoElement) => v.error !== null),
    )
    .toBe(true);
  await sight(page, true);
  await plays(page);
  await expect(message(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(title(page)).toBeFocused();
});
