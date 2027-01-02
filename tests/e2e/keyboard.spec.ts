import { expect, test, type Page } from '@playwright/test';

import {
  arrive,
  capsOf,
  deliver,
  list,
  open,
  title,
  row,
  rows,
  sent,
  status,
  still,
  toasts,
  update,
} from './helpers';

test('the sender identifies the asking agent when switching questions', async ({
  page,
}) => {
  await open(page, 'inbox');
  const icon = page.locator('.sender').getByRole('img');
  await expect(icon).toHaveAccessibleName('Claude');
  await row(page, 'Merge the date picker fix?').click();
  await expect(icon).toHaveAccessibleName('Codex');
  await row(page, 'Which title screen?').click();
  await expect(icon).toHaveAccessibleName('Antigravity');
  await row(page, 'Is the new menu clear on a phone?').click();
  await expect(icon).toHaveCount(0);
});

test('Cmd + Return takes the recommendation, the next question is there, Cmd + Z brings it back', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Enter');
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await expect(title(page)).toBeFocused();
  await expect(status(page)).toHaveText(`Sent “Use B” to Pip's hat.`);
  // Only what one sees: an unseen Undo keeps the room for this one.
  await expect(toasts(page)).toHaveText(
    /^Sent “Use B”\s*to Pip's hat\s*Undo\s*Z$/,
    { useInnerText: true },
  );
  expect(await sent(page)).toEqual([
    {
      number: 42,
      revision: 1,
      option: 'B',
      options: null,
      parts: [],
      note: null,
    },
  ]);

  await page.keyboard.press('Meta+z');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(toasts(page)).toHaveCount(0);
  await expect(rows(page).first()).toContainText('Which hat');
  expect(await sent(page)).toEqual([]);
});

test('a note goes along with the letter, and Return in the field sends only the text, whatever its lines', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('n');
  await page.keyboard.type('bitte an der Nase'); // letters are only text here
  await page.keyboard.press('Escape');
  await page.keyboard.press('a');
  await still(page);
  await page.keyboard.press('Meta+ArrowDown');
  await expect(title(page)).toHaveText('Which title screen?');
  await page.keyboard.press('n');
  expect(
    await capsOf(page.getByRole('button', { name: 'Use A', exact: true })),
  ).toEqual([]);
  await page.keyboard.type('None');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('of ');
  await page.keyboard.press('Alt+Enter');
  await page.keyboard.type('them');
  expect(
    await capsOf(page.getByRole('button', { name: 'Send as my own answer' })),
  ).toEqual(['↵']);
  await page.keyboard.press('Meta+ArrowDown'); // belongs to the text
  await expect(title(page)).toHaveText('Which title screen?');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Keep the fog on the water?');
  expect(await sent(page)).toEqual([
    {
      number: 42,
      revision: 1,
      option: 'A',
      options: null,
      parts: [],
      note: 'bitte an der Nase',
    },
    {
      number: 40,
      revision: 1,
      option: null,
      options: null,
      parts: [],
      note: 'None\nof \nthem',
    },
  ]);
});

