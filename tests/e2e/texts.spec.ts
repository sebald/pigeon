/** Questions whose answers are texts: tiles beside each other, like pictures. */
import { expect, test, type Page } from '@playwright/test';

import { capsOf, oneAtATime, open, sent } from './helpers';

const tile = (page: Page, id: string) =>
  page.locator(`main [data-option="${id}"]`);
const more = (page: Page, id: string) =>
  page.getByRole('button', { name: `Read all of ${id}` });
const answer = (page: Page, id: string) =>
  page.getByRole('main').getByRole('button', { name: `Go on with ${id}` });

test('each text is an answer of its own, with its button right below it', async ({
  page,
}) => {
  await open(page, 'texts');
  const tops = [];
  for (const id of ['A', 'B', 'C']) {
    const text = (await tile(page, id).locator('[data-text]').boundingBox())!;
    const button = (await answer(page, id).boundingBox())!;
    expect(button.x).toBeCloseTo(text.x, -1);
    expect(button.y).toBeGreaterThan(text.y + text.height);
    await expect(answer(page, id)).toBeInViewport({ ratio: 1 });
    tops.push([text.y, button.y]);
  }
  expect(tops[1]).toEqual(tops[0]);
  expect(tops[2]).toEqual(tops[0]);
  await expect(
    page.getByRole('button', { name: 'None of them yet' }),
  ).toBeVisible();
});

test("a text that goes on says so, a whole one doesn't", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'texts');
  for (const id of ['A', 'B', 'C']) await expect(more(page, id)).toBeVisible();
  await expect(tile(page, 'A').getByText(`Read all of A`)).toBeInViewport({
    ratio: 1,
  });
  await page.keyboard.press('Meta+ArrowDown');
  await expect(
    page.getByText('Look after a lighthouse for thirty nights.'),
  ).toBeVisible();
  await expect(page.locator('[data-goes-on]')).toHaveCount(0);
});

test('the arrows go through the texts, and Cmd + Return takes the one with the focus', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(tile(page, 'C').locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'C' }]);
});

test('a text is never read as HTML, and one from right to left starts at the right', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  await expect(tile(page, 'B').locator('[data-text] p')).toHaveText(
    '<i>Harbor</i>, a small game about a lighthouse. harbor.example/play',
  );
  const sides = await tile(page, 'E')
    .locator('[data-text] p')
    .evaluate(p => {
      const range = document.createRange();
      range.setStart(p.firstChild!, 0);
      range.setEnd(p.firstChild!, 3);
      const [box, letters] = [
        p.getBoundingClientRect(),
        range.getBoundingClientRect(),
      ];
      return {
        left: letters.left - box.left,
        right: box.right - letters.right,
      };
    });
  expect(sides.right).toBeLessThan(sides.left);
});

test('the recommended one says so: beside the others, one at a time and large', async ({
  page,
}) => {
  await open(page, 'texts');
  const says = page.locator('main').getByText('Recommended', { exact: true });
  // The name and the word together. In full size a button in the bar says it as well, for screen readers.
  const heading = page
    .locator('p, span')
    .filter({ has: page.locator('b') })
    .filter({ hasText: /^ARecommended$/ });
  await expect(says).toHaveCount(1);
  await expect(tile(page, 'A').locator(heading)).toBeVisible();
  await more(page, 'A').click();
  await expect(page.getByRole('dialog').locator(heading)).toBeVisible();
  await page.keyboard.press('Escape');
  await oneAtATime(page);
  await expect(says).toHaveCount(1);
  await expect(page.locator('main').locator(heading)).toBeVisible();
});

test('an answered one shows all texts and marks the chosen one', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('Meta+0');
  await page
    .getByRole('navigation', { name: 'Questions' })
    .getByRole('button', { name: /Which post about Harbor/ })
    .click();
  await expect(tile(page, 'B')).toContainText('You chose this');
  await expect(tile(page, 'A')).not.toContainText('Recommended');
  await expect(tile(page, 'C')).toContainText('Do you have ten minutes');
  await expect(answer(page, 'B')).toHaveCount(0);
});

const name = (page: Page, id: string) => tile(page, id).locator('[data-stop]');
const text = (page: Page, id: string) =>
  page.getByRole('region', { name: `Text ${id}` });

