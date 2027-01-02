import { expect, test, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';

import type { Demo } from '../../src/demo';
import { arrive, still, capsOf, open, title, sent, toasts } from './helpers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
type Hooks = Window & { pigeon: Demo };
const rowOf = (page: Page, name: string) =>
  dialog(page).getByText(name, { exact: true }).locator('xpath=../..');
const saved = (page: Page) =>
  page.evaluate(() => (window as unknown as Hooks).pigeon.settings());
const changeMac = (page: Page, change: Parameters<Demo['changeMac']>[0]) =>
  page.evaluate(c => (window as unknown as Hooks).pigeon.changeMac(c), change);
const answer = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('only with the keyboard: every setting applies at once, Esc goes back to where one was', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('ArrowRight');
  const before = await page.evaluate(() => document.activeElement?.outerHTML);
  await page.keyboard.press('Meta+,');
  await expect(
    dialog(page).getByRole('radio', { name: 'System' }),
  ).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(dialog(page).getByRole('radio', { name: 'Dark' })).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', {
      name: 'Pictures and icons in the list',
    }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('radio', { name: 'Blocked first' }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(
    dialog(page).getByRole('radio', { name: 'Oldest first' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'The pigeon pops up' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'Highlight the recommendation' }),
  ).not.toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('radio', { name: 'Side by side' }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(
    dialog(page).getByRole('radio', { name: 'One at a time' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(
    dialog(page).getByRole('radio', { name: 'Return', exact: true }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'Answer with single letters' }),
  ).toBeChecked();
  await page.keyboard.press('Space');
  await expect(
    dialog(page).getByRole('switch', { name: 'Answer with single letters' }),
  ).not.toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowLeft');
  await expect(
    dialog(page).getByRole('radio', { name: '5 seconds' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Show all keys' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(
    dialog(page).getByRole('radio', { name: 'Never' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'Open at login' }),
  ).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(
    dialog(page).getByRole('switch', { name: 'Open at login' }),
  ).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'Notification' }),
  ).toBeChecked();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', { name: 'Automatic updates' }),
  ).toBeChecked();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Look for updates' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Disconnect Claude' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('switch', {
      name: 'Send questions to Pigeon automatically',
    }),
  ).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Connect Codex' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Connect Antigravity' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Report a bug' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog(page).getByRole('button', { name: 'Share an idea' }),
  ).toBeFocused();
  expect(await saved(page)).toMatchObject({
    theme: 'dark',
    inboxOrder: 'oldestFirst',
    textsToChoose: 'oneAtATime',
    acceptWith: 'return',
    letterKeys: false,
    undoSeconds: 5,
    deleteAfterDays: null,
    notifications: false,
    automaticUpdates: false,
    allSessionsAsk: true,
  });

  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).toBe(
    before,
  );
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('a'); // turned off
  expect(await sent(page)).toEqual([]);
});

test('with Return chosen, Return takes the recommendation, but never merges', async ({
  page,
}) => {
  await open(page, 'inbox', '&accept=return');
  expect(await capsOf(answer(page, 'Use B'))).toEqual(['↵']);
  await page.keyboard.press('Meta+ArrowLeft');
  expect(await capsOf(answer(page, 'Use B'))).toEqual([]);
  await page.keyboard.press('Enter'); // a row: to the question
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await sent(page)).toMatchObject([{ number: 42, option: 'B' }]);

  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await still(page);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Enter'); // Cancel has the focus
  await expect(page.getByRole('alertdialog')).toBeHidden();
  expect(await sent(page)).toHaveLength(1);
});

