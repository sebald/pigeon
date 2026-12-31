import { expect, test, type Page } from '@playwright/test';

import type { Demo } from '../../src/demo';
import { list, open, title, toasts } from './helpers';

type Hooks = Window & { pigeon: Demo };
const changeMac = (page: Page, change: Parameters<Demo['changeMac']>[0]) =>
  page.evaluate(c => (window as unknown as Hooks).pigeon.changeMac(c), change);
const asks = (page: Page) =>
  page.evaluate(
    () => (window as unknown as Hooks).pigeon.settings().allSessionsAsk,
  );
const main = (page: Page) => page.getByRole('main');

test('a new user can select Claude and connect from the keyboard', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await expect(title(page)).toHaveText('Connect your assistants');
  // What happens comes first, which files that needs is folded away.
  await expect(main(page)).toContainText('their questions land here');
  await expect(main(page)).not.toContainText('~/');
  await expect(list(page)).toContainText('No assistant connected yet.');
  await expect(main(page).getByRole('checkbox', { checked: true })).toHaveCount(
    0,
  );
  await expect(
    main(page).getByRole('button', { name: 'Connect', exact: true }),
  ).toBeDisabled();
  await main(page).getByRole('checkbox', { name: 'Claude' }).focus();
  await page.keyboard.press('Space');
  await main(page).getByText('What changes on my Mac?').click();
  // What is written where, before anything is.
  for (const text of [
    '~/.local/bin',
    '~/.claude/skills',
    'Turns on “Send questions to Pigeon automatically”',
    '“Disconnect” in Settings takes them back',
    'new chats ask here on their own',
    'Outside auto mode',
  ])
    await expect(main(page)).toContainText(text);
  expect(await asks(page)).toBe(false);
  await main(page).getByRole('button', { name: 'Connect Claude' }).focus();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Claude is connected');
  await expect(title(page)).toBeFocused();
  await expect(main(page)).toContainText(
    'Claude sends questions to Pigeon in new chats',
  );
  await expect(list(page)).toContainText("You're all caught up.");
  expect(await asks(page)).toBe(true);
});

test('Return ticks an assistant, and takes the tick back', async ({ page }) => {
  await open(page, 'empty', '&claude');
  const claude = main(page).getByRole('checkbox', { name: 'Claude' });
  await claude.focus();
  await page.keyboard.press('Enter');
  await expect(claude).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(claude).not.toBeChecked();
});

test('whoever has one of the two gets only the other', async ({ page }) => {
  await open(page, 'empty', '&claude');
  await changeMac(page, { command: 'linked' });
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await main(page).getByRole('button', { name: 'Connect Claude' }).click();
  await expect(title(page)).toHaveText('Claude is connected');
});

test('what is in the way is left alone, and nothing is turned on', async ({
  page,
}) => {
  await open(page, 'empty', '&claude&link=other');
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await expect(main(page)).toContainText('Pigeon leaves it alone');
  await expect(
    main(page).getByRole('button', { name: 'Show in Finder' }),
  ).toBeVisible();
  await main(page).getByRole('button', { name: 'Connect Claude' }).click();
  await expect(
    main(page).getByRole('button', { name: 'Try again' }),
  ).toBeFocused();
  expect(await asks(page)).toBe(false);
  // The user moved it away and comes back.
  await changeMac(page, { skillLink: 'missing' });
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await expect(title(page)).toHaveText('Claude is connected');
});

test('a reason is shown where it belongs', async ({ page }) => {
  await open(page, 'empty', '&claude');
  await changeMac(page, { refuses: 'the folder is locked' });
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await main(page).getByRole('button', { name: 'Connect Claude' }).click();
  await expect(
    main(page).getByText("Didn't work: the folder is locked"),
  ).toHaveCount(2);
  expect(await asks(page)).toBe(false);
});

