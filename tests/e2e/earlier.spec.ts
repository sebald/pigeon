import { expect, test, type Page } from '@playwright/test';

import { TOO_SOON_MS } from '../../src/state';
import { field, open, row, sent, still, title, update } from './helpers';

const button = (page: Page) =>
  page.getByRole('button', { name: /^\d+ earlier answers?$/ });
const back = (page: Page) =>
  page.getByRole('button', { name: 'Close history' });
const rounds = (page: Page) =>
  page
    .getByRole('list', { name: 'All answers, the latest first' })
    .locator(':scope > li');
const answers = (page: Page) =>
  page.getByRole('button', { name: /^(Use|Keep) / });

test('the button says how many there are, and a question asked once has none', async ({
  page,
}) => {
  await open(page, 'thread');
  await expect(button(page)).toHaveText('4 earlier answers');
  await page.keyboard.press('Meta+ArrowDown');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  await expect(button(page)).toHaveCount(0);
});

test('all rounds stand on one page, the latest first and open, and Esc goes back to where one was', async ({
  page,
}) => {
  await open(page, 'thread');
  await button(page).focus();
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
  await expect(rounds(page)).toHaveCount(5);
  await expect(rounds(page).nth(0)).toContainText('Now');
  await expect(rounds(page).nth(1)).toContainText('“Can I see B a bit wider?”');
  await expect(rounds(page).nth(4)).toContainText(
    '“I lose him in the dark levels.”',
  );
  await expect(rounds(page).nth(1).getByRole('img')).toHaveCount(3);
  await expect(rounds(page).nth(2).getByRole('img')).toHaveCount(0);
  await expect(answers(page)).toHaveCount(0);

  await rounds(page).nth(2).getByRole('button').click();
  await expect(rounds(page).nth(2)).toContainText('You chose this');
  await expect(
    rounds(page)
      .nth(2)
      .getByRole('img', { name: 'Pip with a plain brown hat' }),
  ).toBeVisible();
  // Another one stays open: closing it would pull the clicked one away from the pointer.
  await expect(rounds(page).nth(1).getByRole('img')).toHaveCount(3);
  await rounds(page).nth(1).getByRole('button').click();
  await expect(rounds(page).nth(1).getByRole('img')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(button(page)).toBeFocused();
  await expect(answers(page)).toHaveCount(3);
});

test.describe('while one looks back nothing is answered', () => {
  const ways: Record<string, (page: Page) => Promise<unknown>> = {
    'a letter': page => page.keyboard.press('a'),
    'Cmd + Return': page => page.keyboard.press('Meta+Enter'),
    Return: page => page.keyboard.press('Enter'),
    Space: page => page.keyboard.press('Space'),
    'Cmd + Y': page => page.keyboard.press('Meta+y'),
    'a letter in the list': async page => {
      await row(page, 'Which hat').focus();
      await page.keyboard.press('a');
    },
    'Cmd + Return in the list': async page => {
      await row(page, 'Which hat').focus();
      await page.keyboard.press('Meta+Enter');
    },
    'Space in the list': async page => {
      await row(page, 'Which hat').focus();
      await page.keyboard.press('Space');
    },
    'Cmd + Y in the list': async page => {
      await row(page, 'Which hat').focus();
      await page.keyboard.press('Meta+y');
    },
  };
  for (const [name, act] of Object.entries(ways)) {
    test(name, async ({ page }) => {
      await open(page, 'thread');
      await page.keyboard.press('n');
      await page.keyboard.type('but blue');
      await button(page).click();
      await expect(rounds(page)).toHaveCount(5);
      await act(page);
      await still(page);
      await expect(rounds(page)).toHaveCount(5);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(await sent(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.locator('#note')).toHaveValue('but blue');
      await page.locator('#title').focus();
      await page.keyboard.press('b');
      expect(await sent(page)).toMatchObject([
        { option: 'B', note: 'but blue' },
      ]);
    });
  }
});

test('the keys that go somewhere else still work', async ({ page }) => {
  await open(page, 'thread');
  await button(page).click();
  await page.keyboard.press('Meta+,');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(rounds(page)).toHaveCount(5);
  await page.keyboard.press('Meta+ArrowDown');
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  // Coming back opens the question, not its past.
  await page.keyboard.press('Meta+ArrowUp');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
});

test('“Now” and the button go back too', async ({ page }) => {
  await open(page, 'thread');
  await button(page).click();
  await rounds(page).first().getByRole('button').click();
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await button(page).click();
  await back(page).click();
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(answers(page)).toHaveCount(3);
});

// `full`: the sender leaves just enough room for the button. `low`: the page begins close to the lower edge.
for (const { width, height, full, low } of [
  { width: 1200, height: 740 },
  { width: 360, height: 740 },
  { width: 740, height: 740, full: true },
  { width: 480, height: 740, full: true },
  { width: 480, height: 520, low: true },
  { width: 480, height: 600, low: true },
]) {
  test(`${width} × ${height}${full ? ', a long sender' : ''}: one button opens and closes, in the same place, and says which of the two it does`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'thread');
    if (full) {
      await button(page).evaluate(element => {
        const text = document.querySelector('.sender span')!.firstChild as Text;
        const top = element.getBoundingClientRect().top;
        while (element.getBoundingClientRect().top === top) text.data += 'i';
        text.data = text.data.slice(0, -1);
      });
    }
    if (low)
      await button(page).evaluate(element =>
        scrollBy({
          top: element.getBoundingClientRect().top - innerHeight + 110,
          behavior: 'instant',
        }),
      );
    const before = (await button(page).boundingBox())!;
    // Not `click`: it scrolls by itself first.
    await page.mouse.click(
      before.x + before.width / 2,
      before.y + before.height / 2,
    );
    await expect(button(page)).toHaveCount(0);
    await expect(back(page)).toHaveCount(1);
    // It says "Close", so "expanded" would say it twice.
    await expect(back(page)).not.toHaveAttribute('aria-expanded');
    await expect(back(page)).toHaveAttribute('aria-keyshortcuts', 'Escape');
    const after = (await back(page).boundingBox())!;
    expect(Math.abs(after.x - before.x)).toBeLessThan(1);
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  });
}