test('the time to undo is the chosen one', async ({ page }) => {
  await page.clock.install();
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await dialog(page).getByRole('radio', { name: '20 seconds' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Meta+Enter');
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.runFor(18_000);
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.runFor(3_000);
  await expect(toasts(page)).toHaveCount(0);
});

test("the Mac's menu opens it from anywhere, a click beside it closes it", async ({
  page,
}) => {
  await open(page, 'wide');
  await page.keyboard.press('Space');
  await page.evaluate(() =>
    (
      window as unknown as { pigeon: { openSettings(): void } }
    ).pigeon.openSettings(),
  );
  await expect(dialog(page)).toBeVisible();
  await page.mouse.click(10, 400);
  await expect(dialog(page)).toBeHidden();
  await expect(title(page)).toBeFocused();
});

test('without the pigeon popping up it is simply there, and simply gone', async ({
  page,
}) => {
  await open(page, 'empty');
  await still(page);
  await page.keyboard.press('Meta+,');
  await dialog(page)
    .getByRole('switch', { name: 'The pigeon pops up' })
    .click();
  await page.keyboard.press('Escape');
  await arrive(page);
  await expect(page.locator('.ducks')).toHaveCount(0);
  await still(page);
  await page.waitForTimeout(750);
  await page.keyboard.type('Clear');
  await page.keyboard.press('Meta+Enter');
  await expect(title(page)).toHaveText('Nobody is waiting');
  expect(
    await page.locator('.neck').evaluate(neck => neck.style.transform),
  ).toBe('');
});

test('the settings are 600 px wide, and as wide as a narrow window allows', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  const width = async () => (await dialog(page).boundingBox())!.width;
  expect(await width()).toBe(600);
  await page.setViewportSize({ width: 500, height: 700 });
  // 16 px stay free on each side.
  await expect.poll(width).toBe(468);
});

test('the recommended row looks like the others until one wants it to stand out', async ({
  page,
}) => {
  await open(page, 'kinds');
  await still(page);
  const colours = () =>
    page
      .locator('main li[data-option] > button')
      .evaluateAll(all =>
        all.map(row => getComputedStyle(row).backgroundColor),
      );
  const [first, ...others] = await colours();
  expect(new Set([first, ...others]).size).toBe(1);
  await expect(
    page.locator('main').getByText('Recommended', { exact: true }),
  ).toHaveCount(1);
  await page.keyboard.press('Meta+,');
  await dialog(page)
    .getByRole('switch', { name: 'Highlight the recommendation' })
    .click();
  await page.keyboard.press('Escape');
  await page.mouse.move(0, 0); // no row is under the pointer
  await still(page);
  expect(new Set(await colours()).size).toBe(2);
  // Pressed it only gets smaller, it doesn't turn grey.
  const best = page
    .locator('main li[data-option] > button')
    .filter({ hasText: 'Recommended' });
  await best.hover();
  await still(page);
  const tint = await best.evaluate(
    row => getComputedStyle(row).backgroundColor,
  );
  await page.mouse.down();
  await still(page);
  await expect(best).toHaveCSS('background-color', tint);
  await page.mouse.move(0, 0); // dragged away, so nothing is answered
  await page.mouse.up();
  await expect(
    page.locator('main').getByText('Recommended', { exact: true }),
  ).toHaveCount(1);
});

test('without pictures and icons the words get their room, and what is new still has its dot', async ({
  page,
}) => {
  const list = page.getByRole('tabpanel');
  const look = () =>
    list.locator('[data-row]').evaluateAll(all =>
      all.map(row => {
        const seen = (what: string) =>
          [...row.querySelectorAll<HTMLElement>(what)].filter(
            one => one.offsetWidth > 0,
          ).length;
        const words = row.lastElementChild!.getBoundingClientRect();
        return {
          pictures: seen('[data-picture]'),
          isNew: row.textContent!.includes('New: '),
          dots: seen('[data-new]'),
          left: words.left - row.getBoundingClientRect().left,
        };
      }),
    );
  for (const scene of ['inbox', 'kinds'] as const) {
    await open(page, scene);
    const before = await look();
    expect(
      before.every(({ pictures, left }) => pictures === 1 && left > 50),
      scene,
    ).toBe(true);
    await page.keyboard.press('Meta+,');
    await dialog(page)
      .getByText('Pictures and icons in the list', { exact: true })
      .click();
    expect(await saved(page)).toMatchObject({ listPictures: false });
    await page.keyboard.press('Escape');
    await expect(list.locator('[data-picture]')).toHaveCount(0);
    const after = await look();
    expect(
      after.map(({ isNew }) => isNew),
      scene,
    ).toEqual(before.map(({ isNew }) => isNew));
    for (const { isNew, dots, left } of after) {
      expect(dots, scene).toBe(isNew ? 1 : 0);
      expect(left, scene).toBeLessThan(15);
    }
    await page.keyboard.press('Meta+,');
    await dialog(page)
      .getByRole('switch', { name: 'Pictures and icons in the list' })
      .click();
    await page.keyboard.press('Escape');
    await expect(list.locator('[data-picture]')).toHaveCount(before.length);
  }
});

test('the order of the inbox changes at once, and nothing else does', async ({
  page,
}) => {
  // Not by its role: the open settings hide the list from that.
  const numbers = () =>
    page
      .locator('#list li:not([data-leaving]) [data-row]')
      .evaluateAll(all =>
        all.map(row => Number((row as HTMLElement).dataset.row)),
      );
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await dialog(page).getByRole('radio', { name: 'Oldest first' }).click();
  await page.keyboard.press('Escape');
  await arrive(page, true);
  await expect.poll(numbers).toEqual([42, 41, 40, 39, 43, 99]);
  await page.keyboard.press('Meta+3');
  await page.keyboard.press('n');
  await page.keyboard.type('half a sen');
  await page.keyboard.press('Meta+,');
  await dialog(page).getByRole('radio', { name: 'Blocked first' }).click();
  await expect.poll(numbers).toEqual([42, 41, 99, 40, 39, 43]);
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveText('Which title screen?');
  await expect(page.getByRole('textbox')).toHaveValue('half a sen');
  expect(await sent(page)).toEqual([]);

  // The arrows, the next question and an undo go by what one sees.
  await page.keyboard.press('Meta+3');
  await expect(title(page)).toHaveText('Did this one just arrive?');
  await still(page);
  await page.keyboard.type('Yes');
  await page.keyboard.press('Meta+Enter');
  await expect(title(page)).toHaveText('Which title screen?');
  await page.keyboard.press('Meta+z');
  await expect.poll(numbers).toEqual([42, 41, 99, 40, 39, 43]);
  await expect(title(page)).toHaveText('Did this one just arrive?');

  await page.keyboard.press('Meta+,');
  await dialog(page).getByRole('radio', { name: 'Oldest first' }).click();
  await expect.poll(numbers).toEqual([42, 41, 40, 39, 43, 99]);
  await expect(title(page)).toHaveText('Did this one just arrive?');
});

test('a click anywhere on a row with a switch turns it exactly once', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  for (const [name, about] of [
    ['The pigeon pops up', 'When the inbox is empty'],
    ['Open at login', 'In the background'],
    ['Automatic updates', 'Looks once a day'],
  ] as const) {
    const control = dialog(page).getByRole('switch', { name });
    let on = await control.isChecked();
    const turned = async () => {
      on = !on;
      await expect(control).toBeChecked({ checked: on });
      await page.waitForTimeout(50);
      await expect(control).toBeChecked({ checked: on });
      await expect(control).toBeFocused();
    };
    await dialog(page).getByText(name, { exact: true }).click();
    await turned();
    await dialog(page).getByText(about).click();
    await turned();
    const box = (await control.boundingBox())!;
    await page.mouse.click(box.x - 14, box.y + box.height / 2); // the empty space beside it
    await turned();
    await control.click();
    await turned();
  }
});