test('one at a time: a click shows a text and answers nothing, its button is in sight without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'texts');
  await oneAtATime(page);
  await expect(text(page, 'A')).toBeVisible();
  for (const id of ['B', 'C', 'A']) {
    await name(page, id).click();
    await expect(text(page, id)).toBeVisible();
    await expect(answer(page, id)).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole('main').getByRole('button', { name: /^Go on with/ }),
    ).toHaveCount(1);
  }
  expect(await sent(page)).toEqual([]);
  await name(page, 'C').click();
  await answer(page, 'C').click();
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'C' }]);
});

test('one at a time: the arrows change the text, Tab goes on to it and its button', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('ArrowDown');
  await expect(name(page, 'A')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(text(page, 'B')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(text(page, 'B')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(answer(page, 'B')).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'B' }]);
});

test('one at a time: in a text that goes on, up and down scroll it, and the next one starts at its top', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 620 });
  await open(page, 'texts');
  await oneAtATime(page);
  const scrolled = (id: string) =>
    text(page, id).evaluate(element => element.scrollTop);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await expect(text(page, 'A')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => scrolled('A')).toBeGreaterThan(0);
  await expect(text(page, 'A')).toBeFocused();
  await name(page, 'B').click();
  expect(await scrolled('B')).toBe(0);
});

test('one at a time: Space shows the text large, left and right go through the names as with pictures', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(name(page, 'B')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(text(page, 'B')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(name(page, 'A')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(large(page, 'B')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(full(page)).toHaveCount(0);
  expect(await sent(page)).toEqual([]);
});

test('one at a time: Space held down opens a text once, and once it is closed opens nothing', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await expect(large(page, 'A')).toBeVisible();
  await page.keyboard.up('Space');
  await page.keyboard.down('Space');
  await expect(full(page)).toHaveCount(0);
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  await expect(full(page)).toHaveCount(0);
  await page.keyboard.up('Space');
  await expect(name(page, 'A')).toBeFocused();
  await page.keyboard.press('Meta+y');
  await expect(large(page, 'A')).toBeVisible();
});

test('one at a time: the button stays where it is, however long the text', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  const places = new Set<number>();
  for (const id of ['A', 'B', 'C', 'D', 'E']) {
    await name(page, id).click();
    places.add(Math.round((await answer(page, id).boundingBox())!.y));
  }
  expect(places.size).toBe(1);
});

test('five texts: every answer is in sight without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'texts');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  const [bottom, room] = await page
    .locator('[data-page]')
    .evaluate(element => [element.scrollHeight, element.clientHeight]);
  expect(bottom).toBeLessThanOrEqual(room! + 1);
  for (const id of ['A', 'D', 'E'])
    await expect(answer(page, id)).toBeInViewport({ ratio: 1 });
});

test('one at a time: an answered one opens with the chosen text', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('Meta+0');
  await page
    .getByRole('navigation', { name: 'Questions' })
    .getByRole('button', { name: /Which post about Harbor/ })
    .click();
  await expect(name(page, 'B')).toContainText('You chose this');
  await expect(text(page, 'B')).toContainText('At four in the morning');
  await expect(answer(page, 'B')).toHaveCount(0);
});

test('one at a time: Cmd + Return takes the text one sees, wherever the focus is', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await name(page, 'C').click();
  await page.keyboard.press('n');
  await page.keyboard.press('Escape');
  await expect(page.locator('#title')).toBeFocused();
  await expect(text(page, 'C')).toBeVisible();
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'C' }]);
});

for (const from of ['title', 'name', 'text']) {
  test(`one at a time, focus on the ${from}: the letter of another text shows it, the next press takes it`, async ({
    page,
  }) => {
    await open(page, 'texts');
    await oneAtATime(page);
    if (from !== 'title') await name(page, 'A').click();
    if (from === 'text') await page.keyboard.press('Tab');
    await page.keyboard.press('c');
    await expect(text(page, 'C')).toBeVisible();
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('c');
    await expect.poll(() => sent(page)).toMatchObject([{ option: 'C' }]);
  });
}

test('one at a time: the letter of an answer that is no text counts at once', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('x');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'no' }]);
});

