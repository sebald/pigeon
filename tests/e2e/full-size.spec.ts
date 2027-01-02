import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { capsOf, open, sent, still, title } from './helpers';

const full = (page: Page) => page.getByRole('dialog');
const button = (page: Page, name: string | RegExp) =>
  full(page).getByRole('button', { name });
const all = (page: Page) => button(page, 'All answers');
const answers = (page: Page) => full(page).locator('[data-all-answers]');

async function look(
  page: Page,
  scene: Scene,
  { down = 0, right = 0, more = '' } = {},
) {
  await open(page, scene, more);
  for (let i = 0; i < down; i++) await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Space');
  await expect(full(page)).toBeVisible();
  for (let i = 0; i < right; i++) await page.keyboard.press('ArrowRight');
}

test("the picture's answer has the button, and every other one is in the list", async ({
  page,
}) => {
  await look(page, 'many', { right: 1 });
  expect(await capsOf(button(page, 'Use D'))).toEqual(['⌘↵']);
  await expect(answers(page)).toHaveCount(0);
  await all(page).click();
  await expect(all(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(answers(page).getByRole('listitem')).toHaveCount(7);
  await expect(
    answers(page).getByRole('button', { name: /Use C/ }),
  ).toContainText('Recommended');
  await answers(page).getByRole('button', { name: 'None of them' }).click();
  await expect(full(page)).toBeHidden();
  expect(await sent(page)).toMatchObject([{ option: 'no' }]);
});

test('a yes or no about one picture: both are there, Cmd + Return takes the recommended one', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('Meta+ArrowUp');
  while ((await title(page).textContent()) !== 'Keep the fog on the water?')
    await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Space');
  await expect(button(page, 'Yes, keep it')).toBeVisible();
  expect(await capsOf(button(page, 'No, remove it'))).toEqual(['⌘↵']);
  await expect(all(page)).toHaveCount(0);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'no' }]);
});

