import { expect, test, type Page } from '@playwright/test';

import type { Update } from '../../src/bridge';
import type { Demo } from '../../src/demo';
import { list, open, row, sent, still, title, toasts } from './helpers';

type Hooks = Window & { pigeon: Demo };
const restarts = (page: Page) =>
  page.evaluate(() => (window as unknown as Hooks).pigeon.restarts);
const updated = (page: Page, update: Update) =>
  page.evaluate(u => (window as unknown as Hooks).pigeon.updated(u), update);
const pill = (page: Page) =>
  list(page).getByRole('button', { name: 'Restart to update' });
const ask = (page: Page) =>
  page.getByRole('alertdialog', { name: 'Restart now?' });
const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' });

test('a new version appears without disturbing, and restarts at once if nothing gets lost', async ({
  page,
}) => {
  await open(page, 'inbox');
  await expect(pill(page)).toHaveCount(0);
  await page.keyboard.press('n');
  await page.keyboard.type('Not');
  await updated(page, { version: '0.1.0', state: 'ready', next: '0.2.0' });
  await expect(pill(page)).toBeVisible();
  await page.keyboard.type(' yet');
  await expect(page.locator('#note')).toHaveValue('Not yet');
  await page.locator('#note').fill('');
  await pill(page).click();
  expect(await restarts(page)).toBe(1);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`only once there is a new version is its button violet, in the list and in the settings, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, 'inbox', '&newer');
    const violet = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.background = 'var(--recommend)';
      const { backgroundColor } = getComputedStyle(probe);
      probe.remove();
      return backgroundColor;
    });
    await page.keyboard.press('Meta+,');
    await expect(
      settings(page).getByText('Looking for a new version…'),
    ).toBeVisible();
    await expect(
      settings(page).getByRole('button', { name: 'Look for updates' }),
    ).not.toHaveCSS('background-color', violet);
    await expect(
      settings(page).getByRole('button', { name: 'Restart to update' }),
    ).toHaveCSS('background-color', violet);
    await page.keyboard.press('Escape');
    await expect(settings(page)).toBeHidden();
    await expect(pill(page)).toHaveCSS('background-color', violet);
  });
}

test('in a small window it leaves room for the button beside it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 600 });
  await open(page, 'inbox', '&update');
  await still(page);
  const beside = (await page
    .getByRole('button', { name: 'Question list' })
    .boundingBox())!;
  expect((await pill(page).boundingBox())!.x).toBeGreaterThan(
    beside.x + beside.width + 8,
  );
});

for (const key of ['Space', 'Enter']) {
  test(`with ${key}: it asks if an answer can still be taken back, Esc leaves everything as it was`, async ({
    page,
  }) => {
    await open(page, 'inbox', '&update');
    await page.keyboard.press('b');
    await still(page);
    await pill(page).focus();
    await page.keyboard.press(key);
    await expect(ask(page)).toContainText("you can't take it back any more");
    await expect(
      ask(page).getByRole('button', { name: 'Not now' }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(ask(page)).toBeHidden();
    await expect(pill(page)).toBeFocused();
    expect(await restarts(page)).toBe(0);

    await page.keyboard.press(key);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    expect(await restarts(page)).toBe(1);
    expect(await sent(page)).toHaveLength(1);
  });
}

const looks = (page: Page) =>
  page.evaluate(() => (window as unknown as Hooks).pigeon.looks);

test('opening the settings looks at once, says it, and asks because something is written', async ({
  page,
}) => {
  await open(page, 'inbox', '&newer');
  await page.keyboard.press('n');
  await page.keyboard.type('Half a sen');
  expect(await looks(page)).toBe(0);
  await page.keyboard.press('Meta+,');
  await expect(
    settings(page).getByText('Looking for a new version…'),
  ).toBeVisible();
  // One button for both, so the focus stays on it.
  await settings(page)
    .getByRole('button', { name: 'Look for updates' })
    .focus();
  await expect(
    settings(page).getByText('Version 0.2.0 is ready. It comes with a restart'),
  ).toBeVisible();
  await expect(
    settings(page).getByRole('button', { name: 'Restart to update' }),
  ).toBeFocused();
  expect(await looks(page)).toBe(1);
  await page.keyboard.press('Enter');
  await expect(ask(page)).toContainText("isn't sent yet and will be lost");
  await expect(
    ask(page).getByRole('button', { name: 'Not now' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#note')).toHaveValue('Half a sen');
  expect(await restarts(page)).toBe(0);
});

test('each time the settings open it looks, but without automatic updates only when asked to', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+,');
  await expect(
    settings(page).getByText('This is the newest version'),
  ).toBeVisible();
  const automatic = settings(page).getByRole('switch', {
    name: 'Automatic updates',
  });
  await automatic.click();
  await expect(automatic).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeHidden();
  await page.keyboard.press('Meta+,');
  await expect(automatic).toBeVisible();
  expect(await looks(page)).toBe(1);
  await settings(page)
    .getByRole('button', { name: 'Look for updates' })
    .click();
  expect(await looks(page)).toBe(2);
  // One look at a time.
  await expect(
    settings(page).getByText('This is the newest version'),
  ).toBeVisible();
  await automatic.click();
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeHidden();
  await page.keyboard.press('Meta+,');
  await expect.poll(() => looks(page)).toBe(3);
});

test("if it can't be installed it says so, and everything goes on", async ({
  page,
}) => {
  await open(page, 'inbox', '&update=broken');
  await pill(page).click();
  await expect(toasts(page)).toContainText(
    "Not updated. That didn't work: the disk is full",
  );
  await expect(pill(page)).toBeVisible();
  await page.keyboard.press('b');
  expect(await sent(page)).toHaveLength(1);
});

test("a copy that can't update itself says so, without a button", async ({
  page,
}) => {
  await open(page, 'inbox');
  await updated(page, { version: '0.1.0', state: 'off' });
  await page.keyboard.press('Meta+,');
  await expect(
    settings(page).getByText("This copy can't update itself yet"),
  ).toBeVisible();
  await expect(
    settings(page).getByRole('button', { name: 'Look for updates' }),
  ).toHaveCount(0);
});

test('a click on the notification opens its question, also from another list', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+0');
  await page.evaluate(() =>
    (window as unknown as Hooks).pigeon.clickNotification(41),
  );
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await expect(title(page)).toBeFocused();
  await expect(row(page, 'Merge the date picker fix?')).toHaveAttribute(
    'aria-current',
    'true',
  );
});
