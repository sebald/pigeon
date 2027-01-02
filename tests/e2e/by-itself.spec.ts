import { expect, test } from '@playwright/test';

import {
  arrive,
  deliver,
  field,
  open,
  rows,
  sent,
  still,
  title,
  toasts,
  update,
  withdraw,
} from './helpers';

test("a key right after a question was withdrawn doesn't answer the next one", async ({
  page,
}) => {
  await open(page, 'wide');
  await withdraw(page, 40);
  await expect(title(page)).toHaveText('Keep the fog on the water?');
  await page.keyboard.press('x');
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(750);
  await page.keyboard.press('x');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ number: 39, option: 'no' }]);
});

test('the rest of a sentence never answers the next question', async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('n');
  await page.keyboard.type('could you ');
  await withdraw(page, 40);
  await page.keyboard.type('Maybe fix the extra dark corner', { delay: 60 });
  await page.keyboard.press('Meta+Enter');
  await page.waitForTimeout(200);
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toHaveText('Keep the fog on the water?');
});

test("a key right after an update doesn't answer a part", async ({ page }) => {
  await open(page, 'kinds');
  await page.keyboard.press('Meta+5');
  await update(page, 75, 'Shorter.');
  await expect(
    page.getByRole('heading', { name: 'Changed just now', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('b');
  await expect(page.getByText('0 of 3 answered')).toBeVisible();
});

test('what changed is as wide as the facts below it, also in a wide window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await open(page, 'pull-request');
  await update(page, 41, 'The checks ran again. '.repeat(12));
  const [callout, facts] = await Promise.all(
    [
      page.getByLabel('Question updated'),
      page.locator('main [data-page] dl').first(),
    ].map(async one => (await one.boundingBox())!),
  );
  expect([callout!.x, callout!.width]).toEqual([facts!.x, facts!.width]);
});

test("a question that lands in the empty inbox gets the focus, but doesn't take it from a dialog", async ({
  page,
}) => {
  await open(page, 'empty');
  await arrive(page);
  await expect(title(page)).toHaveText('Did this one just arrive?');
  await expect(field(page)).toBeFocused();
  await open(page, 'empty');
  await page.keyboard.press('Meta+,');
  await arrive(page);
  await expect(page.getByRole('dialog').locator(':focus')).toHaveCount(1);
});

test("while Cmd is held a blocked question doesn't move the numbers", async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.down('Meta');
  await arrive(page, true);
  await expect(rows(page).nth(2)).toContainText('Did this one just arrive?');
  await page.keyboard.press('3');
  await expect(title(page)).toHaveText('Which title screen?');
});

test('with oldest first a blocked question stands where its time puts it, and an answer that is taken back too', async ({
  page,
}) => {
  const numbers = () =>
    rows(page)
      .locator('[data-row]')
      .evaluateAll(all => all.map(row => (row as HTMLElement).dataset.row));
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await page.getByRole('radio', { name: 'Oldest first' }).click();
  await page.keyboard.press('Escape');
  await arrive(page, true);
  await expect(rows(page).last()).toContainText('Did this one just arrive?');
  await expect(rows(page).last()).toContainText('Blocked');
  const before = await numbers();
  await page.keyboard.press('Meta+3');
  await page.keyboard.press('a');
  await expect(rows(page)).toHaveCount(5);
  await page.keyboard.press('Meta+z');
  await expect.poll(numbers).toEqual(before);
});

test('with the list closed its button says how many are waiting', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+b');
  await expect(
    page.getByRole('button', { name: 'Question list, 5 waiting' }),
  ).toHaveText(/5/);
  await arrive(page);
  await expect(
    page.getByRole('button', { name: 'Question list, 6 waiting' }),
  ).toHaveText(/6/);
});

for (const [width, height] of [
  [700, 560],
  [480, 480],
  [1440, 480],
] as const) {
  test(`${width} x ${height}: the pigeon stays below the words`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const [more, text] of [
      ['', 'Type /pigeon in a Claude chat to get questions in Pigeon.'],
      ['&all', 'New questions land here.'],
    ] as const) {
      await open(page, 'empty', more);
      await still(page);
      const words = (await page.getByText(text).boundingBox())!;
      const pigeon = (await page.locator('.neck').boundingBox())!;
      expect(pigeon.y).toBeGreaterThan(words.y + words.height);
    }
  });
}

test('a key that is still held down after an answer never lands in the next field', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+4');
  await page.keyboard.down('x');
  await expect(field(page)).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.down('x');
  await page.keyboard.up('x');
  await expect(field(page)).toHaveValue('');
  await page.keyboard.type('Yes');
  await expect(field(page)).toHaveValue('Yes');
});

test('a toast says by its circle whether it is good, just news or a problem', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const tone = () =>
    toasts(page).locator('[data-tone]').getAttribute('data-tone');
  await open(page, 'not-picked-up');
  await page.getByRole('button', { name: 'Copy answer' }).click();
  await expect.poll(tone).toBe('good');

  await open(page, 'inbox');
  await withdraw(page, 42);
  await expect.poll(tone).toBe('info');

  await open(page, 'inbox');
  await page.keyboard.press('a');
  await deliver(page, 42);
  await page.keyboard.press('Meta+z');
  await expect.poll(tone).toBe('problem');
});