test('a click on a row with several choices takes the next one, a click on a choice takes that one', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  const row = dialog(page).getByText('Time to undo', { exact: true });
  for (const next of ['20 seconds', '30 seconds', '5 seconds', '10 seconds']) {
    await row.click();
    const choice = dialog(page).getByRole('radio', { name: next, exact: true });
    await expect(choice).toBeChecked();
    await expect(choice).toBeFocused();
  }
  expect(await saved(page)).toMatchObject({ undoSeconds: 10 });
  await dialog(page)
    .getByRole('radio', { name: '5 seconds', exact: true })
    .click();
  await page.waitForTimeout(50);
  expect(await saved(page)).toMatchObject({ undoSeconds: 5 });
});

test('a click on a row with a button presses it once, and without a control nothing answers', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  await dialog(page).getByText('Found a bug?').click();
  expect(
    await page.evaluate(() => (window as unknown as Hooks).pigeon.feedback),
  ).toEqual(['bug']);
  await expect(
    dialog(page).getByRole('button', { name: 'Report a bug' }),
  ).toBeFocused();
  await expect(rowOf(page, 'Connection to Claude')).toHaveCSS('cursor', 'auto');
  await dialog(page).getByText('Keyboard shortcuts').click();
  await expect(page.getByRole('dialog', { name: 'Keys' })).toBeVisible();
});

test('a switch is named by its title, and the line below it is its description', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  const control = dialog(page).getByRole('switch', {
    name: 'Automatic updates',
    exact: true,
  });
  await expect(control).toHaveAccessibleDescription(
    'Looks once a day and when you open the settings. You decide when to restart',
  );
});

test("open at login shows what the Mac says, and why it didn't work", async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  const control = dialog(page).getByRole('switch', { name: 'Open at login' });
  await expect(control).not.toBeChecked();
  await changeMac(page, { openAtLogin: true });
  await expect(control).toBeChecked();
  await changeMac(page, {
    openAtLogin: false,
    refuses: "Your Mac didn't allow that: no",
  });
  await control.click();
  await expect(
    dialog(page).getByText("Your Mac didn't allow that: no"),
  ).toBeVisible();
  await expect(control).not.toBeChecked();
});