test('the recommended picture is marked in the names, shown or not, also for screen readers', async ({
  page,
}) => {
  await look(page, 'wide');
  const best = button(page, 'A Recommended');
  const colour = (name: string) =>
    page.evaluate(v => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${v})`;
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }, name);
  const violet = await colour('--recommend');
  await expect(best).toHaveCSS('color', await colour('--on-recommend-shown'));
  await expect(best).toHaveCSS(
    'background-color',
    await colour('--recommend-shown'),
  );
  await page.keyboard.press('ArrowRight');
  await expect(best).toHaveCSS('color', violet);
  await expect(best).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(button(page, /^B$/)).not.toHaveCSS('color', violet);
});

test('a click on a name shows its picture, on the shown one it changes nothing', async ({
  page,
}) => {
  await look(page, 'wide');
  const b = button(page, /^B$/);
  await expect(b).toHaveAttribute('aria-pressed', 'false');
  for (let i = 0; i < 2; i++) {
    await b.click();
    await expect(b).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'A Recommended')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(button(page, 'Use B')).toBeVisible();
  }
});

test('a letter only answers what one sees: another one opens the list first', async ({
  page,
}) => {
  await look(page, 'wide', { right: 1 });
  await page.keyboard.press('a');
  await expect(answers(page)).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('a');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'A' }]);
});

test('the list: arrows, the key follows the focus, another picture takes it back, Esc goes one step', async ({
  page,
}) => {
  await look(page, 'wide');
  await page.keyboard.press('c');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const second = answers(page).getByRole('button', { name: /^Use A/ });
  await expect(second).toBeFocused();
  await page.keyboard.press('ArrowUp');
  expect(
    await capsOf(answers(page).getByRole('button', { name: /Keep today/ })),
  ).toContain('⌘↵');
  expect(
    await capsOf(
      full(page)
        .getByRole('group', { name: 'Answers', exact: true })
        .getByRole('button', { name: 'Use A' }),
    ),
  ).toEqual(['A']);

  await page.keyboard.press('ArrowRight');
  await expect(answers(page)).toBeFocused();
  await expect(button(page, /^B$/)).toHaveAttribute('aria-pressed', 'true');
  expect(
    await capsOf(answers(page).getByRole('button', { name: /^Use B/ })),
  ).toContain('⌘↵');

  await page.keyboard.press('Escape');
  await expect(answers(page)).toHaveCount(0);
  await expect(full(page)).toBeVisible();
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'B' }]);
});

test('the list never covers the x, however long it is', async ({ page }) => {
  for (const size of [
    { width: 1100, height: 700 },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(size);
    await look(page, 'many');
    await all(page).click();
    await still(page);
    const [x, list] = [
      (await button(page, 'Close').boundingBox())!,
      (await answers(page).boundingBox())!,
    ];
    expect(list.y).toBeGreaterThanOrEqual(x.y + x.height);
  }
});

test("200 % text: the list doesn't cover the x either", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await look(page, 'many');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await all(page).click();
  await still(page);
  const [x, list] = [
    (await button(page, 'Close').boundingBox())!,
    (await answers(page).boundingBox())!,
  ];
  expect(list.y).toBeGreaterThanOrEqual(x.y + x.height);
});

test("with the focus on the picture's button it goes along with the picture, and so does Cmd + Return", async ({
  page,
}) => {
  await look(page, 'wide');
  await button(page, 'Use A').focus();
  await page.keyboard.press('ArrowRight');
  await expect(button(page, 'Use B')).toBeFocused();
  expect(await capsOf(button(page, 'Use B'))).toEqual(['⌘↵']);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'B' }]);
});

test('opened with its button, the arrows go into the list', async ({
  page,
}) => {
  await look(page, 'wide');
  await all(page).click();
  await page.keyboard.press('ArrowDown');
  await expect(
    answers(page).getByRole('button', { name: /Keep today/ }),
  ).toBeFocused();
});

test('Tab goes out of the list and on through full size, the list stays', async ({
  page,
}) => {
  await look(page, 'wide');
  await page.keyboard.press('c');
  await expect(answers(page)).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  const last = answers(page).getByRole('button', { name: /^Use C/ });
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Close')).toBeFocused();
  await expect(answers(page)).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
});

for (const from of ['the whole', 'Zoom in']) {
  test(`Esc closes the list, the focus goes back to ${from}, and Return stays in full size`, async ({
    page,
  }) => {
    await look(page, 'wide');
    const back =
      from === 'Zoom in' ? button(page, 'Zoom in') : page.locator('.full');
    await back.focus();
    await page.keyboard.press('c');
    await expect(answers(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(answers(page)).toHaveCount(0);
    await expect(back).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(full(page)).toBeVisible();
  });
}

test("the open list adds no buttons without a name in the Mac's web view, and Tab still goes through", async ({
  page,
}) => {
  // Chrome passes for it: there the popover's helpers for Tab are buttons that a screen reader finds.
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...rule: [string, string?]) =>
      rule[0] === '-webkit-backdrop-filter:none' ||
      supports(...(rule as [string, string]));
    Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
    Object.defineProperty(navigator, 'userAgentData', { get: () => undefined });
  });
  await look(page, 'wide');
  await page.keyboard.press('c');
  await expect(answers(page)).toBeFocused();
  // They are there, so the test sees what it is about.
  const helpers = full(page).locator('[data-base-ui-focus-guard][role=button]');
  await expect(helpers).toHaveCount(4);
  await expect(button(page, /^$/)).toHaveCount(0);
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  await expect(button(page, 'Close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(
    answers(page).getByRole('button', { name: /^Use C/ }),
  ).toBeFocused();
});

test('the list glides in', async ({ page }) => {
  await look(page, 'wide');
  await still(page);
  await page.addStyleTag({
    content: '.glides { transition-duration: 5s !important }',
  });
  await page.keyboard.press('c');
  await expect(answers(page)).toBeFocused();
  // Without its first frame it would be there at once.
  expect(
    Number(await answers(page).evaluate(e => getComputedStyle(e).opacity)),
  ).toBeLessThan(0.9);
});

test('after an answer out of the list the focus is on the next question', async ({
  page,
}) => {
  await look(page, 'wide');
  await page.keyboard.press('c');
  await expect(answers(page)).toBeFocused();
  await page.keyboard.press('a');
  await expect(full(page)).toBeHidden();
  await expect(title(page)).toBeFocused();
});

test('after an answer the list and the buttons fade with the rest, and nothing in there answers the next question', async ({
  page,
}) => {
  await look(page, 'wide');
  await all(page).click();
  await still(page);
  // Slow enough to look at it, and to try to answer once more.
  await page.addStyleTag({
    content:
      '.full, .full .fades, .full [data-all-answers] { transition-duration: 20s !important }',
  });
  const places = () =>
    page.evaluate(() =>
      [
        '[data-all-answers]',
        '[data-full-answers]',
        '[data-full-title] span',
      ].map(part => {
        const element = document.querySelector(`.full ${part}`);
        if (!element) return 'gone';
        const { left, top, width } = element.getBoundingClientRect();
        return [left, top, width].map(Math.round).join();
      }),
    );
  const before = await places();
  expect(before).not.toContain('gone');
  const first = answers(page).getByRole('button').first();
  const { x, y, width, height } = (await first.boundingBox())!;
  const spot = { x: x + width / 2, y: y + height / 2 };
  await page.mouse.click(spot.x, spot.y);
  await expect.poll(() => sent(page)).toHaveLength(1);
  expect(await places()).toEqual(before);
  await expect(title(page)).toBeFocused();

  // Neither the pointer nor the focus nor a screen reader gets to them.
  const reached = await page.evaluate(({ x, y }) => {
    const buttons = [...document.querySelectorAll<HTMLElement>('.full button')];
    return {
      shown: buttons.length > 0,
      pointer: document.elementFromPoint(x, y)?.closest('.full') != null,
      focus: buttons.some(button => {
        button.focus();
        return document.activeElement === button;
      }),
    };
  }, spot);
  expect(reached).toEqual({ shown: true, pointer: false, focus: false });
  await expect(page.locator('.full')).toHaveAttribute('inert');
  expect(await places()).toEqual(before);
  expect(await sent(page)).toHaveLength(1);
});

for (const [width, height] of [
  [1440, 900],
  [640, 500],
]) {
  test(`${width} by ${height}: the list stands on the bar, and no button moves`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: width!, height: height! });
    await look(page, 'wide');
    await still(page);
    const before = await all(page).boundingBox();
    await all(page).click();
    await still(page);
    expect(await all(page).boundingBox()).toEqual(before);
    const [list, bar] = [
      (await answers(page).boundingBox())!,
      (await full(page).locator('[data-full-bar]').boundingBox())!,
    ];
    expect(Math.round(list.y + list.height)).toBe(Math.round(bar.y));
    expect(Math.round(bar.x + bar.width - list.x - list.width)).toBe(16);
  });
}

test('opened with its button, the key follows the first Tab into the list', async ({
  page,
}) => {
  await look(page, 'wide');
  await all(page).click();
  await page.keyboard.press('Tab');
  const first = answers(page).getByRole('button', { name: /Keep today/ });
  await expect(first).toBeFocused();
  await expect.poll(() => capsOf(first)).toContain('⌘↵');
});

test('an answer further down in the list is shown before it can be sent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await look(page, 'many');
  await all(page).click();
  const none = answers(page).getByRole('button', { name: /None of them/ });
  await expect(none).not.toBeInViewport();
  await page.keyboard.press('x');
  await expect(none).toBeInViewport();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('x');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'no' }]);
});

for (const [scene, pictures] of [
  ['inbox', 3],
  ['wide', 4],
  ['many', 5],
] as const) {
  test(`${scene}: nothing moves while one goes through the pictures, at any width`, async ({
    page,
  }) => {
    await look(page, scene);
    for (const width of [320, 480, 700, 760, 800, 840, 880, 960, 1100]) {
      await page.setViewportSize({ width, height: 700 });
      const tops = new Set<number>();
      for (let i = 0; i < pictures; i++) {
        await page.keyboard.press('ArrowRight');
        tops.add(
          Math.round(
            (await full(page)
              .getByRole('group', { name: 'Zoom' })
              .boundingBox())!.y,
          ),
        );
      }
      expect([width, tops.size]).toEqual([width, 1]);
    }
  });
}

test('zooming in moves no button of the bar and takes no room from the picture', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await look(page, 'wide');
  await still(page);
  const places = async () => ({
    in: await button(page, 'Zoom in').boundingBox(),
    out: await button(page, 'Zoom out').boundingBox(),
    bar: await full(page).locator('[data-full-bar]').boundingBox(),
  });
  const before = await places();
  for (let i = 0; i < 3; i++) {
    await button(page, 'Zoom in').click();
    expect(await places()).toEqual(before);
  }
  const moves = (await full(page)
    .getByRole('group', { name: 'Move the picture' })
    .boundingBox())!;
  expect(moves.x).toBe(16);
  expect(moves.y + moves.height).toBe(before.bar!.y - 8);
});

const MOVES = ['Move left', 'Move up', 'Move down', 'Move right'];

test('the open list hides the buttons that move the picture where it would cover them, and gives the focus back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 620 });
  await look(page, 'wide');
  for (let i = 0; i < 3; i++) await button(page, 'Zoom in').click();
  await button(page, 'Move up').focus();
  // The letter of another answer opens the list.
  await page.keyboard.press('b');
  await expect(answers(page)).toBeFocused();
  for (const name of MOVES) await expect(button(page, name)).toBeHidden();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const on = await page.evaluate(() =>
      document.activeElement!.getAttribute('aria-label'),
    );
    expect(MOVES).not.toContain(on);
  }
  await answers(page).focus();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Move up')).toBeFocused();

  // Beside it there is room.
  await page.setViewportSize({ width: 900, height: 620 });
  await all(page).click();
  await still(page);
  for (const name of MOVES)
    await button(page, name).click({ trial: true, timeout: 1000 });
});

for (const scene of ['wide', 'many', 'video'] as const) {
  test(`${scene}: the buttons that move the picture can be clicked in the smallest windows`, async ({
    page,
  }) => {
    await look(page, scene);
    for (const [width, height] of [
      [240, 240],
      [274, 274],
      [320, 320],
      [480, 480],
      [480, 240],
    ] as const) {
      await page.setViewportSize({ width, height });
      await button(page, 'Fit').click();
      for (let i = 0; i < 3; i++) await button(page, 'Zoom in').click();
      await still(page);
      for (const name of MOVES) {
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
        // Not under the x or anything else.
        await button(page, name).click({ trial: true, timeout: 1000 });
      }
    }
  });
}

test('it has its name for screen readers also where the title has no room', async ({
  page,
}) => {
  await look(page, 'wide');
  for (const width of [1280, 800, 560, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(full(page)).toHaveAccessibleName('Which title screen?');
  }
});

for (const [width, height, text] of [
  [480, 480, 1],
  [980, 720, 2],
] as const) {
  test(`several, ${width} by ${height}, text ${text * 100} %: every tick was in view before they are sent`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await look(page, 'loose');
    await page.addStyleTag({ content: `html { font-size: ${text * 100}% }` });
    const seen = new Set<string>();
    for (
      let presses = 0;
      presses < 6 && (await sent(page)).length === 0;
      presses++
    ) {
      await page.keyboard.press('Meta+Enter');
      await page.waitForTimeout(150);
      // The list is only still fading.
      if ((await sent(page)).length > 0) break;
      for (const id of ['A', 'B']) {
        const row = answers(page).locator(`[data-option=${id}]`);
        if ((await row.count()) === 0) continue;
        const [box, list] = [
          (await row.boundingBox())!,
          (await answers(page).boundingBox())!,
        ];
        if (
          Math.min(box.y + box.height, list.y + list.height) -
            Math.max(box.y, list.y) >=
          box.height / 2
        )
          seen.add(id);
      }
    }
    expect([...seen].sort()).toEqual(['A', 'B']);
    expect(await sent(page)).toMatchObject([{ options: ['A', 'B'] }]);
  });
}

test('several: the button that sends shows ticks nobody has seen first, too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await look(page, 'loose');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.keyboard.press('Meta+Enter');
  await answers(page)
    .getByRole('button', { name: /^Send 2/ })
    .focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  expect(await sent(page)).toEqual([]);
  for (let i = 0; i < 4 && (await sent(page)).length === 0; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  expect(await sent(page)).toMatchObject([{ options: ['A', 'B'] }]);
});

test('a letter works even where its answer never fits into the list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await look(page, 'many');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  for (let i = 0; i < 3 && (await sent(page)).length === 0; i++) {
    await page.keyboard.press('x');
    await page.waitForTimeout(150);
  }
  expect(await sent(page)).toMatchObject([{ option: 'no' }]);
});

test("a click on the picture closes the list, moving the picture doesn't", async ({
  page,
}) => {
  await look(page, 'wide');
  await all(page).click();
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.move(340, 320, { steps: 3 });
  await page.mouse.up();
  await expect(answers(page)).toBeVisible();
  await page.mouse.click(300, 300);
  await expect(answers(page)).toHaveCount(0);
  expect(await sent(page)).toEqual([]);
});

for (const key of ['Meta+Enter', 'c']) {
  test(`several: ${key} shows what is ticked first, the next press counts`, async ({
    page,
  }) => {
    await look(page, 'loose');
    expect(await capsOf(all(page))).toEqual(['⌘↵']);
    await page.keyboard.press(key);
    const ticked = answers(page).getByRole('checkbox', { checked: true });
    await expect(ticked).toHaveCount(2);
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('c');
    await expect(ticked).toHaveCount(3);
    await expect(button(page, 'Send 3 of 4')).toBeVisible();
    await page.keyboard.press('Meta+Enter');
    await expect
      .poll(() => sent(page))
      .toMatchObject([{ options: ['A', 'B', 'C'] }]);
  });
}

for (const from of ['picture', 'list']) {
  test(`several, with Return chosen, opened from the ${from}: the next Return sends`, async ({
    page,
  }) => {
    await open(page, 'loose', '&accept=return');
    if (from === 'list') await page.keyboard.press('Meta+ArrowLeft');
    else await page.getByRole('button', { name: /show in full size/ }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await expect(answers(page)).toBeFocused();
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('Enter');
    await expect
      .poll(() => sent(page))
      .toMatchObject([{ options: ['A', 'B'] }]);
  });
}

for (const key of ['Meta+Enter', 'a']) {
  test(`parts: ${key} goes back to the question and answers none`, async ({
    page,
  }) => {
    await look(page, 'loose', { down: 1 });
    await expect(button(page, 'Answer in the question')).toBeVisible();
    await page.keyboard.press(key);
    await expect(full(page)).toBeHidden();
    await expect(title(page)).toBeFocused();
    await expect(page.getByText('0 of 3 answered')).toBeVisible();
  });
}

test('parts, all answered: Cmd + Return goes back first, then sends', async ({
  page,
}) => {
  await open(page, 'loose');
  await page.keyboard.press('Meta+ArrowDown');
  for (let n = 0; n < 3; n++) await page.keyboard.press('Meta+Enter');
  await expect(
    page.getByRole('button', { name: 'Send all 3 answers' }),
  ).toBeFocused();
  await page.getByRole('button', { name: /show in full size/ }).click();
  await page.keyboard.press('Meta+Enter');
  await expect(full(page)).toBeHidden();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([
      { parts: [{ option: 'A' }, { option: 'A' }, { option: 'B' }] },
    ]);
});

test("what can't be undone still asks, a change needs words", async ({
  page,
}) => {
  await look(page, 'loose', { down: 2 });
  await page.keyboard.press('Meta+Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveText('Publish the new title screen?');
  await page.keyboard.press('Space');
  await button(page, 'Change it').click();
  await expect(full(page)).toBeHidden();
  await expect(page.locator('#note')).toBeFocused();
});

test('own words: the button leads to the field', async ({ page }) => {
  await open(page, 'loose');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Meta+ArrowDown');
  await page.getByRole('button', { name: /show in full size/ }).click();
  await button(page, 'Write an answer').click();
  await expect(full(page)).toBeHidden();
  await expect(page.locator('#note')).toBeFocused();
});

/** Width of the picture in full size before there was a list, measured at 0618529. The user: it should be as large as possible. */
const before: [
  scene: Scene,
  down: number,
  right: number,
  width: number,
  height: number,
  picture: number,
][] = [
  ['wide', 0, 1, 1440, 900, 1440],
  ['wide', 0, 1, 1100, 700, 1100],
  ['wide', 0, 1, 320, 640, 320],
  ['many', 0, 0, 1440, 900, 468],
  ['many', 0, 0, 1100, 700, 390],
  ['many', 0, 2, 1100, 700, 390],
  ['many', 0, 2, 700, 760, 390],
  ['many', 0, 2, 320, 640, 234],
  ['inbox', 0, 0, 800, 560, 312],
  ['inbox', 0, 0, 800, 680, 390],
  ['inbox', 0, 0, 800, 800, 468],
  ['inbox', 0, 0, 320, 640, 312],
  ['three', 0, 0, 760, 560, 753],
  ['wide', 0, 0, 840, 480, 840],
  ['mixed', 0, 0, 1100, 700, 720],
  ['mixed', 0, 0, 700, 760, 700],
  ['loose', 0, 0, 700, 760, 700],
  ['loose', 0, 0, 320, 640, 320],
  ['loose', 2, 0, 1100, 700, 1100],
  ['loose', 2, 0, 320, 640, 320],
];
for (const [scene, down, right, width, height, picture] of before) {
  test(`${scene} ${down} ${right}, ${width} by ${height}: the picture is as large as before, and nothing sticks out`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await look(page, scene, { down, right });
    await still(page);
    const media = full(page).locator('img, video').first();
    expect(
      Math.round((await media.boundingBox())!.width),
    ).toBeGreaterThanOrEqual(picture);
    for (const control of await full(page).getByRole('button').all()) {
      const box = (await control.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
}
