import { expect, test, type Page } from '@playwright/test';

import type { Demo } from '../../src/demo';
import {
  arrive,
  open,
  row,
  rows,
  still,
  title,
  update,
  withdraw,
} from './helpers';

/** What is new, as a screen reader hears it. The dot has to say the same. */
async function fresh(page: Page) {
  const found = await rows(page).evaluateAll(all =>
    all.map(li => ({
      number: Number(li.querySelector<HTMLElement>('[data-row]')!.dataset.row),
      said: li.textContent!.includes('New: '),
      seen: [...li.querySelectorAll<HTMLElement>('[data-new]')].filter(
        dot => dot.offsetWidth > 0,
      ).length,
    })),
  );
  for (const { said, seen } of found) expect(seen).toBe(said ? 1 : 0);
  return found.filter(({ said }) => said).map(({ number }) => number);
}
/** Longer than the second it takes. */
const aWhile = (page: Page) => page.waitForTimeout(1300);
const clickNotification = (page: Page, number: number) =>
  page.evaluate(
    n => (window as unknown as { pigeon: Demo }).pigeon.clickNotification(n),
    number,
  );

test('the one Pigeon opens at the start stays new, until the user scrolls, clicks or types', async ({
  page,
}) => {
  const deeds: [string, () => Promise<unknown>][] = [
    [
      'scrolls',
      async () => (await title(page).hover(), page.mouse.wheel(0, 40)),
    ],
    ['clicks', () => title(page).click()],
    [
      'types',
      async () => (await page.keyboard.press('n'), page.keyboard.type('hm')),
    ],
    ['moves', () => page.keyboard.press('ArrowDown')],
  ];
  for (const [name, act] of deeds) {
    await open(page, 'inbox');
    await aWhile(page);
    expect(await fresh(page), name).toEqual([42, 41, 40, 39, 43]);
    await act();
    await expect.poll(() => fresh(page), name).toEqual([41, 40, 39, 43]);
  }
});

test("one that the user opens is looked at after a second, going past isn't enough", async ({
  page,
}) => {
  await open(page, 'inbox');
  await row(page, 'Merge the date picker fix?').click();
  expect(await fresh(page)).toContain(41);
  await expect.poll(() => fresh(page)).toEqual([42, 40, 39, 43]);
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  await expect.poll(() => fresh(page)).toEqual([42, 40, 39]);
});

test("the key that answers doesn't count for the next question, going on from it does", async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await aWhile(page);
  expect(await fresh(page)).toEqual([41, 40, 39, 43]);
  await page.keyboard.press('Meta+ArrowDown');
  await expect.poll(() => fresh(page)).not.toContain(41);
});

test("a key that is still held down doesn't count either", async ({ page }) => {
  await open(page, 'inbox');
  await page.keyboard.down('b');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  for (let i = 0; i < 3; i++) await page.keyboard.down('b');
  await page.keyboard.up('b');
  await aWhile(page);
  expect(await fresh(page)).toContain(41);
});

test('nor does a key pressed twice or a double click', async ({ page }) => {
  for (const act of [
    async () => (
      await page.keyboard.press('b'),
      await page.waitForTimeout(400),
      page.keyboard.press('b')
    ),
    () => page.getByRole('button', { name: 'Use B' }).dblclick(),
  ]) {
    await open(page, 'inbox');
    await act();
    await expect(title(page)).toHaveText('Merge the date picker fix?');
    await aWhile(page);
    expect(await fresh(page)).toEqual([41, 40, 39, 43]);
  }
});

test('nor does it when the next question has only a note field, where the second one lands', async ({
  page,
}) => {
  await open(page, 'inbox');
  for (const number of [41, 40, 39]) await withdraw(page, number);
  await expect(rows(page)).toHaveCount(2);
  await page.keyboard.press('b');
  await page.waitForTimeout(500);
  await page.keyboard.press('b');
  await aWhile(page);
  expect(await fresh(page)).toEqual([43]);
});

test('an update while the user is typing stays new, until they write on after a pause', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('n');
  await page.keyboard.type('could you ');
  await update(page, 42, 'Shorter.');
  await page.keyboard.type('make him a bit taller', { delay: 80 });
  await aWhile(page);
  expect(await fresh(page)).toContain(42);
  await page.keyboard.type('!');
  await expect.poll(() => fresh(page)).not.toContain(42);
});

test("keys that do nothing here don't count", async ({ page }) => {
  await open(page, 'inbox');
  await aWhile(page);
  for (const key of ['CapsLock', 'F6', 'Backspace', 'Escape', 'q'])
    await page.keyboard.press(key);
  await page.waitForTimeout(200);
  expect(await fresh(page)).toContain(42);
});