test("what the Mac has turned off is said, and its button doesn't turn the switch", async ({
  page,
}) => {
  await open(page, 'inbox', '&blocked');
  await page.keyboard.press('Meta+,');
  await expect(
    dialog(page).getByText("Turned off in your Mac's own settings"),
  ).toBeVisible();
  await expect(
    dialog(page).getByText("Your Mac doesn't allow Pigeon to send any"),
  ).toBeVisible();
  const notification = dialog(page).getByRole('switch', {
    name: 'Notification',
  });
  await dialog(page)
    .getByRole('button', { name: 'Open System Settings' })
    .last()
    .click();
  await expect(notification).toBeChecked();
  await notification.click();
  await expect(
    dialog(page).getByText("Your Mac doesn't allow Pigeon to send any"),
  ).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every row answers the pointer the same way and what lies on it stays visible, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, 'inbox');
    await page.keyboard.press('Meta+,');
    await still(page);
    /** How light it looks, 0 to 255. */
    const light = async (x: number, y: number) => {
      const { channels } = await sharp(
        await page.screenshot({ clip: { x, y, width: 2, height: 2 } }),
      )
        .removeAlpha()
        .stats();
      return channels.reduce((sum, { mean }) => sum + mean, 0) / 3;
    };
    for (const [name, control] of [
      ['Highlight the recommendation', null],
      ['Time to undo', '[role=radiogroup]'],
      ['Keyboard shortcuts', 'button'],
    ] as const) {
      const row = rowOf(page, name);
      await row.scrollIntoViewIfNeeded();
      await dialog(page).getByRole('heading', { name: 'Settings' }).hover();
      const { x, y, height } = (await row.boundingBox())!;
      const inRow = () => light(x + 6, y + height / 2);
      const [group, around] = [
        await inRow(),
        await light(x - 10, y + height / 2),
      ];
      await dialog(page).getByText(name, { exact: true }).hover();
      const hovered = await inRow();
      expect(Math.abs(hovered - group), name).toBeGreaterThan(5);
      expect(Math.abs(hovered - around), name).toBeGreaterThan(10);
      await expect(row).toHaveCSS('cursor', 'pointer');
      if (!control) continue;
      const on = (await row.locator(control).boundingBox())!;
      expect(
        Math.abs((await light(on.x + on.width / 2, on.y + 1.5)) - hovered),
        `${name}, its control`,
      ).toBeGreaterThan(5);
    }
  });
}