test('merging needs Cmd + Shift + Return, the same keys twice never merge', async ({
  page,
}) => {
  await open(page, 'pull-request');
  const dialog = page.getByRole('alertdialog', {
    name: 'Merge #1234 into main?',
  });
  for (let i = 0; i < 6; i++) await page.keyboard.press('Meta+Enter');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  // It says what is missing.
  await expect(dialog.getByRole('alert')).toHaveText(
    'Almost! Hold Shift ⇧ as well.',
  );
  await page.keyboard.press('Tab'); // on "Yes, merge it"
  await page.keyboard.press('Enter');
  await page.keyboard.press('Meta+Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toBeFocused();

  await page.keyboard.press('y');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Meta+Shift+Enter');
  await expect(dialog).toBeHidden();
  await expect(title(page)).toHaveText('Which title screen?');
  await expect(title(page)).toBeFocused();
  expect(await sent(page)).toMatchObject([{ option: 'yes' }]);
});

test('full size: options keep zoom and place, Cmd + Return takes the one that is shown', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('Space');
  const full = page.getByRole('dialog', { name: 'Which title screen?' });
  const picture = full.getByRole('img');
  await full.getByRole('button', { name: 'Zoom in' }).click();
  await full.getByRole('button', { name: 'Move right' }).click();
  await expect(full.getByRole('status', { name: 'Zoom' })).toHaveText('150%');
  await still(page);
  const before = await picture.boundingBox();

  await page.keyboard.press('ArrowRight');
  await expect(
    full.getByRole('button', { name: 'B', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(await picture.boundingBox()).toEqual(before);
  await page.keyboard.press('Shift+ArrowLeft');
  expect((await picture.boundingBox())!.x).toBeGreaterThan(before!.x);

  await page.keyboard.press('Escape');
  await expect(full).toBeHidden();
  await expect(title(page)).toBeFocused();

  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  expect(await capsOf(full.getByRole('button', { name: 'Use B' }))).toEqual([
    '⌘↵',
  ]);
  await page.keyboard.press('Meta+Enter');
  await expect(full).toBeHidden();
  expect(await sent(page)).toMatchObject([{ option: 'B' }]);
});

test('full size, opened from a picture, gives the focus back to it', async ({
  page,
}) => {
  await open(page, 'inbox');
  const picture = page.getByRole('button', { name: /tall top hat/ });
  await picture.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByText('700%')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picture).toBeFocused();
});

/** What the picture in full size is doing: the properties that move, and where it is. */
const flight = (page: Page) =>
  page
    .getByRole('dialog')
    .getByRole('img')
    .evaluate(image => ({
      moves: image
        .getAnimations()
        .flatMap(animation =>
          Object.keys((animation.effect as KeyframeEffect).getKeyframes()[0]!),
        )
        .filter(name => ['transform', 'opacity'].includes(name)),
      left: image.getBoundingClientRect().left,
      width: image.getBoundingClientRect().width,
    }));
const slowly = (page: Page) =>
  page.addStyleTag({
    content:
      ':root { --time-grow: 5s !important; --time-shrink: 5s !important }',
  });

test('the picture grows out of its place in the question, the next key works while it goes back', async ({
  page,
}) => {
  await open(page, 'wide');
  await slowly(page);
  const place = (await page
    .getByRole('button', { name: /fills the picture/ })
    .boundingBox())!;
  await page.keyboard.press('Space');
  const start = await flight(page);
  expect(start.moves).toEqual(['transform']);
  expect(Math.abs(start.left - place.x)).toBeLessThan(place.width / 2);
  expect(start.width).toBeLessThan(place.width * 1.5);

  await page.keyboard.press('Escape');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(
    page.getByRole('button', { name: /small lighthouse/ }),
  ).toBeFocused();
  await page.addStyleTag({ content: ':root { --time-shrink: 0s !important }' });
  await page.evaluate(() =>
    document.getAnimations().forEach(animation => animation.finish()),
  );
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.getByRole('button', { name: /small lighthouse/ }),
  ).toBeFocused();
});

test('a picture that is scrolled away only fades', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await open(page, 'wide');
  await slowly(page);
  await page
    .locator('[data-page]')
    .evaluate(question => question.scrollTo(0, question.scrollHeight));
  await page.keyboard.press('Space');
  expect((await flight(page)).moves).toEqual(['opacity']);
});

test('the list closes with Cmd + B, and the button, and stays closed', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+b');
  await expect(list(page)).toBeHidden();
  await page.reload();
  await expect(title(page)).toBeVisible();
  await expect(list(page)).toBeHidden();
  await page.getByRole('button', { name: 'Question list' }).click();
  await expect(list(page)).toBeVisible();
});

