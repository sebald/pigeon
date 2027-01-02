import { expect, test, type Page } from '@playwright/test';

import type { Demo } from '../../src/demo';
import {
  arrive,
  capsOf,
  field,
  list,
  open,
  pickUp,
  row,
  rows,
  sent,
  still,
  title,
  toasts,
  withdraw,
} from './helpers';

const tab = (page: Page, name: string) => page.getByRole('tab', { name });
/** The names one can read right now. */
const names = (page: Page) =>
  page
    .locator('[data-name-of]')
    .evaluateAll(all =>
      all
        .filter(name => getComputedStyle(name).opacity !== '0')
        .map(name => name.textContent),
    );

test('the three lists: the inbox first, answered ones by day, and the ones nobody picked up', async ({
  page,
}) => {
  await open(page, 'inbox');
  await expect(tab(page, 'Inbox, 5')).toHaveAttribute('aria-selected', 'true');
  await expect(rows(page)).toHaveCount(5);
  await expect(row(page, 'Rounder corners')).toBeHidden();

  await tab(page, 'Answered').click();
  await expect(rows(page)).toHaveCount(8);
  await expect(list(page).getByRole('heading').first()).toHaveText(
    /today|yesterday/i,
  );
  await expect(row(page, 'Which scarf')).toContainText(
    'You: Use A, “but a bit shorter”',
  );
  // Only looked around.
  await expect(title(page)).toHaveText('Which hat should Pip get?');

  await tab(page, 'Unclaimed').click();
  await expect(rows(page)).toHaveCount(1);
  await row(page, 'Rounder corners').click();
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await pickUp(page, 37);
  await expect(toasts(page)).toContainText('Blip UI picked up your answer');
  await expect(
    page.locator('main').getByRole('img', { name: 'Picked up by Blip UI' }),
  ).toBeVisible();
  await expect(title(page)).toHaveText('Rounder corners on windows?');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeHidden();
  await expect(list(page)).toContainText('No unclaimed answers');
});

test('browse another list and return to the open question without answering it', async ({
  page,
}) => {
  await open(page, 'pull-request');
  await expect(list(page).locator("[data-row='41']")).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(list(page).locator("[data-row='37']")).toHaveCount(0);
  await tab(page, 'Unclaimed').click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator('button')).toHaveAttribute('data-row', '37');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await page.getByRole('button', { name: 'Show in Inbox' }).click();
  await expect(tab(page, 'Inbox')).toHaveAttribute('aria-selected', 'true');
  await expect(title(page)).toBeFocused();
  expect(await sent(page)).toEqual([]);
});

test('waiting times move on by themselves', async ({ page }) => {
  await page.clock.install();
  await open(page, 'inbox');
  const waiting = row(page, 'Is the new menu clear');
  await expect(waiting).toContainText('25 min');
  await page.clock.runFor(3 * 60_000);
  await expect(waiting).toContainText('28 min');
});

test('pickup changes the icon without moving the row, the answer or the pictures', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await tab(page, 'Answered').click();
  await row(page, 'Which hat').click();
  await still(page);
  const boxes = () =>
    page
      .locator(
        "nav [data-row='42'], main p:has([role=img]), main [data-opener]",
      )
      .evaluateAll(elements =>
        elements.map(el => el.getBoundingClientRect().toJSON()),
      );
  await expect(
    page.getByRole('img', { name: 'Waiting for pickup' }),
  ).toHaveCount(2);
  const pending = await boxes();
  expect(pending).toHaveLength(3);
  await page.clock.runFor(11_000);
  await expect(
    page.getByRole('img', { name: "Picked up by Pip's hat" }),
  ).toHaveCount(2);
  expect(await boxes()).toEqual(pending);
});

