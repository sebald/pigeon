import { expect, test, type Locator, type Page } from '@playwright/test';

import type { Demo } from '../../src/demo';
import { field, open, row, still } from './helpers';

type Hooks = Window & { pigeon: Demo };

/** What a role from design/colors.css looks like right now. */
const colour = (page: Page, name: string) =>
  page.evaluate(role => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = `var(--${role})`;
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  }, name);
const filled = async (what: Locator, role: string) =>
  expect(what).toHaveCSS('background-color', await colour(what.page(), role));
const main = (page: Page) => page.getByRole('main');
const several = async (page: Page, more = '') => {
  await open(page, 'kinds', more);
  await row(page, 'Which of these should I fix now?').click();
  await still(page);
};

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a tick is violet with a sign one can see, wherever one ticks, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const violet = async (name: string | RegExp) => {
      const box = page.getByRole('checkbox', { name });
      await expect(box).toBeChecked();
      const sign = box.locator('.tick-box');
      await filled(sign, 'recommend');
      await expect(sign).toHaveCSS('color', await colour(page, 'on-recommend'));
    };
    await several(page);
    await page.keyboard.press('c');
    await violet(/Focus gets lost/);
    // Nobody recommended this one.
    await violet(/Toast covers a button/);

    await open(page, 'empty', '&claude');
    await main(page).getByRole('checkbox', { name: 'Claude' }).click();
    await violet('Claude');

    await open(page, 'pull-request');
    await page.keyboard.press('Meta+Enter');
    await page.getByRole('checkbox', { name: /Merge only if CI/ }).click();
    await violet(/Merge only if CI/);
  });
}

test('on the first page a connected assistant has a teal tick, one that failed a violet one', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await page.evaluate(() =>
    (window as unknown as Hooks).pigeon.changeMac({ codexLink: 'other' }),
  );
  for (const name of ['Claude', 'Codex'])
    await main(page).getByRole('checkbox', { name }).click();
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await expect(main(page)).toContainText('Connected');
  const box = (name: string) =>
    main(page).getByRole('checkbox', { name }).locator('.tick-box');
  await filled(box('Claude'), 'answered');
  await filled(box('Codex'), 'recommend');
});

test('what was chosen in a finished question stays teal, and it no longer says what was recommended', async ({
  page,
}) => {
  await open(page, 'answered');
  await row(page, 'Which of these should I fix now?').click();
  const taken = main(page)
    .getByRole('listitem')
    .filter({ hasText: 'your answer' });
  await expect(taken).toHaveCount(2);
  await expect(taken.first().locator('svg')).toHaveCSS(
    'color',
    await colour(page, 'answered'),
  );
  await expect(main(page)).not.toContainText('Recommended');
});

test('the button that sends several answers never changes its colour, whatever is ticked', async ({
  page,
}) => {
  await several(page);
  const send = page.locator('main [data-send]');
  await expect(send).toContainText('Send 2 of 4');
  await filled(send, 'recommend');
  await page.keyboard.press('a');
  await page.keyboard.press('c');
  await expect(send).toContainText('Send 2 of 4');
  await filled(send, 'recommend');
  await page.keyboard.press('b');
  await page.keyboard.press('c');
  await expect(send).toContainText('None of them');
  await filled(send, 'recommend');

  // Parts, one of them answered against the recommendation.
  await row(page, 'Three things about the tutorial video').click();
  await still(page);
  for (const key of ['b', 'a', 'a']) {
    await page.keyboard.press(key);
    await still(page);
  }
  await expect(page.getByText("That's all 3")).toBeInViewport();
  await filled(send, 'recommend');
});

test('the one button that goes ahead is violet, the way out beside it is grey', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await main(page).getByRole('checkbox', { name: 'Claude' }).click();
  const connect = main(page).getByRole('button', { name: 'Connect Claude' });
  await filled(connect, 'recommend');
  await connect.click();
  // Under the pointer it is a bit darker.
  await page.mouse.move(0, 0);
  await filled(main(page).getByRole('button', { name: 'Done' }), 'recommend');

  await open(page, 'inbox', '&update');
  await page.keyboard.press('b');
  await still(page);
  await page.getByRole('button', { name: 'Restart to update' }).click();
  const dialog = page.getByRole('alertdialog');
  await page.mouse.move(0, 0);
  await filled(dialog.getByRole('button', { name: 'Restart' }), 'recommend');
  await filled(
    dialog.getByRole('button', { name: 'Not now' }),
    'surface-press',
  );

  await open(page, 'inbox');
  await row(page, 'Is the new menu clear on a phone?').click();
  await expect(field(page)).toBeFocused();
  const send = main(page).getByRole('button', { name: 'Send' });
  await filled(send, 'recommend');
  await field(page).fill('Yes');
  await filled(send, 'recommend');
});