test('in one column the question stays where one reads it when the list closes and opens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 700 });
  await open(page, 'many');
  const at = () =>
    title(page).evaluate(one => Math.round(one.getBoundingClientRect().top));
  const scrollTo = (place: number) =>
    title(page).evaluate(
      (one, place) =>
        window.scrollBy(0, one.getBoundingClientRect().top - place),
      place,
    );
  const press = async (way: 'key' | 'button') => {
    if (way === 'key') await page.keyboard.press('Meta+b');
    // Not click() of the page: that would scroll up to the button first.
    else
      await page
        .getByRole('button', { name: /^Question list/ })
        .evaluate((one: HTMLElement) => one.click());
  };
  const shown = page.locator('#list');
  for (const way of ['key', 'button'] as const) {
    await scrollTo(-100);
    await press(way);
    await expect(shown).toBeHidden();
    expect(await at(), way).toBe(-100);
    await press(way);
    await expect(shown).toBeVisible();
    expect(await at(), way).toBe(-100);

    // Its title was further down than it can be without the list: then it stands at the top.
    await scrollTo(262);
    await press(way);
    await expect(shown).toBeHidden();
    expect(await page.evaluate(() => scrollY), way).toBe(0);
    await expect(title(page)).toBeInViewport();

    // At the top of the page nothing scrolls, so one sees the list come.
    await press(way);
    await expect(shown).toBeVisible();
    expect(await page.evaluate(() => scrollY), way).toBe(0);
  }
});

test("an answer to an old version isn't sent, the new one is shown", async ({
  page,
}) => {
  await open(page, 'inbox');
  await update(page, 42, 'B is a bit shorter.', true);
  await page.keyboard.press('b');
  await expect(
    page.getByText('Not sent, the question changed').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Changed just now', exact: true }),
  ).toBeVisible();
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('b');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ number: 42, revision: 2, option: 'B' }]);
});

test('a new question is announced and leaves the focus alone', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('n');
  await arrive(page);
  await expect(status(page)).toHaveText(/New question from Newcomer/);
  await expect(page.getByRole('textbox')).toBeFocused();
});

test('without letter keys the letters and their hints are gone', async ({
  page,
}) => {
  await open(page, 'inbox', '&letters=off');
  await page.keyboard.press('a');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(
    page.getByRole('button', { name: 'Use A', exact: true }),
  ).toHaveText('Use A');
  await expect(
    page.getByRole('button', { name: 'Use B', exact: true }),
  ).toHaveText('Use B');
});

for (const [kind, name, first] of [
  ['one answer', 'Where should', /^A: Above the field /],
  ['several answers', 'Which of these should', /^A: Contrast of the hints /],
  ['parts', 'Three things about', /^A: (?!.*A: )/],
] as const)
  test(`rows keep their letter without letter keys, at the same place and not as a key: ${kind}`, async ({
    page,
  }) => {
    const places: number[] = [];
    for (const more of ['', '&letters=off']) {
      await open(page, 'kinds', more);
      await row(page, name).first().click();
      const answer = page
        .locator('main [data-option="A"]')
        .first()
        .locator('button');
      await expect(answer).toBeVisible();
      await still(page);
      // Once, before its words, whether or not it is a key.
      await expect(answer).toHaveAccessibleName(first);
      const letter = answer.locator(more ? '[data-letter]' : 'kbd').first();
      await expect(letter).toHaveText('A');
      const box = (await letter.boundingBox())!;
      const words = (await answer.locator('[data-words]').boundingBox())!;
      places.push(box.x + box.width / 2, words.x);
      if (!more) continue;
      await expect(answer.locator('[data-cap="A"]')).toHaveCount(0);
      await expect(letter).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await page.keyboard.press('a');
      expect(await sent(page)).toEqual([]);
    }
    const [key, beside, plain, now] = places;
    expect(plain).toBeCloseTo(key!, 0);
    expect(now).toBeCloseTo(beside!, 0);
  });

for (const more of ['', '&letters=off'])
  test(`a row whose words have its letter says it once, ${more ? 'without' : 'with'} letter keys`, async ({
    page,
  }) => {
    await open(page, 'wide', more);
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: 'All answers' }).click();
    const answer = (id: string) =>
      page.locator(`[data-all-answers] [data-option="${id}"] button`);
    await expect(answer('A')).toHaveAccessibleName(/^Use A(?!.*A: )/);
    await expect(answer('B')).toHaveAccessibleName(/^Use B(?!.*B: )/);
  });