for (const one of [true, false]) {
  const how = one ? 'one at a time' : 'side by side';
  test(`${how}: Return in the note field sends only the words`, async ({
    page,
  }) => {
    await open(page, 'texts');
    if (one) {
      await oneAtATime(page);
      await name(page, 'C').click();
    }
    await page.keyboard.press('n');
    await page.keyboard.type('Shorter, please');
    await expect(
      page.getByRole('button', { name: 'Send as my own answer' }),
    ).toBeVisible();
    await page.keyboard.press('Enter');
    await expect
      .poll(() => sent(page))
      .toMatchObject([{ option: null, note: 'Shorter, please' }]);
  });

  test(`${how}: Esc in the note field, then Cmd + Return: the ${one ? 'shown' : 'recommended'} text with the note`, async ({
    page,
  }) => {
    await open(page, 'texts');
    if (one) {
      await oneAtATime(page);
      await name(page, 'C').click();
    }
    await page.keyboard.press('n');
    await page.keyboard.type('Without the link');
    await expect(
      page
        .locator('[data-field]')
        .getByText('to the answers')
        .and(page.locator('[data-where]')),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      answer(page, one ? 'C' : 'A')
        .locator('kbd')
        .first(),
    ).toBeVisible();
    await page.keyboard.press('Meta+Enter');
    await expect
      .poll(() => sent(page))
      .toMatchObject([{ option: one ? 'C' : 'A', note: 'Without the link' }]);
  });
}