test('late pickup by a different session leaves a neutral receipt', async ({
  page,
}) => {
  await open(page, 'not-picked-up', '&taker=other');
  await expect(
    page.locator('main').getByRole('img', { name: 'Waiting for pickup' }),
  ).toBeVisible();
  await pickUp(page, 37);
  await expect(toasts(page)).toContainText('Answer picked up');
  await expect(
    page.locator('main').getByRole('img', { name: 'Answer picked up' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Show in Answered' }).click();
  await expect(row(page, 'Rounder corners')).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('a word longer than the window breaks in the answers of an answered question', async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 800 });
  await open(page, 'answered');
  const answers = page.locator('main').getByRole('list', { name: 'Answers' });
  while (!(await answers.count())) await page.keyboard.press('Meta+ArrowDown');
  const words = answers.getByRole('listitem').first().locator('span').nth(2);
  await words.evaluate(
    element => (element.textContent = `${'snowandstars'.repeat(8)}.png`),
  );
  const { x, width } = (await words.boundingBox())!;
  expect(x + width).toBeLessThanOrEqual(480);
  expect(
    await answers.evaluate(list => list.scrollWidth - list.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("an old question shows what was chosen and can't be answered again", async ({
  page,
}) => {
  await open(page, 'answered');
  await expect(page.locator('main li[data-option=A]')).toContainText(
    'You chose this',
  );
  await expect(page.locator('main')).not.toContainText('Recommended');
  await expect(
    page.locator('main').getByRole('button', { name: /^Use/ }),
  ).toHaveCount(0);
  for (const key of ['b', 'Meta+Enter', 't', 'n'])
    await page.keyboard.press(key);
  await page.keyboard.press('Space');
  const full = page.getByRole('dialog');
  await expect(full).toBeVisible();
  await expect(full.getByRole('button', { name: /^Use/ })).toHaveCount(0);
  await page.keyboard.press('b');
  await page.keyboard.press('Escape');
  await expect(full).toBeHidden();
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toHaveText('Which scarf should Pip get?');
});

test('an answer is in Answered at once, and gone from there when it is taken back', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('a');
  await tab(page, 'Answered').click();
  await expect(rows(page).first()).toContainText('Which hat should Pip get?');
  await expect(
    rows(page).first().getByRole('img', { name: 'Waiting for pickup' }),
  ).toBeVisible();
  await page.keyboard.press('Meta+z');
  await expect(rows(page).first()).toContainText('Which scarf');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(tab(page, 'Inbox, 5')).toBeVisible();
});

test('by keyboard: Cmd + 0 goes on, arrows between the names, Esc back to the inbox', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.down('Meta');
  await expect.poll(() => capsOf(tab(page, 'Answered'))).toEqual(['⌘0']);
  await page.keyboard.press('0');
  await page.keyboard.up('Meta');
  await expect(tab(page, 'Answered')).toHaveAttribute('aria-selected', 'true');
  // It didn't take the focus from the question.
  await expect(title(page)).toBeFocused();

  await page.keyboard.press('Meta+ArrowLeft');
  await expect(row(page, 'Which scarf')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(row(page, 'Merge the smaller')).toBeFocused();
  await expect(title(page)).toHaveText('Merge the smaller buttons?');
  await page.keyboard.press('Meta+0');
  await expect(row(page, 'Rounder corners')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(row(page, 'Which hat')).toBeFocused();
  await expect(title(page)).toHaveText('Which hat should Pip get?');

  await page.keyboard.press('Tab');
  await expect(tab(page, 'Inbox')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'Answered')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(tab(page, 'Unclaimed')).toBeFocused();
  await expect(tab(page, 'Unclaimed')).toHaveAttribute('aria-selected', 'true');
});

test('Cmd + 0 in an empty list keeps the focus in there, and opens a closed list', async ({
  page,
}) => {
  await open(page, 'empty');
  await page.keyboard.press('Meta+b');
  await page.keyboard.press('Meta+0');
  await expect(list(page)).toBeVisible();
  await expect(list(page)).toContainText('Nothing answered yet');
  await tab(page, 'Answered').focus();
  await page.keyboard.press('Escape');
  await expect(tab(page, 'Inbox')).toBeFocused();
});

test('what is written stays while one looks something up', async ({ page }) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+5');
  await field(page).fill('The contact page');
  await page.keyboard.press('Meta+0');
  await row(page, 'Which scarf').click();
  await tab(page, 'Inbox').click();
  await expect(field(page)).toHaveValue('The contact page');
});

test('the icons never move, whatever the pointer does', async ({ page }) => {
  await open(page, 'inbox');
  const places = () =>
    page
      .getByRole('tab')
      .evaluateAll(all =>
        all.map(tab => [tab.getBoundingClientRect().left, tab.clientWidth]),
      );
  const before = await places();
  for (const name of ['Answered', 'Unclaimed', 'Answered', 'Inbox']) {
    await tab(page, name).hover();
    expect(await places()).toEqual(before);
    await tab(page, name).click();
    await still(page);
    expect(await places()).toEqual(before);
  }
});

for (const width of [1440, 900, 500]) {
  test(`a name is only there for the icon under the pointer or with the focus, ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page, 'inbox');
    expect(await names(page)).toEqual([]);
    const ends = [];
    for (const name of ['Unclaimed', 'Answered', 'Inbox']) {
      await tab(page, name).hover();
      await still(page);
      expect(await names(page)).toEqual([name]);
      const [own, icons] = [
        (await page
          .locator('[data-name-of]', { hasText: name })
          .boundingBox())!,
        (await page.getByRole('tablist').boundingBox())!,
      ];
      ends.push(Math.round(own.x + own.width));
      expect(own.x + own.width).toBeLessThan(icons.x);
      expect(own.x).toBeGreaterThan(0);
    }
    // Always at the same place.
    expect(new Set(ends).size).toBe(1);
    await page.mouse.move(5, 5);
    await expect.poll(() => names(page)).toEqual([]);

    await tab(page, 'Inbox').focus();
    await page.keyboard.press('ArrowRight');
    await still(page);
    expect(await names(page)).toEqual(['Answered']);
  });
}

test('the whole corner can be pressed, down to the edge of the window', async ({
  page,
}) => {
  await open(page, 'inbox');
  const { height } = page.viewportSize()!;
  const list = (await page.locator('#list').boundingBox())!;
  await page.mouse.click(list.x + list.width - 2, height - 2);
  await expect(tab(page, 'Unclaimed')).toHaveAttribute('aria-selected', 'true');
  const icon = (await tab(page, 'Answered').boundingBox())!;
  await page.mouse.click(icon.x + 1, height - 2);
  await expect(tab(page, 'Answered')).toHaveAttribute('aria-selected', 'true');
});

test("the numbers sit on the corner of their icon and don't touch the next one", async ({
  page,
}) => {
  await open(page, 'many');
  await expect(tab(page, 'Inbox')).toContainText(/\d\d/);
  const badge = (await tab(page, 'Inbox')
    .locator('.filter-badge')
    .boundingBox())!;
  const next = (await tab(page, 'Answered')
    .locator('svg')
    .first()
    .boundingBox())!;
  expect(badge.x + badge.width).toBeLessThan(next.x);
  await expect(tab(page, 'Answered').locator('.filter-badge')).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the numbers on the inbox and on unclaimed have the same colours, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, 'inbox');
    for (const name of ['Inbox', 'Unclaimed']) {
      await tab(page, name).click();
      await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
      await still(page);
      const [inbox, unclaimed] = await Promise.all(
        ['Inbox', 'Unclaimed'].map(of =>
          tab(page, of)
            .locator('.filter-badge')
            .evaluate(badge => {
              const { backgroundColor, color } = getComputedStyle(badge);
              return { backgroundColor, color };
            }),
        ),
      );
      expect(unclaimed, `with ${name} selected`).toEqual(inbox);
    }
  });
}

test('an empty list says why, in its middle, and for how long answers stay', async ({
  page,
}) => {
  await open(page, 'empty');
  for (const [name, text] of [
    ['Inbox', "You're all caught up."],
    ['Answered', 'Your answers stay here for 14 days.'],
    ['Unclaimed', 'No unclaimed answers'],
  ] as const) {
    await tab(page, name).click();
    const panel = page.getByRole('tabpanel');
    await expect(panel).toContainText(text);
    await still(page);
    const off = await panel.evaluate(panel => {
      const middle = (box: DOMRect) => box.top + box.height / 2;
      return Math.abs(
        middle(panel.getBoundingClientRect()) -
          middle(
            panel.querySelector('p')!.parentElement!.getBoundingClientRect(),
          ),
      );
    });
    expect(off).toBeLessThan(4);
    expect(
      await panel.evaluate(panel => panel.scrollHeight - panel.clientHeight),
    ).toBe(0);
  }

  await page.keyboard.press('Meta+,');
  await page.getByRole('radio', { name: 'Never' }).click();
  await page.keyboard.press('Escape');
  await tab(page, 'Answered').click();
  await expect(page.getByRole('tabpanel')).toContainText(
    'Your answers stay here.',
  );
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the tray has paper in it as long as a question waits${reducedMotion === 'reduce' ? ', with less motion' : ''}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/?scene=empty');
    const tray = tab(page, 'Inbox').locator('.tray');
    const seen = () =>
      tray.evaluate(icon =>
        ['upper', 'front', 'back'].filter(
          part =>
            getComputedStyle(icon.querySelector(`g > .tray-${part}`)!)
              .opacity === '1',
        ),
      );
    await expect(tab(page, 'Inbox, 0')).toBeVisible();
    expect(await seen()).toEqual(['upper']);

    await arrive(page);
    await expect(tab(page, 'Inbox, 1')).toBeVisible();
    await expect.poll(seen).toEqual(['upper', 'front', 'back']);
    await still(page);
    // The second one changes nothing.
    await arrive(page);
    await expect(tab(page, 'Inbox, 2')).toBeVisible();
    expect(await seen()).toEqual(['upper', 'front', 'back']);

    for (const number of [99, 100]) await withdraw(page, number);
    await expect(tab(page, 'Inbox, 0')).toBeVisible();
    await expect.poll(seen).toEqual(['upper']);
    // The list below stays an empty tray too.
    await expect(list(page).locator('.tray[data-full]')).toHaveCount(0);
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the hourglass turns once for every new answer nobody picks up${reducedMotion === 'reduce' ? ', but not with less motion' : ''}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page, 'not-picked-up');
    const glass = tab(page, 'Unclaimed').locator('.hourglass-glass');
    const turns = () => glass.evaluate(group => group.getAnimations().length);
    await still(page);
    // Not when the app starts.
    expect(await turns()).toBe(0);
    const started = await page.evaluate(async () => {
      (window as unknown as { pigeon: Demo }).pigeon.unclaimed();
      for (let frame = 0; frame < 30; frame++) {
        await new Promise(requestAnimationFrame);
        if (
          document.querySelector('.filters .hourglass-glass')!.getAnimations()
            .length
        )
          return true;
      }
      return false;
    });
    expect(started).toBe(reducedMotion === 'no-preference');
    await expect(tab(page, 'Unclaimed, 2')).toBeVisible();
    // It comes to rest by itself.
    await still(page);
    expect(await turns()).toBe(0);

    for (const number of [37, 99]) await pickUp(page, number);
    await expect(tab(page, 'Unclaimed, 0')).toBeVisible();
    await expect(tab(page, 'Unclaimed').locator('[data-full]')).toHaveCount(0);
  });

  test(`the hourglass turns when one comes back or points at it${reducedMotion === 'reduce' ? ', but not with less motion' : ''}`, async ({
    page,
  }) => {
    const start = new Date('2026-12-27T12:00:00Z').getTime();
    await page.clock.setFixedTime(start);
    await page.emulateMedia({ reducedMotion });
    await open(page, 'not-picked-up');
    const glass = tab(page, 'Unclaimed').locator('.hourglass-glass');
    const turns = () => glass.evaluate(group => group.getAnimations().length);
    // The turn starts in the listener itself, so it can be read right after the event.
    const send = (...types: string[]) =>
      glass.evaluate((group, all) => {
        for (const type of all) window.dispatchEvent(new Event(type));
        return group.getAnimations().length;
      }, types);
    const once = reducedMotion === 'no-preference' ? 1 : 0;
    await still(page);

    // Getting the focus without having been away is not coming back.
    expect(await send('focus')).toBe(0);
    expect(await send('blur', 'focus')).toBe(once);
    await still(page);
    await page.clock.setFixedTime(start + 2 * 60_000);
    expect(await send('blur', 'focus')).toBe(0);
    await page.clock.setFixedTime(start + 4 * 60_000);
    expect(await send('blur', 'focus')).toBe(once);
    await still(page);
    expect(await turns()).toBe(0);

    // Pointing at it works at any time.
    await glass.evaluate(group => {
      const seen = window as unknown as { turned: number };
      seen.turned = 0;
      group
        .closest('button')!
        .addEventListener(
          'pointerenter',
          () => (seen.turned = group.getAnimations().length),
        );
    });
    await tab(page, 'Unclaimed').hover();
    expect(
      await page.evaluate(
        () => (window as unknown as { turned: number }).turned,
      ),
    ).toBe(once);
    await still(page);

    // Nothing to remind of.
    await pickUp(page, 37);
    await expect(tab(page, 'Unclaimed, 0')).toBeVisible();
    await still(page);
    await page.clock.setFixedTime(start + 20 * 60_000);
    expect(await send('blur', 'focus')).toBe(0);
  });

  for (const turning of [false, true]) {
    test(`the last sand flows down before the hourglass empties${turning ? ', after a turn that still runs' : ''}${reducedMotion === 'reduce' ? ', at once with less motion' : ''}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await open(page, 'not-picked-up');
      await still(page);
      // Where the sand is, in units of the icon, for every frame until it rests.
      const seen = await page.evaluate(async turning => {
        const { pigeon } = window as unknown as { pigeon: Demo };
        const icon = document.querySelector('.filters .hourglass')!;
        const down = (part: string) =>
          new DOMMatrix(getComputedStyle(icon.querySelector(part)!).transform)
            .f;
        const turned = () =>
          new DOMMatrix(
            getComputedStyle(icon.querySelector('.hourglass-glass')!).transform,
          ).a < 0.999;
        if (turning) {
          window.dispatchEvent(new Event('blur'));
          window.dispatchEvent(new Event('focus'));
        }
        pigeon.pickUp(37);
        const frames: { above: number; below: number; turned: boolean }[] = [];
        const end = performance.now() + 5000;
        for (let resting = 0; resting < 10 && performance.now() < end;) {
          await new Promise(requestAnimationFrame);
          if (icon.hasAttribute('data-full')) continue;
          frames.push({
            above: down('.sand-above'),
            below: down('.sand-below'),
            turned: turned(),
          });
          resting = icon.getAnimations({ subtree: true }).length
            ? 0
            : resting + 1;
        }
        return frames;
      }, turning);
      expect(seen.at(-1)).toEqual({ above: 6, below: 5, turned: false });
      if (reducedMotion === 'reduce') {
        expect(
          seen.every(({ above, below }) => above === 6 && below === 5),
        ).toBe(true);
        return;
      }
      // The turn is finished, not cut off.
      expect(seen.some(frame => frame.turned)).toBe(turning);
      // The lower half gets fuller while the upper one runs out, and only empties once that is empty.
      const fullest = seen.findIndex(
        ({ below }) => below === Math.min(...seen.map(frame => frame.below)),
      );
      expect(seen[fullest]!.below).toBeLessThan(-1.5);
      expect(seen[fullest]!.above).toBeGreaterThan(5);
      expect(
        seen
          .slice(fullest + 1)
          .filter(({ below }) => below > 0)
          .every(({ above }) => above === 6),
      ).toBe(true);
    });
  }
}

test('a filter switches on the click: a press that is dragged away, or for the context menu, changes nothing', async ({
  page,
}) => {
  await open(page, 'inbox');
  const chosen = () =>
    expect(tab(page, 'Inbox')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Answered').hover();
  await page.mouse.down();
  await chosen();
  await page.mouse.move(700, 300, { steps: 5 });
  await page.mouse.up();
  await chosen();
  await tab(page, 'Unclaimed').click({ button: 'right' });
  await chosen();
  // Only a Mac opens the context menu with it, elsewhere it is a normal click.
  if (process.platform === 'darwin') {
    await tab(page, 'Unclaimed').click({ modifiers: ['Control'] });
    await chosen();
  }
  // Tab still leads to the list one sees.
  await expect(tab(page, 'Inbox')).toHaveAttribute('tabindex', '0');
  await expect(tab(page, 'Unclaimed')).toHaveAttribute('tabindex', '-1');
  await row(page, 'Which hat').focus();
  await page.keyboard.press('Tab');
  await expect(tab(page, 'Inbox')).toBeFocused();

  await tab(page, 'Answered').click();
  await expect(tab(page, 'Answered')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'Answered')).toBeFocused();
});

test('the list stays when the focus comes back to a filter that was only pressed', async ({
  page,
}) => {
  await open(page, 'inbox');
  await tab(page, 'Answered').click({ button: 'right' });
  await expect(tab(page, 'Answered')).toBeFocused();
  await page.keyboard.press('Meta+,');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tab(page, 'Answered')).toBeFocused();
  await expect(tab(page, 'Inbox')).toHaveAttribute('aria-selected', 'true');
  // The same when the window comes to the front again.
  await tab(page, 'Answered').evaluate((button: HTMLElement) => {
    button.blur();
    button.focus();
  });
  await expect(tab(page, 'Inbox')).toHaveAttribute('aria-selected', 'true');
});

test('Home and End on a filter go to the first and last question, the list stays', async ({
  page,
}) => {
  await open(page, 'inbox');
  for (const [key, question] of [
    ['End', rows(page).last()],
    ['Home', rows(page).first()],
  ] as const) {
    await tab(page, 'Inbox').focus();
    await page.keyboard.press(key);
    await expect(question.getByRole('button')).toBeFocused();
    await expect(question.getByRole('button')).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(tab(page, 'Inbox')).toHaveAttribute('aria-selected', 'true');
  }
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`a line below the icon says which list is shown, and ${reducedMotion === 'reduce' ? 'is there at once' : 'glides to the next'}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page, 'inbox');
    const line = page.locator('.filter-here');
    for (const name of ['Inbox', 'Answered', 'Unclaimed']) {
      await tab(page, name).click();
      const moving = await line.evaluate(el => el.getAnimations().length);
      if (name !== 'Inbox')
        expect(moving).toBe(reducedMotion === 'reduce' ? 0 : 1);
      await still(page);
      const [mark, button, icon] = await Promise.all(
        [line, tab(page, name), tab(page, name).locator('svg').first()].map(
          async part => (await part.boundingBox())!,
        ),
      );
      expect(mark!.height).toBeLessThan(4);
      expect(mark!.y).toBeGreaterThan(icon!.y + icon!.height);
      expect(mark!.y + mark!.height).toBeLessThanOrEqual(
        button!.y + button!.height,
      );
      expect(mark!.x + mark!.width / 2).toBeCloseTo(
        button!.x + button!.width / 2,
        0,
      );
    }
  });
}

for (const size of [100, 200])
  test(`the line stays inside the focus ring and in the middle of its icon, ${size} % text`, async ({
    page,
  }) => {
    await open(page, 'inbox');
    await page.addStyleTag({ content: `html { font-size: ${size}% }` });
    for (const name of ['Inbox', 'Answered', 'Unclaimed']) {
      await tab(page, name).click();
      await still(page);
      const [line, button] = await Promise.all(
        [page.locator('.filter-here'), tab(page, name)].map(
          async part => (await part.boundingBox())!,
        ),
      );
      expect(
        Math.abs(line!.x + line!.width / 2 - button!.x - button!.width / 2),
      ).toBeLessThan(0.5);
      // The ring begins where the button ends, and its ends are half circles. So are those of the line.
      const round = button!.height / 2;
      const end = line!.height / 2;
      const way = Math.hypot(
        button!.x + round - (line!.x + end),
        line!.y + end - (button!.y + round),
      );
      expect(round - way - end).toBeGreaterThanOrEqual(1);
    }
  });

for (const colorScheme of ['light', 'dark'] as const)
  test(`the line below the icon has at least 3 to 1, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, 'inbox');
    const ratio = await page.locator('.filter-here').evaluate(line => {
      const light = (color: string) => {
        const [r, g, b] = color
          .match(/[\d.]+/g)!
          .map(Number)
          .map(c => c / 255)
          .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
      };
      const [a, b] = [line, document.body].map(el =>
        light(getComputedStyle(el).backgroundColor),
      );
      return Math.max(a! / b!, b! / a!);
    });
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