test('from the disk image it first has to be moved', async ({ page }) => {
  await open(page, 'empty');
  await changeMac(page, { command: 'homeless', skillLink: 'homeless' });
  await expect(main(page)).toContainText(
    'First move Pigeon into your Applications folder',
  );
  await expect(main(page).getByRole('button')).toHaveCount(0);
});

test("whoever is connected sees nothing new, and a copy that can't connect offers nothing", async ({
  page,
}) => {
  await open(page, 'empty', '&all');
  await expect(main(page)).toContainText('New questions land here.');
  await changeMac(page, { command: 'off', skillLink: 'off' });
  await expect(title(page)).toHaveText('Nobody is waiting');
});

test('says that the connection is lost, also with questions in the inbox', async ({
  page,
}) => {
  await open(page, 'inbox', '&claude&all&link=moved');
  await expect(toasts(page)).toContainText("Claude isn't connected any more");
});

test('on a narrow window everything can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await open(page, 'empty', '&claude&link=other');
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await main(page).getByText('What changes on my Mac?').click();
  // Pigeon scrolls along while it opens (Folded.tsx), so the test waits until that is over.
  await page.waitForTimeout(500);
  const button = main(page).getByRole('button', { name: 'Connect Claude' });
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);
  await main(page).getByText('Outside auto mode').scrollIntoViewIfNeeded();
  await expect(main(page).getByText('Outside auto mode')).toBeInViewport({
    ratio: 1,
  });
});

test('the inbox only says connected as long as it is true', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await main(page).getByRole('button', { name: 'Connect Claude' }).click();
  await page.keyboard.press('Meta+,');
  await page
    .getByRole('region', { name: 'Claude sessions' })
    .getByRole('switch', { name: 'Send questions to Pigeon automatically' })
    .click();
  await page.keyboard.press('Escape');
  await expect(main(page)).toContainText(
    'Type /pigeon in a Claude chat to get questions in Pigeon.',
  );
});

test("a program of the user's called pigeon: says before the click where it goes", async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await changeMac(page, { command: 'other' });
  await main(page).getByRole('checkbox', { name: 'Claude' }).check();
  await expect(main(page)).toContainText(
    'Your own one of that name is kept as pigeon-before, and “Disconnect” brings it back',
  );
  await main(page).getByRole('button', { name: 'Connect Claude' }).click();
  await expect(main(page)).toContainText('Claude is connected');
});

test('Codex and Claude share the command and disconnect independently', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await main(page).getByRole('checkbox', { name: 'Codex' }).click();
  await main(page).getByRole('button', { name: 'Connect Codex' }).click();
  await expect(title(page)).toHaveText('Codex is connected');
  await expect(main(page)).toContainText('$pigeon');
  expect(await asks(page)).toBe(false);
  await page.keyboard.press('Meta+,');
  const button = (name: string) =>
    page.getByRole('dialog').getByRole('button', { name, exact: true });
  await button('Add what is missing').click();
  await button('Disconnect Claude').click();
  await expect(button('Disconnect Codex')).toBeVisible();
  await expect(button('Add what is missing')).toBeVisible();
  await button('Add what is missing').click();
  await button('Disconnect Codex').click();
  await expect(button('Disconnect Claude')).toBeVisible();
  await expect(button('Add what is missing')).toHaveCount(0);
  expect(await asks(page)).toBe(true);
});

test('connect both in one step and explain how to start each session', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await main(page).getByText('Claude', { exact: true }).click();
  await main(page).getByText('Codex', { exact: true }).click();
  await expect(main(page).getByRole('checkbox', { checked: true })).toHaveCount(
    2,
  );
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await expect(main(page)).toContainText(
    'Claude sends questions to Pigeon in new chats.',
  );
  await expect(main(page)).toContainText('$pigeon');
  await expect(title(page)).toHaveText('Claude and Codex are connected');
  await main(page).getByRole('button', { name: 'Done' }).click();
  await expect(title(page)).toHaveText('Nobody is waiting');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Meta+,');
  await expect(
    page.getByRole('dialog').getByRole('button', { name: /Disconnect/ }),
  ).toHaveCount(2);
});