for (const [width, height] of [
  [1200, 740],
  [480, 640],
  [480, 480],
  [320, 640],
] as const) {
  test(`${width} × ${height}: a double click on the button opens the earlier answers, leaves them open, and the keyboard is there`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'thread');
    await button(page).dblclick();
    await still(page);
    await expect(rounds(page)).toHaveCount(5);
    await expect(rounds(page).nth(1).getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(title(page)).toBeFocused();
    expect(await sent(page)).toEqual([]);
  });
}

test('a slow double click leaves them open too, a new click closes them', async ({
  page,
}) => {
  await open(page, 'thread');
  const box = (await button(page).boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(TOO_SOON_MS + 100);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await still(page);
  await expect(rounds(page)).toHaveCount(5);
  await back(page).click();
  await expect(answers(page)).toHaveCount(3);
});

test('if the question changes meanwhile, it comes back', async ({ page }) => {
  await open(page, 'thread');
  await button(page).click();
  await expect(rounds(page)).toHaveCount(5);
  await update(page, 42, 'B is wider.');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(
    page.getByRole('heading', { name: 'Changed just now', exact: true }),
  ).toBeVisible();
});

test('with many rounds “Now” and the latest are in view, and a clicked one stays under the pointer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 640 });
  await open(page, 'earlier');
  await expect(button(page)).toHaveText('12 earlier answers');
  await button(page).click();
  await still(page);
  await expect(rounds(page).nth(0).getByRole('button')).toBeInViewport({
    ratio: 1,
  });
  await expect(rounds(page).nth(1).getByRole('button').first()).toBeInViewport({
    ratio: 1,
  });
  await expect(back(page)).toBeInViewport({ ratio: 1 });
  await expect(rounds(page).nth(1).getByRole('img').first()).toBeInViewport({
    ratio: 0.95,
  });
  // The open one above it is much higher than what could be scrolled back.
  const there = rounds(page).nth(2).getByRole('button').first();
  await there.scrollIntoViewIfNeeded();
  const before = (await there.boundingBox())!;
  await there.click();
  await still(page);
  await expect(there).toHaveAttribute('aria-expanded', 'true');
  expect(Math.abs((await there.boundingBox())!.y - before.y)).toBeLessThan(2);
});

test('every kind of question can be read again', async ({ page }) => {
  await open(page, 'earlier');
  await page.keyboard.press('Meta+ArrowDown');
  await button(page).click();
  const names = [
    'Yes, publish it',
    'The problem',
    'Change it',
    'Contrast of the hints',
    'A: Comes on slowly',
    'B: Starts with a story.',
  ];
  await expect(rounds(page)).toHaveCount(names.length + 1);
  const see = async (n: number) => {
    // "Now" comes first.
    const round = rounds(page).nth(n + 1);
    const line = round.getByRole('button').first();
    if ((await line.getAttribute('aria-expanded')) === 'false')
      await line.click();
    await expect(line).toContainText(names[n]!);
    return round;
  };
  const drafts = await see(5);
  await expect(drafts.getByText('At four in the morning')).toBeVisible();
  await expect(drafts.getByText('I have made a small game')).toHaveCount(0);
  await drafts.getByRole('button', { name: /^A: Says right away/ }).click();
  await expect(drafts.getByText('I have made a small game')).toBeVisible();
  await expect((await see(4)).locator('video[controls]')).toHaveCount(1);
  await expect((await see(3)).getByText('your answer')).toHaveCount(2);
  await expect((await see(2)).getByText('Good catch!')).toBeVisible();
  const parts = await see(1);
  await expect(parts).toContainText('How long should it be?');
  await expect(parts).toContainText("“Only the Mac's”");
  await expect((await see(0)).getByRole('img')).toHaveCount(2);
});