test('the confirmation is violet, also if nobody recommended the answer', async ({
  page,
}) => {
  for (const more of ['', '&undecided']) {
    await open(page, 'pull-request', more);
    await main(page).getByRole('button', { name: 'Yes, merge it' }).click();
    const dialog = page.getByRole('alertdialog');
    await page.mouse.move(0, 0);
    await filled(dialog.locator('[data-confirm]'), 'recommend');
    await filled(
      dialog.getByRole('button', { name: 'Cancel' }),
      'surface-press',
    );
  }
});

test('if nothing is recommended, all answers to choose from are grey', async ({
  page,
}) => {
  await open(page, 'pull-request', '&undecided');
  const answers = page.locator('main [data-answers] button');
  await expect(answers).toHaveCount(4);
  for (const answer of await answers.all())
    await filled(answer, 'surface-press');
});

test('several answers: the recommended rows say so, also once other ones are ticked, and screen readers hear it', async ({
  page,
}) => {
  await several(page);
  const named = (name: string) => page.getByRole('checkbox', { name });
  for (const keys of [[], ['a', 'c']]) {
    for (const key of keys) await page.keyboard.press(key);
    await expect(named('Recommended')).toHaveCount(2);
    await expect(named('Contrast of the hints Recommended')).toBeVisible();
    await expect(named('Focus gets lost Recommended')).toBeVisible();
  }
  await expect(named('Contrast of the hints')).not.toBeChecked();
  await expect(named('Toast covers a button')).toBeChecked();

  await several(page, '&undecided');
  await expect(named('Recommended')).toHaveCount(0);
});

test('several answers in full size: the list says it too', async ({ page }) => {
  await open(page, 'loose');
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'All answers' }).click();
  const rows = page.locator('[data-all-answers]').getByRole('checkbox');
  const ticked = await rows.and(page.locator('[aria-checked=true]')).count();
  expect(ticked).toBeGreaterThan(0);
  await expect(rows.filter({ hasText: 'Recommended' })).toHaveCount(ticked);
});

for (const [name, width, text] of [
  ['wide', 1100, 1],
  ['480 px', 480, 1],
  ['200 % text', 1100, 2],
  ['480 px and 200 % text', 480, 2],
] as const) {
  test(`the label stands right after the name, or below it if there is no room, ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, 'kinds');
    await page.addStyleTag({ content: `html { font-size: ${text * 100}% }` });
    await page.keyboard.press('Meta+ArrowDown');
    await still(page);
    const long =
      'A much longer name that goes on and on, so that it needs more than one line in a small window';
    for (const words of [null, long]) {
      const row = page.getByRole('checkbox').first();
      const label = row.locator('[data-words]');
      if (words)
        await label.evaluate((b, to) => void (b.textContent = to), words);
      const [all, before, pill] = await Promise.all(
        [row, label, row.locator('[data-slot=badge]')].map(
          async part => (await part.boundingBox())!,
        ),
      );
      const size = 16 * text;
      const beside = Math.abs(pill!.y - before!.y) < size / 2;
      if (beside)
        expect(pill!.x - before!.x - before!.width).toBeCloseTo(0.75 * size, 0);
      else {
        // Beside the list with text twice as large it needs the room below the box too.
        const box = (await row.locator('.tick-box').boundingBox())!;
        expect(pill!.x).toBeCloseTo(
          name === '200 % text' ? box.x : before!.x,
          0,
        );
        expect(pill!.y).toBeGreaterThanOrEqual(before!.y + before!.height - 1);
      }
      if (width === 1100 && text === 1 && !words) expect(beside).toBe(true);
      expect(pill!.x + pill!.width).toBeLessThanOrEqual(all!.x + all!.width);
      // In one line itself.
      expect(pill!.height).toBeLessThan(2 * size);
    }
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the dot of a new question is violet, with a gap in the colour of its row, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, 'inbox');
    const dots = page.locator('#list [data-new]').filter({ visible: true });
    await expect(dots).toHaveCount(5);
    for (const [i, dot] of (await dots.all()).entries()) {
      await filled(dot, 'recommend');
      // The first one is open.
      await expect(dot).toHaveCSS(
        'border-color',
        await colour(page, i === 0 ? 'surface-press' : 'surface-side'),
      );
    }
    // Without room for the pictures it stands before the sender.
    await page.setViewportSize({ width: 620, height: 800 });
    await expect(dots).toHaveCount(5);
    for (const dot of await dots.all()) await filled(dot, 'recommend');
  });
}