test('one conflict leaves the other assistant connected and offers a retry', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await changeMac(page, { codexLink: 'other' });
  for (const name of ['Claude', 'Codex'])
    await main(page).getByRole('checkbox', { name }).check();
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await expect(main(page)).toContainText('Claude is connected.');
  const claude = main(page).getByRole('checkbox', { name: 'Claude' });
  await expect(claude).toBeChecked();
  await expect(claude).toBeDisabled();
  await expect(
    main(page).getByRole('button', { name: 'Finish later' }),
  ).toBeVisible();
  await changeMac(page, { codexLink: 'missing' });
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await expect(main(page)).toContainText(
    'Claude sends questions to Pigeon in new chats.',
  );
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`setup confirmation respects motion preference: ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page, 'empty', '&claude');
    await main(page).getByRole('checkbox', { name: 'Codex' }).check();
    await page.evaluate(() => {
      document.addEventListener('transitionrun', event => {
        if (
          event.target instanceof Element &&
          event.target.closest('.setup-success')
        ) {
          document.body.dataset.successMotion = 'true';
        }
      });
    });
    await main(page).getByRole('button', { name: 'Connect Codex' }).click();
    await expect(title(page)).toHaveText('Codex is connected');
    await expect(main(page).locator('.setup-success')).toBeVisible();
    if (reducedMotion === 'no-preference')
      await expect(page.locator('body')).toHaveAttribute(
        'data-success-motion',
        'true',
      );
    else
      await expect(main(page).locator('.setup-success')).toHaveCSS(
        'transition-duration',
        '0s',
      );
  });
}

test('the assistant choices share a centered row and stack in a narrow pane', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  const bounds = () =>
    main(page).evaluate(pane => {
      const { left, width } = pane.getBoundingClientRect();
      return [...pane.querySelectorAll('[role="checkbox"]')].map(element => {
        const box = element.getBoundingClientRect();
        return {
          x: (box.left - left) / width,
          width: box.width / width,
          y: box.top,
          height: box.height,
        };
      });
    });
  const [a, b, c] = await bounds();
  if (!a || !b || !c) throw new Error('Missing assistant choices');
  expect(a.width).toBeCloseTo(0.29, 2);
  expect(b.width).toBeCloseTo(a.width, 2);
  expect(c.width).toBeCloseTo(a.width, 2);
  expect(a.x).toBeCloseTo(1 - c.x - c.width, 2);
  expect(a.y).toBe(b.y);
  expect(b.y).toBe(c.y);
  expect(a.height).toBe(b.height);
  expect(b.height).toBe(c.height);
  await page.setViewportSize({ width: 480, height: 800 });
  const [top, middle, bottom] = await bounds();
  if (!top || !middle || !bottom) throw new Error('Missing assistant choices');
  expect(middle.y).toBeGreaterThanOrEqual(top.y + top.height);
  expect(bottom.y).toBeGreaterThanOrEqual(middle.y + middle.height);
  expect(middle.x).toBeCloseTo(top.x, 2);
  expect(bottom.x).toBeCloseTo(top.x, 2);
});

test('Codex automatic questions are opt-in, independent and removed on disconnect', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  for (const name of ['Claude', 'Codex'])
    await main(page).getByRole('checkbox', { name }).check();
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await main(page).getByRole('button', { name: 'Done' }).click();
  await page.keyboard.press('Meta+,');
  const region = page.getByRole('region', { name: 'Codex sessions' });
  const control = region.getByRole('switch', {
    name: 'Send questions to Pigeon automatically',
  });
  await expect(control).not.toBeChecked();
  await expect(control).toHaveAccessibleDescription(
    /Codex asks in chat unless you type \$pigeon/,
  );
  await control.click();
  await expect(control).toBeChecked();
  await expect(control).toHaveAccessibleDescription(/trust.*hooks/i);
  const claude = page
    .getByRole('region', { name: 'Claude sessions' })
    .getByRole('switch');
  await expect(claude).toHaveAccessibleDescription(
    /In new chats, Claude asks you in Pigeon/,
  );
  await claude.click();
  await expect(claude).toHaveAccessibleDescription(
    /Claude asks in chat unless you type \/pigeon/,
  );
  await expect(control).toBeChecked();
  await control.click();
  await expect(control).not.toBeChecked();
  await control.click();
  await region.getByRole('button', { name: 'Disconnect Codex' }).click();
  await region.getByRole('button', { name: 'Connect Codex' }).click();
  await expect(control).not.toBeChecked();
  expect(await asks(page)).toBe(false);
});

test('connect all three assistants, toggle Antigravity auto-ask, and copy the rule for its sandbox', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'empty', '&claude');
  for (const name of ['Claude', 'Codex', 'Antigravity'])
    await main(page).getByRole('checkbox', { name }).check();
  await main(page).getByRole('button', { name: 'Connect all' }).click();
  await expect(title(page)).toHaveText(
    'Claude, Codex and Antigravity are connected',
  );
  await expect(main(page)).toContainText(
    'Claude and Antigravity send questions to Pigeon in new chats.',
  );
  await main(page).getByRole('button', { name: 'Done' }).click();
  await page.keyboard.press('Meta+,');
  const region = page.getByRole('region', { name: 'Antigravity sessions' });
  const toggle = region.getByRole('switch', {
    name: 'Send questions to Pigeon automatically',
  });
  await expect(toggle).toBeChecked();
  const copyButton = region.getByRole('button', { name: 'Copy rule' });
  await expect(copyButton).toBeVisible();
  await copyButton.click();
  await expect(region).toContainText('add it to permissions.allow');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe('"write_file(/Users/pip/.pigeon)"');
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await region.getByRole('button', { name: 'Disconnect Antigravity' }).click();
  await expect(
    region.getByRole('button', { name: 'Connect Antigravity' }),
  ).toBeVisible();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: /Disconnect/ }),
  ).toHaveCount(2);
});

test('connecting only Antigravity updates the sidebar and handles plugin conflicts', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  await changeMac(page, { antigravityLink: 'other' });
  await main(page).getByRole('checkbox', { name: 'Antigravity' }).check();
  await main(page).getByRole('button', { name: 'Connect Antigravity' }).click();
  await expect(
    main(page).getByRole('button', { name: 'Show in Finder' }),
  ).toBeVisible();
  await changeMac(page, { antigravityLink: 'missing' });
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await expect(title(page)).toHaveText('Antigravity is connected');
  await expect(
    page.getByRole('navigation', { name: 'Questions' }),
  ).toContainText("You're all caught up.");
});

test('Codex with auto-ask and Antigravity uses a standalone Codex sentence', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  for (const name of ['Codex', 'Antigravity'])
    await main(page).getByRole('checkbox', { name }).check();
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await changeMac(page, { codexAsk: true });
  await expect(main(page)).toContainText(
    'Antigravity sends questions to Pigeon in new chats.',
  );
  await expect(main(page)).toContainText(
    'Codex does too once you trust the Pigeon hook.',
  );
});

test('Claude and Antigravity settle to New questions land here after Done', async ({
  page,
}) => {
  await open(page, 'empty', '&claude');
  for (const name of ['Claude', 'Antigravity'])
    await main(page).getByRole('checkbox', { name }).check();
  await main(page).getByRole('button', { name: 'Connect both' }).click();
  await expect(main(page)).toContainText(
    'Claude and Antigravity send questions to Pigeon in new chats.',
  );
  await main(page).getByRole('button', { name: 'Done' }).click();
  await expect(title(page)).toHaveText('Nobody is waiting');
  await expect(main(page)).toContainText('New questions land here.');
});