for (const [width, height, text] of [
  [480, 480, 1],
  [320, 640, 1],
  [700, 600, 1],
  [980, 720, 2],
] as const) {
  test(`one at a time, ${width} by ${height}, text ${text * 100} %: a text is in view before a key sends it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'texts');
    await page.addStyleTag({ content: `html { font-size: ${text * 100}% }` });
    await oneAtATime(page);
    const seen = (id: string) =>
      main(page)
        .getByRole('region', { name: `Text ${id}` })
        .evaluate(element => {
          const [box, view] = [
            element.getBoundingClientRect(),
            element.closest('[data-page]')!.getBoundingClientRect(),
          ];
          const [top, bottom] = [
            Math.max(0, view.top),
            Math.min(innerHeight, view.bottom),
          ];
          return (
            (Math.min(box.bottom, bottom) - Math.max(box.top, top)) /
            Math.min(box.height, bottom - top)
          );
        });
    await page.keyboard.press('b');
    await expect.poll(() => seen('B')).toBeGreaterThan(0.4);
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('b');
    await expect.poll(() => sent(page)).toMatchObject([{ option: 'B' }]);

    // The next question, with Cmd + Return.
    await expect(page.locator('#title')).toHaveText(
      'Which line goes under the title?',
    );
    for (let i = 0; i < 3 && (await sent(page)).length < 2; i++) {
      const before = await seen('B');
      await page.keyboard.press('Meta+Enter');
      await page.waitForTimeout(150);
      if ((await sent(page)).length === 2) expect(before).toBeGreaterThan(0.4);
    }
    expect(await sent(page)).toMatchObject([{ option: 'B' }, { option: 'B' }]);
  });
}

test("one at a time: the button alone in view isn't enough to send its text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await open(page, 'texts');
  // The button as high as with a name over several lines.
  await page.addStyleTag({
    content:
      'html { font-size: 200% } main [data-reading] + div { padding-bottom: 8rem }',
  });
  await oneAtATime(page);
  await expect(text(page, 'A')).toBeVisible();
  // Less than half of the text, and all of the button.
  await page
    .locator('[data-page]')
    .evaluate(element => element.scrollTo(0, element.scrollHeight));
  await expect(answer(page, 'A')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Meta+Enter');
  await page.waitForTimeout(150);
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'A' }]);
});

test('one at a time: answered, it opens with the chosen text, whatever was read last', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await page.keyboard.press('c');
  await page.keyboard.press('Space');
  await page.keyboard.press('a');
  await page.keyboard.press('a');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'A' }]);
  await page.keyboard.press('Meta+z');
  await expect(text(page, 'A')).toBeVisible();
});

test('only the recommended answer is violet, and only the one Cmd + Return takes shows its keys', async ({
  page,
}) => {
  await open(page, 'texts');
  const look = () =>
    main(page)
      .getByRole('button', { name: /^Go on with/ })
      .evaluateAll(all =>
        all.map(
          button =>
            `${button.textContent!.slice(0, 12)} ${getComputedStyle(button).backgroundColor}`,
        ),
      );
  const [a, b, c] = await look();
  const violet = a!.slice(13);
  expect(b).not.toContain(violet);
  expect(c).not.toContain(violet);
  expect(
    await Promise.all(['A', 'B', 'C'].map(id => capsOf(answer(page, id)))),
  ).toEqual([['⌘↵'], ['B'], ['C']]);
  await oneAtATime(page);
  expect(await look()).toEqual([a]);
  await name(page, 'C').click();
  await expect
    .poll(async () => (await look())[0])
    .toBe(b!.replace('with B', 'with C'));
  await page.keyboard.press('n');
  await page.keyboard.press('Escape');
  expect(await capsOf(answer(page, 'C'))).toEqual(['⌘↵']);
});

const main = (page: Page) => page.getByRole('main');
const full = (page: Page) => page.getByRole('dialog');
const large = (page: Page, id: string) =>
  full(page).getByRole('region', { name: `Text ${id}` });

test('large: the whole text with its button, and what is open is what Cmd + Return sends', async ({
  page,
}) => {
  await open(page, 'texts');
  await more(page, 'B').click();
  await expect(large(page, 'B')).toContainText('At four in the morning');
  await expect(full(page)).toHaveAccessibleName(/Which post/);
  await expect(
    full(page).getByRole('button', { name: 'Go on with B' }),
  ).toBeInViewport({ ratio: 1 });
  await expect(full(page).getByRole('group', { name: 'Zoom' })).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(large(page, 'C')).toBeVisible();
  await expect(
    full(page).getByRole('button', { name: /^Go on with/ }),
  ).toHaveCount(1);
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ option: 'C' }]);
});

test('large: up and down scroll, and the next text starts at its top', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 420 });
  await open(page, 'texts');
  await page.keyboard.press('Space');
  const scrolled = (id: string) =>
    large(page, id).evaluate(element => element.scrollTop);
  await expect(large(page, 'A')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => scrolled('A')).toBeGreaterThan(80);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => scrolled('A')).toBe(80);
  await page.keyboard.press('ArrowRight');
  expect(await scrolled('B')).toBe(0);
});

test('large: the letter of another text opens the list first, a click on the text closes it', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('Space');
  await page.keyboard.press('b');
  const list = full(page).locator('[data-all-answers]');
  await expect(list).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(4);
  expect(await sent(page)).toEqual([]);
  await large(page, 'A').click({ position: { x: 40, y: 40 } });
  await expect(list).toHaveCount(0);
  expect(await sent(page)).toEqual([]);
});

test('large: Esc goes back to the text one saw last, in both ways to show them', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(more(page, 'B')).toBeFocused();
  await oneAtATime(page);
  await page.keyboard.press('Space');
  await expect(large(page, 'B')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(full(page)).toHaveCount(0);
  await expect(text(page, 'C')).toBeVisible();
});

test('large: an answered one can be read, and nothing can be sent', async ({
  page,
}) => {
  await open(page, 'texts');
  await page.keyboard.press('Meta+0');
  await page
    .getByRole('navigation', { name: 'Questions' })
    .getByRole('button', { name: /Which post about Harbor/ })
    .click();
  await more(page, 'B').click();
  await expect(large(page, 'B')).toContainText('You chose this');
  await expect(
    full(page).getByRole('button', { name: /^Go on with|All answers/ }),
  ).toHaveCount(0);
  // What was recommended no longer counts, so its letter looks like the others.
  const names = full(page).getByRole('group', { name: 'Texts' });
  await expect(names.getByRole('button')).toHaveText(['A', 'B', 'C']);
  const colours = await names
    .getByRole('button', { pressed: false })
    .evaluateAll(all => all.map(name => getComputedStyle(name).color));
  expect(colours).toHaveLength(2);
  expect(colours[0]).toBe(colours[1]);
});