test('an answer nobody picked up can be copied with its question', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'not-picked-up');
  await page.getByRole('button', { name: 'Copy answer' }).click();
  await expect(status(page)).toHaveText('Copied');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('P37');
  expect(text).toContain('Question: Rounder corners on windows?');
  expect(text).toContain('My answer: A, "Use A"');
});

test('the list is one stop for Tab, the arrows move in it, Cmd + arrows go there and back', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+b');
  await expect(list(page)).toBeHidden();
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(list(page)).toBeVisible();
  await expect(row(page, 'Which hat')).toBeFocused();
  await expect(row(page, 'Which hat')).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('ArrowDown');
  await expect(row(page, 'Merge the date picker')).toBeFocused();
  await expect(row(page, 'Merge the date picker')).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await page.keyboard.press('End');
  await expect(row(page, 'Is the new menu')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('Meta+ArrowDown');
  await expect(row(page, 'Merge the date picker')).toBeFocused();

  // What chooses the list is another one.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Inbox' })).toBeFocused();
  await page.keyboard.press('Tab');
  expect(
    await list(page).evaluate(nav => nav.contains(document.activeElement)),
  ).toBe(false);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(row(page, 'Merge the date picker')).toBeFocused();
  await page.keyboard.press('Meta+ArrowRight');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Meta+ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
});

test('Space in the list shows the picture, closing goes back to the list', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+ArrowLeft');
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('dialog', { name: 'Which hat should Pip get?' }),
  ).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, 'Which hat')).toBeFocused();
});