test('a finished question shows its earlier answers too', async ({ page }) => {
  await open(page, 'earlier');
  await page.keyboard.press('Meta+0');
  await row(page, 'Which scarf').click();
  await button(page).click();
  await expect(back(page)).toBeVisible();
  await expect(rounds(page).first()).toContainText('“but a bit shorter”');
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveText('Which scarf should Pip get?');
});

test('a question that takes only words has its field again afterwards', async ({
  page,
}) => {
  await open(page, 'earlier');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('half a sen');
  await button(page).click();
  await page.keyboard.press('Enter');
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('half a sen');
});

test('in one column the way back stays, and never lies on what has the focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, 'earlier');
  await button(page).click();
  await still(page);
  await expect(back(page)).toBeInViewport({ ratio: 1 });
  const line = rounds(page).nth(9).getByRole('button').first();
  // Half behind it, so for the browser it is in view already.
  await line.evaluate(element =>
    scrollBy({
      top: element.getBoundingClientRect().top - 20,
      behavior: 'instant',
    }),
  );
  await line.focus();
  await still(page);
  await expect(back(page)).toBeInViewport({ ratio: 1 });
  const [bar, box] = [
    (await back(page).boundingBox())!,
    (await line.boundingBox())!,
  ];
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});

test('a double click on the way back answers nothing and opens nothing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  for (const across of [0.05, 0.3, 0.6]) {
    await open(page, 'inbox');
    await button(page).click();
    const now = rounds(page).first().getByRole('button');
    const box = (await now.boundingBox())!;
    await now.dblclick({
      position: { x: box.width * across, y: box.height * 0.15 },
    });
    await still(page);
    await expect(title(page)).toHaveText('Which hat should Pip get?');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await sent(page)).toEqual([]);
  }
  await page.waitForTimeout(TOO_SOON_MS);
  await page.keyboard.press('b');
  expect(await sent(page)).toHaveLength(1);
});

test('Return pressed twice on the way back answers nothing either', async ({
  page,
}) => {
  await open(page, 'thread', '&accept=return');
  await button(page).click();
  await back(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  expect(await sent(page)).toEqual([]);
});

test('after Esc the next key counts at once', async ({ page }) => {
  await open(page, 'thread');
  await button(page).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('b');
  expect(await sent(page)).toHaveLength(1);
});

test('if the question changes meanwhile, one can write on', async ({
  page,
}) => {
  await open(page, 'earlier');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.type('half');
  await button(page).click();
  await expect(rounds(page)).toHaveCount(2);
  await update(page, 43, 'Shorter.');
  await expect(field(page)).toBeFocused();
  await page.waitForTimeout(TOO_SOON_MS + 100);
  await page.keyboard.type(' more');
  await expect(field(page)).toHaveValue('half more');
});

test('in one column nothing fades over the way back', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, 'thread');
  await button(page).click();
  await still(page);
  await expect(page.locator('main [data-page] > [data-edge=top]')).toHaveCSS(
    'display',
    'none',
  );
});

test('a double click on the way back opens no picture and no other question', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'inbox');
  await button(page).click();
  const now = rounds(page).first().getByRole('button');
  const box = (await now.boundingBox())!;
  await now.dblclick({ position: { x: box.width * 0.05, y: box.height / 2 } });
  await still(page);
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // In one column the window goes back up, and the list lies there.
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, 'many');
  const which = await title(page).textContent();
  await button(page).click();
  await still(page);
  await back(page).dblclick();
  await still(page);
  await expect(title(page)).toHaveText(which!);
});

test('Space pressed twice on the way back opens nothing, but a question that just changed opens its pictures at once', async ({
  page,
}) => {
  await open(page, 'thread');
  await button(page).click();
  await back(page).focus();
  await page.keyboard.press('Space');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await open(page, 'wide');
  await update(page, 40, 'The light is warmer.');
  await expect(
    page.getByRole('heading', { name: 'Changed just now', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the second press of a double click on the way back moves nothing', async ({
  page,
}) => {
  await open(page, 'earlier');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('Meta+ArrowDown');
  for (const way of [back(page), rounds(page).first().getByRole('button')]) {
    await field(page).fill('half');
    await button(page).click();
    await way.dblclick();
    await expect(field(page)).toBeFocused();
    await page.waitForTimeout(TOO_SOON_MS + 100);
    await page.keyboard.type(' more');
    await expect(field(page)).toHaveValue('half more');
  }

  // In one column the list lies there.
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, 'many');
  await button(page).click();
  await still(page);
  await back(page).dblclick();
  await still(page);
  await expect(page.locator('[data-row]:focus')).toHaveCount(0);
});