test.describe('Claude sessions', () => {
  const group = (page: Page) =>
    dialog(page).getByRole('region', { name: 'Claude sessions' });

  const connection = (page: Page) =>
    group(page).getByRole('group', { name: 'Connection to Claude' });

  test('when all is well it says so, and takes back only with its own button', async ({
    page,
  }) => {
    await open(page, 'inbox', '&all');
    await page.keyboard.press('Meta+,');
    await expect(group(page)).toContainText('Version 0.2.0, up to date');
    await expect(
      group(page).getByRole('switch', {
        name: 'Send questions to Pigeon automatically',
      }),
    ).toBeChecked();
    // Beside the button nothing happens.
    await group(page).getByText('Connection to Claude').click();
    await expect(group(page).getByRole('switch')).toBeChecked();
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .click();
    await expect(connection(page)).toContainText(
      'Disconnected. Sessions that wait for an answer still get it',
    );
    await expect(connection(page)).toBeFocused();
    await expect(group(page).getByRole('switch')).toHaveCount(0);
    expect(await saved(page)).toMatchObject({ allSessionsAsk: false });
  });

  test("everything is set up with one press, and a second one doesn't take it back", async ({
    page,
  }) => {
    await open(page, 'inbox', '&claude');
    await page.keyboard.press('Meta+,');
    await expect(connection(page)).toContainText(
      'Adds a link in ~/.local/bin and one in ~/.claude/skills',
    );
    await expect(group(page)).toContainText('Turns on when you connect Claude');
    // Without a control the row doesn't look like one could click it.
    await expect(
      group(page)
        .getByText('Turns on when you connect Claude')
        .locator('xpath=../..'),
    ).toHaveCSS('cursor', 'auto');
    // Beside the words, like every other button here.
    const [words, button] = await Promise.all([
      connection(page).getByText('Connection to Claude').boundingBox(),
      connection(page).getByRole('button').boundingBox(),
    ]);
    expect(button!.x).toBeGreaterThan(words!.x + words!.width);
    await group(page).getByRole('button', { name: 'Connect' }).focus();
    await page.keyboard.press('Enter');
    await expect(
      group(page).getByRole('switch', {
        name: 'Send questions to Pigeon automatically',
      }),
    ).toBeChecked();
    await expect(connection(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(
      group(page).getByRole('button', { name: 'Disconnect Claude' }),
    ).toBeVisible();
    expect(await saved(page)).toMatchObject({ allSessionsAsk: true });
  });

  for (const [who, words] of [
    ['Claude', 'Turns on when you connect Claude'],
    ['Codex', 'Connect Codex first'],
    ['Antigravity', 'Turns on when you connect Antigravity'],
  ] as const)
    test(`${who}: the line that turns into a switch is a new one, so that connecting reads out only its own row`, async ({
      page,
    }) => {
      await open(page, 'inbox', '&claude');
      await page.keyboard.press('Meta+,');
      const sessions = dialog(page).getByRole('region', {
        name: `${who} sessions`,
      });
      const before = await sessions.getByText(words).elementHandle();
      await sessions.getByRole('button', { name: /^Connect/ }).click();
      await expect(sessions.getByRole('switch')).toBeVisible();
      expect(await before!.evaluate(line => line.isConnected)).toBe(false);
    });

  test("a program of the user's with that name isn't taken for the command, and it says what happens to it", async ({
    page,
  }) => {
    await open(page, 'inbox', '&link=linked');
    await page.keyboard.press('Meta+,');
    await changeMac(page, {
      command: 'other',
      refuses: 'the folder is locked',
    });
    await expect(connection(page)).toContainText(
      'The command in ~/.local/bin is missing. Your own pigeon there is kept as pigeon-before',
    );
    await group(page)
      .getByRole('button', { name: 'Add what is missing' })
      .click();
    await expect(connection(page)).toContainText(
      "That didn't work: the folder is locked",
    );
    await expect(
      group(page).getByRole('button', { name: 'Try again' }),
    ).toBeFocused();
    await expect(group(page).getByRole('switch')).toHaveCount(0);
  });

  test('a double click counts once, both ways', async ({ page }) => {
    await open(page, 'inbox', '&claude');
    await page.keyboard.press('Meta+,');
    await group(page).getByRole('button', { name: 'Connect' }).dblclick();
    await expect(
      group(page).getByRole('switch', {
        name: 'Send questions to Pigeon automatically',
      }),
    ).toBeChecked();
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .dblclick();
    await expect(connection(page)).toContainText('Disconnected.');
    await expect(group(page).getByRole('switch')).toHaveCount(0);
  });

  test("if it can't be taken back, Try again tries just that again", async ({
    page,
  }) => {
    await open(page, 'empty', '&all&link=linked');
    await page.keyboard.press('Meta+,');
    await changeMac(page, { refuses: "it isn't Pigeon's" });
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .click();
    await expect(connection(page)).toContainText(
      "That didn't work: it isn't Pigeon's",
    );
    await changeMac(page, {});
    await group(page).getByRole('button', { name: 'Try again' }).click();
    await expect(connection(page)).toContainText('Disconnected.');
    expect(await saved(page)).toMatchObject({ allSessionsAsk: false });
  });

  test("what is there of Pigeon's can be taken back, also if it is only half or leads nowhere", async ({
    page,
  }) => {
    await open(page, 'inbox', '&claude&all');
    await page.keyboard.press('Meta+,');
    for (const change of [
      { command: 'linked', skillLink: 'other' },
      {
        command: 'missing',
        skillLink: 'moved',
        ours: { command: true, skill: true, codex: false, antigravity: false },
      },
    ] as const) {
      await changeMac(page, change);
      await expect(
        group(page).getByRole('button', {
          name: change.command === 'linked' ? 'Add what is missing' : 'Connect',
          exact: true,
        }),
      ).toBeVisible();
      await group(page)
        .getByRole('button', { name: 'Disconnect Claude' })
        .click();
      await expect(connection(page)).toContainText(
        change.skillLink === 'other' ? 'is still there' : 'Disconnected.',
      );
      await expect(
        group(page).getByRole('button', { name: 'Disconnect Claude' }),
      ).toHaveCount(0);
    }
  });

  test("never says disconnected while something of Pigeon's is left", async ({
    page,
  }) => {
    await open(page, 'inbox', '&all&link=linked');
    await page.keyboard.press('Meta+,');
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .click();
    await expect(connection(page)).toContainText('Disconnected.');
    await changeMac(page, { command: 'linked' });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Meta+,');
    await expect(connection(page)).toContainText(
      'The skill in ~/.claude/skills is missing',
    );
    await expect(
      group(page).getByRole('button', { name: 'Disconnect Claude' }),
    ).toBeVisible();
  });

  test("a skill link that Pigeon doesn't know as its own is named, not passed over", async ({
    page,
  }) => {
    await open(page, 'inbox', '&all&link=linked');
    await page.keyboard.press('Meta+,');
    await changeMac(page, {
      ours: { command: true, skill: false, codex: false, antigravity: false },
    });
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .click();
    await expect(connection(page)).toContainText(
      "~/.claude/skills/pigeon is still there. Pigeon can't tell that it made it. If you don't need it, delete it by hand",
    );
    await expect(connection(page)).not.toContainText('Disconnected');
  });

  test("says in its row if it couldn't be saved, and changes nothing", async ({
    page,
  }) => {
    await open(page, 'inbox', '&all&link=linked');
    await page.keyboard.press('Meta+,');
    await changeMac(page, { saves: false });
    await group(page)
      .getByRole('button', { name: 'Disconnect Claude' })
      .click();
    await expect(connection(page)).toContainText(
      "That didn't work: the disk is full",
    );
    await expect(group(page).getByRole('switch')).toBeChecked();
  });

  test('old skills: hands over the line for the terminal, and notices when they are new', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, 'inbox');
    await page.keyboard.press('Meta+,');
    await changeMac(page, {
      skills: {
        state: 'old',
        version: '0.2.0',
        next: '0.3.0',
        id: 'pigeon@pigeon',
      },
    });
    await expect(group(page)).toContainText('Version 0.2.0. 0.3.0 is out');
    await group(page)
      .getByRole('button', { name: 'Copy update command' })
      .click();
    await expect(group(page)).toContainText('Copied. Run it in a terminal');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'claude plugin update pigeon@pigeon',
    );
    await changeMac(page, { skills: { state: 'latest', version: '0.3.0' } });
    await expect(group(page)).toContainText('Version 0.3.0, up to date');
  });
  test('unconnected Codex and Antigravity rows do not show Disconnect when only the shared command is ours, Show in Finder is there for what is in the way, but not from the disk image', async ({
    page,
  }) => {
    await open(page, 'inbox', '&claude');
    await page.keyboard.press('Meta+,');
    await changeMac(page, {
      command: 'linked',
      skillLink: 'other',
      codexLink: 'missing',
      antigravityLink: 'missing',
      ours: { command: true, skill: false, codex: false, antigravity: false },
    });
    const codex = dialog(page).getByRole('region', { name: 'Codex sessions' });
    const agy = dialog(page).getByRole('region', {
      name: 'Antigravity sessions',
    });
    await expect(
      codex.getByRole('button', { name: 'Disconnect Codex' }),
    ).toHaveCount(0);
    await expect(
      agy.getByRole('button', { name: 'Disconnect Antigravity' }),
    ).toHaveCount(0);

    // What is in the way can be looked at, and what is left over can be taken back.
    await changeMac(page, { codexLink: 'other', antigravityLink: 'other' });
    for (const region of [codex, agy])
      await expect(
        region.getByRole('button', { name: 'Show in Finder' }),
      ).toBeVisible();
    await changeMac(page, {
      skillLink: 'missing',
      codexLink: 'missing',
      antigravityLink: 'linked',
    });
    await expect(
      agy.getByRole('button', { name: 'Disconnect Antigravity' }),
    ).toBeVisible();

    await changeMac(page, {
      command: 'homeless',
      codexLink: 'other',
      antigravityLink: 'other',
    });
    await expect(
      codex.getByRole('button', { name: 'Show in Finder' }),
    ).toHaveCount(0);
    await expect(
      agy.getByRole('button', { name: 'Show in Finder' }),
    ).toHaveCount(0);
  });

  test('the button for the rule of Antigravity stays where it is, whether copying worked or not', async ({
    page,
  }) => {
    await open(page, 'inbox', '&claude');
    await page.keyboard.press('Meta+,');
    const agy = dialog(page).getByRole('region', {
      name: 'Antigravity sessions',
    });
    await agy.getByRole('button', { name: 'Connect Antigravity' }).click();
    const copy = agy.getByRole('button', { name: 'Copy rule' });
    /** Where the button is, seen from the name of its row. The dialog itself may scroll. */
    const place = async () => {
      const [name, button] = await Promise.all([
        agy.getByText('Fewer permission prompts').boundingBox(),
        copy.boundingBox(),
      ]);
      return {
        right: Math.round(button!.x - name!.x),
        down: Math.round(button!.y - name!.y),
      };
    };
    const before = await place();
    expect(before.right).toBeGreaterThan(200);

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.resolve() },
        configurable: true,
      });
    });
    await copy.click();
    await expect(agy).toContainText('Copied. For agy');
    expect(await place()).toEqual(before);

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('denied')) },
        configurable: true,
      });
    });
    await copy.click();
    await expect(agy).toContainText(
      'Couldn\'t copy it. The rule is "write_file(/Users/pip/.pigeon)"',
    );
    expect(await place()).toEqual(before);
  });
});