test.describe('holding Cmd', () => {
  test('shows the numbers of all rows as long as it is held', async ({
    page,
  }) => {
    await open(page, 'inbox');
    const numbers = list(page).locator('li .with-cmd');
    await expect(numbers.first()).toHaveCSS('opacity', '0');
    await page.keyboard.down('Meta');
    await expect(numbers).toHaveText(['1', '2', '3', '4', '5']);
    for (const number of await numbers.all())
      await expect(number).toHaveCSS('opacity', '1');
    await expect(
      page.getByRole('button', { name: 'Question list' }).locator('.with-cmd'),
    ).toHaveCSS('opacity', '1');
    await page.keyboard.press('3');
    await expect(title(page)).toHaveText('Which title screen?');
    await expect(numbers.first()).toHaveCSS('opacity', '1');
    await page.keyboard.press('1');
    await expect(title(page)).toHaveText('Which hat should Pip get?');
    await page.keyboard.up('Meta');
    await expect(numbers.first()).toHaveCSS('opacity', '0');
  });

  test('never shows more than the numbers, however long', async ({ page }) => {
    await open(page, 'inbox');
    await page.keyboard.down('Meta');
    await expect(list(page).locator('li .with-cmd').first()).toHaveCSS(
      'opacity',
      '1',
    );
    // All keys used to come up after another half a second.
    await page.waitForTimeout(1200);
    await expect(page.getByText('Takes the option with the focus')).toHaveCount(
      0,
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test("isn't stuck when the window loses the keyboard", async ({ page }) => {
    await open(page, 'inbox');
    await page.keyboard.down('Meta');
    await expect(page.locator('html')).toHaveAttribute('data-cmd');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(page.locator('html')).not.toHaveAttribute('data-cmd');
  });

  test('Cmd + number works while typing and from full size', async ({
    page,
  }) => {
    await open(page, 'inbox');
    await page.keyboard.press('n');
    await page.keyboard.type('half a sen');
    await page.keyboard.press('Meta+3');
    await expect(title(page)).toHaveText('Which title screen?');
    await expect(title(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Meta+1');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(title(page)).toHaveText('Which hat should Pip get?');
    await expect(title(page)).toBeFocused();
    await expect(page.getByRole('textbox')).toHaveValue('half a sen');
  });
});

test.describe('moving through the options', () => {
  /** The option with the focus, by its button, and what Cmd + Return would take. They are always the same. */
  const meant = (page: Page) =>
    page.evaluate(() => {
      const focused =
        document.activeElement?.closest<HTMLElement>('[data-option]')?.dataset
          .option ?? document.activeElement?.id;
      const shown = [...document.querySelectorAll('main [data-option]')]
        .filter(option =>
          option.querySelector('[data-cap="⌘"] + [data-cap="↵"]'),
        )
        .map(option => (option as HTMLElement).dataset.option);
      return [focused, ...shown];
    });
  async function walk(
    page: Page,
    path: [key: string, focused: string, takes: string][],
  ) {
    for (const [key, focused, takes] of path) {
      await page.keyboard.press(key);
      expect(await meant(page), key).toEqual([focused, takes]);
    }
  }

  test('two by two, in all four directions, on to the note field and back to the question', async ({
    page,
  }) => {
    await open(page, 'wide');
    await walk(page, [
      ['ArrowDown', 'A', 'A'], // the recommended one
      ['ArrowDown', 'C', 'C'],
      ['ArrowLeft', 'B', 'B'],
      ['ArrowLeft', 'B', 'B'],
      ['ArrowUp', 'today', 'today'],
      ['ArrowUp', 'title', 'A'],
      ['ArrowRight', 'A', 'A'],
      ['ArrowDown', 'C', 'C'],
      ['ArrowDown', 'note', 'A'],
      ['Escape', 'title', 'A'],
      ['ArrowLeft', 'A', 'A'],
      ['ArrowDown', 'C', 'C'],
    ]);
    await expect(page.getByRole('button', { name: /only the lamp/ })).toHaveCSS(
      'outline-width',
      '4px',
    );
    await page.keyboard.press('Space');
    const full = page.getByRole('dialog', { name: 'Which title screen?' });
    await expect(
      full.getByRole('button', { name: 'C', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: /only the lamp/ }),
    ).toBeFocused();
    await page.keyboard.press('Meta+Enter');
    expect(await sent(page)).toMatchObject([{ number: 40, option: 'C' }]);
  });

  test('two by two in a narrow window is one column', async ({ page }) => {
    await page.setViewportSize({ width: 420, height: 800 });
    await open(page, 'wide');
    await walk(page, [
      ['ArrowDown', 'A', 'A'],
      ['ArrowRight', 'A', 'A'],
      ['ArrowUp', 'today', 'today'],
      ['ArrowDown', 'A', 'A'],
      ['ArrowDown', 'B', 'B'],
      ['ArrowDown', 'C', 'C'],
      ['ArrowDown', 'note', 'A'],
    ]);
  });

  test('three wide ones in a row, which they fill', async ({ page }) => {
    for (const [width, height] of [
      [1440, 900],
      [1920, 1100],
      [1000, 700],
    ] as const) {
      await page.setViewportSize({ width, height });
      await open(page, 'three');
      const pictures = page.locator('main figure');
      const lie = () =>
        pictures.evaluateAll(all => {
          const boxes = all.map(figure => figure.getBoundingClientRect());
          const room = document.querySelector('main [data-page]')!;
          const { paddingLeft, paddingRight } = getComputedStyle(room);
          const free =
            room.clientWidth -
            parseFloat(paddingLeft) -
            parseFloat(paddingRight);
          return {
            rows: new Set(boxes.map(box => Math.round(box.top))).size,
            left: Math.round(free - (boxes.at(-1)!.right - boxes[0]!.left)),
          };
        });
      await expect.poll(lie).toEqual({ rows: 1, left: 0 });
    }
    await walk(page, [
      ['ArrowRight', 'B', 'B'],
      ['ArrowRight', 'C', 'C'],
      ['ArrowLeft', 'B', 'B'],
      ['ArrowLeft', 'A', 'A'],
    ]);
  });

  test('three in a row', async ({ page }) => {
    await open(page, 'inbox');
    await walk(page, [
      ['ArrowRight', 'B', 'B'],
      ['ArrowLeft', 'A', 'A'],
      ['ArrowLeft', 'today', 'today'],
      ['ArrowDown', 'note', 'B'],
      ['Escape', 'title', 'B'],
    ]);
    await page.setViewportSize({ width: 420, height: 800 });
    await expect(
      page.getByRole('list').filter({ has: page.getByRole('figure') }),
    ).toHaveCSS('grid-template-columns', '180px 180px');
    // Two and one: B is below today's.
    await walk(page, [
      ['ArrowDown', 'B', 'B'],
      ['ArrowLeft', 'B', 'B'],
      ['ArrowUp', 'today', 'today'],
      ['ArrowRight', 'A', 'A'],
      ['ArrowDown', 'B', 'B'],
      ['ArrowDown', 'note', 'B'],
    ]);
  });

  test('buttons without pictures, and the confirmation still comes', async ({
    page,
  }) => {
    await open(page, 'pull-request');
    await walk(page, [
      ['ArrowDown', 'yes', 'yes'],
      ['ArrowRight', 'no', 'no'],
      ['ArrowRight', 'comments', 'comments'],
      ['ArrowUp', 'title', 'yes'],
      ['ArrowDown', 'yes', 'yes'],
      ['ArrowDown', 'note', 'yes'],
      ['Escape', 'title', 'yes'],
      ['ArrowUp', 'yes', 'yes'],
    ]);
    await page.keyboard.press('Meta+Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Yes, merge it' }),
    ).toBeFocused();
    expect(await sent(page)).toEqual([]);
  });

  test('buttons without pictures in a narrow window', async ({ page }) => {
    await page.setViewportSize({ width: 340, height: 700 });
    await open(page, 'pull-request');
    await page.keyboard.press('ArrowDown');
    // However they wrap, down goes through the rows and ends in the note field.
    const seen: unknown[] = [];
    for (let i = 0; i < 5 && (await meant(page))[0] !== 'note'; i++) {
      seen.push((await meant(page))[0]);
      await page.keyboard.press('ArrowDown');
    }
    expect(seen[0]).toBe('yes');
    expect(seen.length).toBeGreaterThan(1);
    expect((await meant(page))[0]).toBe('note');
  });
});

test('Tab reaches everything in the question, in reading order', async ({
  page,
}) => {
  await open(page, 'inbox');
  const names: string[] = [];
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab');
    names.push(
      await page.evaluate(
        () =>
          document.activeElement!.id ||
          document.activeElement!.querySelector('img')?.alt ||
          document
            .createTreeWalker(document.activeElement!, NodeFilter.SHOW_TEXT)
            .nextNode()!
            .textContent!.trim(),
      ),
    );
  }
  expect(names).toEqual([
    'Open 3 pictures',
    expect.stringContaining('small red cap'),
    "Keep today's",
    expect.stringContaining('tall top hat'),
    'Use A',
    expect.stringContaining('wide straw hat'),
    'Use B',
    'note',
    expect.anything(),
  ]);
  // It stands above the title, where one starts.
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowUp');
  await expect(title(page)).toHaveAccessibleDescription('1 earlier answer');
  await page.keyboard.press('Shift+Tab');
  await expect(
    page.getByRole('button', { name: '1 earlier answer' }),
  ).toBeFocused();
});

test('the key sheet opens with ?, closes with Esc, and gives the focus back', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('n');
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Keys' });
  await expect(
    sheet.getByText('Takes the option with the focus'),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('?');
  await expect(sheet).toBeVisible();
  await page.keyboard.press('?');
  await expect(sheet).toBeHidden();
});

test.describe('answering fast', () => {
  test('every answer has its own undo, everything ends at its place', async ({
    page,
  }) => {
    await open(page, 'inbox');
    for (const key of ['a', 'x', 'a']) {
      await page.keyboard.press(key);
      await still(page);
    }
    await expect(rows(page)).toHaveCount(2);
    await expect(toasts(page)).toHaveCount(3);
    expect(await capsOf(toasts(page).nth(0).getByRole('button'))).toEqual([]);
    expect(await capsOf(toasts(page).nth(2).getByRole('button'))).toEqual([
      '⌘Z',
    ]);

    await toasts(page).nth(1).getByRole('button', { name: 'Undo' }).focus();
    await page.keyboard.press('Enter');
    await expect(title(page)).toHaveText('Merge the date picker fix?');
    await expect(title(page)).toBeFocused();
    await page.keyboard.press('Meta+z');
    await expect(title(page)).toHaveText('Which title screen?');
    await expect(rows(page)).toContainText([
      'Merge the date picker fix?',
      'Which title screen?',
      'Keep the fog',
      'Is the new menu',
    ]);
    await expect(toasts(page)).toHaveCount(1);
    expect(await sent(page)).toMatchObject([{ number: 42 }]);
  });

  test("a second answer before the next question can be seen doesn't count", async ({
    page,
  }) => {
    await open(page, 'inbox');
    await page.addStyleTag({ content: ':root { --time-mark: 1s !important }' });
    await page.keyboard.press('a');
    await page.keyboard.press('x');
    await page.keyboard.press('Meta+Enter');
    await expect(title(page)).toHaveText('Merge the date picker fix?');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await still(page);
    expect(await sent(page)).toHaveLength(1);
    await page.keyboard.press('x');
    await expect(title(page)).toHaveText('Which title screen?');
  });

  test('undo while the row is still leaving, and a new question in the middle of it', async ({
    page,
  }) => {
    await open(page, 'inbox');
    // Slow enough to be surely in the middle.
    await page.addStyleTag({
      content: ':root { --time-leave: 3s !important }',
    });
    await page.keyboard.press('b');
    await expect(list(page).locator('li[data-leaving]')).toHaveCount(1);
    await arrive(page);
    await expect(
      list(page).getByText('Did this one just arrive?'),
    ).toBeVisible();
    await expect(list(page).locator('li[data-leaving]')).toHaveCount(1);
    await page.keyboard.press('Meta+z');
    await expect(list(page).locator('li[data-leaving]')).toHaveCount(0);
    await expect(rows(page).first()).toContainText('Which hat');
    await expect(rows(page)).toHaveCount(6);
    await expect(row(page, 'Which hat')).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  test('an undo that comes too late says so', async ({ page }) => {
    await open(page, 'inbox');
    await page.keyboard.press('b');
    await expect.poll(() => sent(page)).toHaveLength(1);
    await deliver(page, 42);
    await page.keyboard.press('Meta+z');
    await expect(toasts(page)).toHaveText(
      'Too late to undo, the answer is already on its way',
    );
    await expect(status(page)).toHaveText(
      'Too late to undo, the answer is already on its way',
    );
    await expect(title(page)).toHaveText('Merge the date picker fix?');
    await expect(rows(page).first()).toContainText('Merge the date picker');
  });
});

test('Undo goes away after its 10 seconds, also while it has the focus. Then the toast says that the answer was delivered, and leaves', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await page.clock.runFor(300);
  await still(page);
  await toasts(page).getByRole('button', { name: 'Undo' }).focus();
  await page.clock.runFor(8000);
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.runFor(2050);
  await expect(toasts(page)).toHaveText("Delivered to Pip's hat");
  await expect(status(page)).toHaveText("Delivered to Pip's hat.");
  await page.clock.runFor(3500);
  await expect(toasts(page)).toHaveCount(0);
  await expect(title(page)).toBeFocused();
});

test('Delivered names nobody if another session took the answer, and is never said if nobody did', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'inbox', '&taker=other');
  await page.keyboard.press('b');
  await page.clock.runFor(11_000);
  await expect(toasts(page)).toHaveText('Delivered Sent “Use B”');

  await open(page, 'inbox', '&taker=nobody');
  await page.keyboard.press('b');
  await page.clock.runFor(300);
  await still(page);
  await toasts(page).getByRole('button', { name: 'Undo' }).focus();
  await page.clock.runFor(10_000);
  await expect(toasts(page).getByRole('button', { name: 'Undo' })).toHaveCount(
    0,
  );
  await expect(toasts(page)).toContainText('Sent “Use B”');
  await expect(title(page)).toBeFocused();
  await page.clock.runFor(6000);
  await expect(
    toasts(page).getByRole('img', { name: 'Waiting for pickup' }),
  ).toBeVisible();
  await toasts(page).hover();
  await toasts(page).getByRole('button', { name: 'Close' }).click();
  await expect(toasts(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(`Sent “Use B” to Pip's hat.`);
});

test('a toast never covers what has the focus', async ({ page }) => {
  for (const height of [900, 620]) {
    await page.setViewportSize({ width: 1100, height });
    await open(page, 'inbox');
    await page.keyboard.press('b');
    await still(page);
    await page.keyboard.press('x');
    for (let i = 0; i < 11; i++) {
      await page.keyboard.press('Tab');
      await still(page);
      const covered = await page.evaluate(() => {
        const focused = document.activeElement!;
        const toaster = document.querySelector('[aria-label="Just now"]')!;
        if (focused === document.body || toaster.contains(focused)) return null;
        const [a, b] = [
          focused.getBoundingClientRect(),
          toaster.getBoundingClientRect(),
        ];
        const over =
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        // A picture that is taller than the room beside it can only be covered in part.
        return over && a.height < 200 ? focused.outerHTML.slice(0, 200) : null;
      });
      expect(covered).toBeNull();
    }
  }
});

test('with less motion nothing travels, but everything still works', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'inbox');
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      for (const animation of document.getAnimations()) {
        for (const frame of (
          animation.effect as KeyframeEffect
        ).getKeyframes()) {
          for (const name of [
            'transform',
            'translate',
            'scale',
            'gridTemplateRows',
          ])
            if (name in frame && frame[name] !== 'none') seen.add(name);
        }
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('Meta+Enter');
  await expect(toasts(page)).toHaveCount(1);
  await expect(list(page).locator('li')).toHaveCount(5);
  await page.keyboard.press('Meta+z');
  await expect(rows(page)).toHaveCount(5);
  await page.keyboard.press('Meta+b');
  await expect(list(page)).toBeHidden();
  await page.keyboard.press('Meta+b');
  await expect(list(page)).toBeVisible();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
  // Folding is a jump there, without steps in between.
  expect(
    await page.evaluate(() =>
      [...(window as unknown as { seen: Set<string> }).seen].filter(
        name => name !== 'gridTemplateRows',
      ),
    ),
  ).toEqual([]);
});

test('details open and close without making the pictures smaller, and come into view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await open(page, 'many');
  const picture = page.getByRole('main').locator('figure img').first();
  const before = await picture.boundingBox();
  const button = page.getByRole('button', { name: 'More details' });
  await button.click();
  await still(page);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Line one.')).toBeInViewport();
  expect(await picture.boundingBox()).toMatchObject({
    width: before!.width,
    height: before!.height,
  });
  await button.click();
  await expect(page.getByText('Line one.')).toHaveCount(0);
});

test('the words in the note field are in its middle, empty and written', async ({
  page,
}) => {
  await open(page, 'pull-request');
  const off = () =>
    page.locator('#note').evaluate(note => {
      const [words, field] = [note, note.closest('[data-field]')!].map(
        element => element.getBoundingClientRect(),
      );
      return Math.abs(
        words!.top + words!.height / 2 - (field!.top + field!.height / 2),
      );
    });
  expect(await off()).toBeLessThan(0.6);
  await page.keyboard.press('n');
  await page.keyboard.type('Hm');
  await still(page);
  expect(await off()).toBeLessThan(0.6);
});

test('without the list, who is asking stands beside its button and the number on it, not below them', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+b');
  for (const width of [1000, 1300]) {
    await page.setViewportSize({ width, height: 700 });
    await still(page);
    const count = (await page
      .getByRole('button', { name: /Question list, \d+ waiting/ })
      .locator(':scope > .glides')
      .boundingBox())!;
    const sender = (await page.locator('.sender').boundingBox())!;
    expect(sender.x - (count.x + count.width)).toBeGreaterThan(4);
  }
});

test('a changed question speaks of the answer, however it is given', async ({
  page,
}) => {
  await open(page, 'inbox');
  await update(page, 42, 'B is a bit shorter.');
  await expect(page.getByLabel('Question updated')).toContainText(
    'B is a bit shorter. Your answer counts for this version.',
  );
});