test('what is done with a question counts without any raw key or pointer: the recommendation, pasting, dictation, a screen reader', async ({
  page,
}) => {
  await open(page, 'kinds');
  for (const [number, act] of [
    [75, () => page.keyboard.press('Meta+Enter')],
    [
      72,
      () =>
        page
          .locator('main [role=checkbox]')
          .first()
          .evaluate((box: HTMLElement) => box.click()),
    ],
    [43, () => page.keyboard.insertText('Yes')],
  ] as const) {
    await open(page, 'kinds');
    // Pigeon opens it by itself, once the others are gone.
    for (const other of await rows(page)
      .locator('[data-row]')
      .evaluateAll(all =>
        all.map(row => Number((row as HTMLElement).dataset.row)),
      )) {
      if (other !== number) await withdraw(page, other);
    }
    await expect(rows(page)).toHaveCount(1);
    await aWhile(page);
    expect(await fresh(page), String(number)).toEqual([number]);
    await act();
    await expect.poll(() => fresh(page), String(number)).toEqual([]);
  }
  await open(page, 'pull-request');
  await aWhile(page);
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => fresh(page)).not.toContain(41);
});

test('nor does the rest of a sentence, when a session takes its question back', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('n');
  await page.keyboard.type('could you ');
  await withdraw(page, 40);
  await page.keyboard.type('maybe fix the corner', { delay: 60 });
  await page.keyboard.press('Backspace');
  await page.keyboard.type('er', { delay: 60 });
  await aWhile(page);
  await expect(title(page)).toHaveText('Keep the fog on the water?');
  expect(await fresh(page)).toContain(39);
});

test('the settings and the list say nothing about the open question', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Answered' }).click();
  expect(await fresh(page)).toEqual([]);
  await page.getByRole('tab', { name: 'Inbox' }).click();
  await aWhile(page);
  expect(await fresh(page)).toEqual([42, 41, 40, 39, 43]);
});

test('the second only counts while Pigeon is in front', async ({ page }) => {
  await open(page, 'inbox');
  await page.evaluate(() => {
    document.hasFocus = () => false;
    window.dispatchEvent(new Event('blur'));
  });
  await row(page, 'Merge the date picker fix?').click();
  await aWhile(page);
  expect(await fresh(page)).toContain(41);
  await page.evaluate(() => {
    document.hasFocus = () => true;
    window.dispatchEvent(new Event('focus'));
  });
  await expect.poll(() => fresh(page)).not.toContain(41);
});

test('a click on the notification opens it like a click in the list', async ({
  page,
}) => {
  await open(page, 'inbox');
  await clickNotification(page, 39);
  await expect.poll(() => fresh(page)).toEqual([42, 41, 40, 43]);
});

test("after a restart it is still known, an update makes it new again, blocked doesn't", async ({
  page,
}) => {
  await open(page, 'inbox', '&remember');
  await row(page, 'Merge the date picker fix?').click();
  await expect.poll(() => fresh(page)).not.toContain(41);
  await page.reload();
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  expect(await fresh(page)).toEqual([42, 40, 39, 43]);
  await expect(row(page, 'Merge the date picker fix?')).toContainText(
    'Blocked',
  );
  await update(page, 41, 'Shorter.');
  await expect.poll(() => fresh(page)).toEqual([42, 41, 40, 39, 43]);
  await expect(row(page, 'Merge the date picker fix?')).toContainText(
    'Updated',
  );
});

test("after an undo the question isn't new, and a new one is", async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await still(page);
  await page.keyboard.press('Meta+z');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await arrive(page);
  await expect.poll(() => fresh(page)).toEqual([41, 40, 39, 43, 99]);
});

test('order, numbers and the lists stay as they are', async ({ page }) => {
  const names = () =>
    rows(page)
      .locator('[data-row]')
      .evaluateAll(all => all.map(row => (row as HTMLElement).dataset.row));
  await open(page, 'inbox');
  const before = await names();
  await title(page).click();
  await expect.poll(() => fresh(page)).toHaveLength(4);
  expect(await names()).toEqual(before);
  await expect(page.getByRole('tab', { name: 'Inbox, 5' })).toBeVisible();
});

for (const [width, text] of [
  [1440, 1],
  [900, 1],
  [700, 2],
  [320, 1],
] as const) {
  test(`${width} px, text ${text * 100} %: the dot is seen and does not change the height of a row`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const heights = () =>
      rows(page).evaluateAll(all =>
        all.map(row => (row as HTMLElement).offsetHeight),
      );
    const larger = () =>
      page.addStyleTag({ content: `html { font-size: ${text * 100}% }` });
    await open(page, 'many');
    await larger();
    const numbers = await fresh(page);
    expect(numbers.length).toBe(await rows(page).count());
    if (width < 1100) {
      // The first thing in the line above the title, on the row and in the middle of the sender's first line.
      const wrong = await rows(page)
        .locator('[data-new]:visible')
        .evaluateAll(
          all =>
            all.filter(dot => {
              const [at, words, row] = [
                dot,
                dot.nextElementSibling!,
                dot.closest('[data-row]')!,
              ].map(element => element.getBoundingClientRect()) as [
                DOMRect,
                DOMRect,
                DOMRect,
              ];
              const line = parseFloat(
                getComputedStyle(dot.nextElementSibling!).lineHeight,
              );
              return (
                at.left < row.left ||
                at.right > words.left ||
                Math.abs(at.top + at.height / 2 - words.top - line / 2) > 1.5
              );
            }).length,
        );
      expect(wrong).toBe(0);
    }
    const before = await heights();
    await open(page, 'many', `&looked=${numbers}`);
    await larger();
    expect(await fresh(page)).toEqual([]);
    expect(await heights()).toEqual(before);
  });
}