/** Where a control is, seen from the name of its row. The dialog itself may scroll. */
async function placeIn(row: Locator, control: Locator) {
  const [name, box] = await Promise.all([
    row.boundingBox(),
    control.boundingBox(),
  ]);
  return {
    right: Math.round(box!.x + box!.width - name!.x),
    down: Math.round(box!.y - name!.y),
  };
}

for (const width of [480, 900]) {
  test(`what one clicks stays where it is when its row says something else, ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'inbox', '&claude');
    await page.keyboard.press('Meta+,');
    // It comes up a little smaller than it is, that would be measured too.
    await still(page);
    const claude = dialog(page).getByRole('region', {
      name: 'Claude sessions',
    });
    async function stays(
      name: string,
      control: Locator,
      says: string,
      after = control,
    ) {
      const row = dialog(page).getByText(name, { exact: true }).first();
      const before = await placeIn(row, control);
      await control.click();
      await expect(dialog(page)).toContainText(says);
      // The switch slides and the group grows, so it takes a moment to be still.
      await expect.poll(() => placeIn(row, after)).toEqual(before);
    }

    await stays(
      'Connection to Claude',
      claude.getByRole('button', { name: 'Connect' }),
      'A link in ~/.local/bin',
      claude.getByRole('button', { name: 'Disconnect Claude' }),
    );
    await stays(
      'Send questions to Pigeon automatically',
      claude.getByRole('switch'),
      'Claude asks in chat unless you type /pigeon',
    );

    await changeMac(page, {
      skills: {
        state: 'old',
        version: '0.2.0',
        next: '0.3.0',
        id: 'pigeon@pigeon',
      },
    });
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('denied')) },
        configurable: true,
      });
    });
    await stays(
      'Skill /pigeon',
      claude.getByRole('button', { name: 'Copy update command' }),
      "Couldn't copy it. Run: claude plugin update pigeon@pigeon",
    );
  });
}

for (const [width, text] of [
  [480, 1],
  [600, 1],
  [640, 1],
  [1440, 1],
  [480, 2],
  [600, 2],
]) {
  test(`every switch stands at the right edge of its row, ${width} px, text ${text! * 100} %`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: width!, height: 900 });
    await open(page, 'inbox');
    await page.addStyleTag({
      content: `html { font-size: ${text! * 100}% }`,
    });
    await page.keyboard.press('Meta+,');
    await still(page);
    const rows = await dialog(page)
      .getByRole('switch')
      .evaluateAll(all =>
        all.map(one => {
          const row = one.closest<HTMLElement>('.does')!;
          const [box, around, words] = [one, row, row.firstElementChild!].map(
            each => each.getBoundingClientRect(),
          );
          const padding = parseFloat(getComputedStyle(row).paddingRight);
          return {
            toTheEdge: Math.round(around!.right - padding - box!.right),
            beside: box!.top < words!.bottom,
          };
        }),
      );
    expect(rows.length).toBeGreaterThan(5);
    // Only the largest text in the smallest window leaves too little room beside it.
    const beside = !(width === 480 && text === 2);
    expect(rows).toEqual(rows.map(() => ({ toTheEdge: 0, beside })));
  });
}

test('two buttons stand below the words, so that these keep the whole width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'inbox', '&claude');
  await changeMac(page, {
    antigravityLink: 'missing',
    ours: { command: true, skill: false, codex: false, antigravity: true },
  });
  await page.keyboard.press('Meta+,');
  await still(page);
  const button = (name: string) =>
    dialog(page).getByRole('button', { name, exact: true });
  const words = await dialog(page)
    .getByText('Connection to Antigravity', { exact: true })
    .locator('..')
    .boundingBox();
  for (const name of ['Connect Antigravity', 'Disconnect Antigravity'])
    expect((await button(name).boundingBox())!.y).toBeGreaterThanOrEqual(
      words!.y + words!.height,
    );
});

test('feedback opens the right form, and the settings stay open', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await dialog(page).getByRole('button', { name: 'Report a bug' }).click();
  await dialog(page).getByRole('button', { name: 'Share an idea' }).click();
  expect(
    await page.evaluate(() => (window as unknown as Hooks).pigeon.feedback),
  ).toEqual(['bug', 'idea']);
  await expect(dialog(page)).toBeVisible();
});

test('feedback is a group of its own, the last one, also for the keyboard', async ({
  page,
}) => {
  await open(page, 'inbox', '&claude'); // "Claude sessions" has buttons too
  await page.keyboard.press('Meta+,');
  const group = (name: string) =>
    dialog(page).getByRole('region', { name, exact: true });
  await expect(dialog(page).getByRole('heading', { level: 3 })).toHaveText([
    'Look',
    'Answering',
    'Cleaning up',
    'Pigeon',
    'Claude sessions',
    'Codex sessions',
    'Antigravity sessions',
    'Feedback',
  ]);
  await expect(group('Feedback').getByRole('button')).toHaveText([
    'Report a bug',
    'Share an idea',
  ]);
  await expect(group('Pigeon').getByRole('button')).toHaveText([
    'Look for updates',
  ]);
  await group('Antigravity sessions').getByRole('button').last().focus();
  for (const name of ['Report a bug', 'Share an idea']) {
    await page.keyboard.press('Tab');
    await expect(group('Feedback').getByRole('button', { name })).toBeFocused();
  }
});

test('the line between two rows goes from edge to edge', async ({ page }) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  const lines = await dialog(page)
    .getByRole('region', { name: 'Look' })
    .evaluate(group => {
      const box = group.querySelector('h3 + div')!;
      return [...box.children].slice(1).map(row => {
        const line = getComputedStyle(row, '::before');
        return {
          left: line.left,
          missing: box.clientWidth - parseFloat(line.width),
        };
      });
    });
  expect(lines).toEqual([
    { left: '0px', missing: 0 },
    { left: '0px', missing: 0 },
    { left: '0px', missing: 0 },
    { left: '0px', missing: 0 },
    { left: '0px', missing: 0 },
  ]);
});

test('the keys are a setting like the others', async ({ page }) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  const show = dialog(page)
    .getByRole('region', { name: 'Answering' })
    .getByRole('button', { name: 'Show all keys' });
  await expect(show).toHaveAccessibleDescription('What every key does');
  await show.click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
});

for (const how of ['Esc', '?', 'the x', 'a click beside it'] as const) {
  test(`all keys, opened from the settings and closed with ${how}: back to the same place in there, and then to where one was`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 500 });
    await open(page, 'inbox');
    // Not the title: that gets the focus anyway.
    await page.keyboard.press('Meta+ArrowLeft');
    const where = page.locator('#list [aria-current]');
    await expect(where).toBeFocused();
    await page.keyboard.press('Meta+,');
    const show = dialog(page).getByRole('button', { name: 'Show all keys' });
    await show.scrollIntoViewIfNeeded();
    const scrolled = () => dialog(page).evaluate(sheet => sheet.scrollTop);
    await dialog(page).evaluate(sheet => sheet.scrollBy(0, 60));
    const before = await scrolled();
    expect(before).toBeGreaterThan(100);
    await show.press('Enter');
    const keys = page.getByRole('dialog', { name: 'Keys' });
    await expect(keys).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);

    if (how === 'the x') await keys.getByRole('button').click();
    else if (how === 'a click beside it')
      await page.mouse.click(5, 250, { delay: 200 });
    else await page.keyboard.press(how === 'Esc' ? 'Escape' : '?');
    await expect(keys).toHaveCount(0);
    await expect(show).toBeFocused();
    expect(await scrolled()).toBe(before);

    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(where).toBeFocused();
  });
}

test('the focus is only shown for the keyboard: it goes with the pointer and is back with the next key', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await still(page);
  /** Everything on the page that has a ring now. */
  const rings = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('*')].filter(element => {
          const { outlineStyle, outlineWidth } = getComputedStyle(element);
          return (
            outlineStyle !== 'none' &&
            outlineWidth === '4px' &&
            element.matches(':focus, :focus-within')
          );
        }).length,
    );
  expect(await rings()).toBe(1);
  await dialog(page).getByText('Appearance', { exact: true }).hover();
  await dialog(page).getByText('Time to undo', { exact: true }).hover();
  expect(await rings()).toBe(0);
  for (const name of [
    'Time to undo',
    'Answer with single letters',
    'The pigeon pops up',
  ]) {
    await dialog(page).getByText(name, { exact: true }).click();
    expect(await rings(), name).toBe(0);
  }
  await dialog(page).getByRole('radio', { name: 'Dark' }).click();
  expect(await rings()).toBe(0);
  await page.keyboard.press('Tab');
  expect(await rings()).toBe(1);
  // Closed with the pointer: neither the question nor anything on it.
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  await expect(dialog(page)).toBeHidden();
  expect(await rings()).toBe(0);
});

for (const [where, key] of [
  ['Settings', 'Meta+,'],
  ['Keys', '?'],
  ['the full-size view', 'Space'],
] as const) {
  test(`Close is only an x, with its name for screen readers: ${where}`, async ({
    page,
  }) => {
    await open(page, 'inbox');
    await page.keyboard.press(key);
    const close = page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close' });
    await expect(close).toBeVisible();
    await still(page);
    await expect(close).toHaveText('');
    await expect(close).toHaveAttribute('aria-keyshortcuts', 'Escape');
    const { width, height } = (await close.boundingBox())!;
    expect([width, height]).toEqual([36, 36]);
    await close.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

for (const [what, more, chosen] of [
  [
    'the defaults',
    '',
    [
      'System',
      'Blocked first',
      'Side by side',
      'Command Return',
      '10 seconds',
      '14 days',
    ],
  ],
  [
    "numbers from the settings file that aren't offered",
    '&undo=60&days=21',
    [
      'System',
      'Blocked first',
      'Side by side',
      'Command Return',
      '60 seconds',
      '21 days',
    ],
  ],
] as const) {
  test(`in every group of choices one is chosen: ${what}`, async ({ page }) => {
    await open(page, 'inbox', more);
    await page.keyboard.press('Meta+,');
    await still(page);
    const groups = dialog(page).getByRole('radiogroup');
    await expect(groups).toHaveCount(chosen.length);
    for (const [i, name] of chosen.entries()) {
      await expect(
        groups.nth(i).getByRole('radio', { name, exact: true }),
      ).toBeChecked();
      await expect(
        groups.nth(i).getByRole('radio', { checked: true }),
      ).toHaveCount(1);
    }
  });
}
