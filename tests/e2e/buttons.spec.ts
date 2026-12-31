/** Every button has the same room left and right, its words and its key are one group in the middle. See DESIGN.md, "Buttons". */
import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { open, still } from './helpers';

type Seen = {
  name: string;
  left: number;
  right: number;
  sides: number | null;
  wraps: boolean;
};

/** How much room every button that one sees has beside what one sees in it. */
const look = (page: Page) =>
  page.locator('[data-slot=button]').evaluateAll(all => {
    const seen = (one: Element) =>
      one.checkVisibility({
        visibilityProperty: true,
        opacityProperty: true,
      }) && Number(getComputedStyle(one).opacity) > 0.05;
    return all.filter(seen).map((button): Seen => {
      const box = button.getBoundingClientRect();
      const [lefts, rights]: [number[], number[]] = [[], []];
      const add = ({ left, right, width }: DOMRect) => {
        // What is only for screen readers is 1 px wide.
        if (width < 1.5) return;
        lefts.push(left);
        rights.push(right);
      };
      const tops = new Set<number>();
      const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const { parentElement: around, data } = texts.currentNode as Text;
        if (!data.trim() || around!.closest('kbd, .sr-only') || !seen(around!))
          continue;
        const range = document.createRange();
        range.selectNodeContents(texts.currentNode);
        for (const line of range.getClientRects()) {
          add(line);
          if (line.width > 1.5) tops.add(Math.round(line.top));
        }
      }
      const words = lefts.length > 0;
      const wraps = tops.size > 1;
      // Words that wrap keep the room of their key while it is gone, or they would break somewhere else.
      for (const one of button.querySelectorAll('kbd, svg, .plus-note')) {
        if (
          (seen(one) ||
            (wraps &&
              one.matches('kbd') &&
              getComputedStyle(one).display !== 'none')) &&
          !one.parentElement!.closest('kbd')
        )
          add(one.getBoundingClientRect());
      }
      const round = (value: number) => Math.round(value * 10) / 10;
      return {
        name: button.getAttribute('aria-label') ?? button.textContent!,
        left: round(Math.min(...lefts) - box.left),
        right: round(box.right - Math.max(...rights)),
        // None for a small one, or one that is only a sign. In full size the picture needs the room.
        sides:
          words && box.height > 35 ? (button.closest('.full') ? 12 : 20) : null,
        wraps,
      };
    });
  });

const SIZES = { wide: 1440, narrow: 560, 'very narrow': 340 };
type Visit = {
  scene: Scene;
  more?: string;
  /** Which questions of the list, from 1. */ questions?: number[];
  and?: (page: Page, check: (when: string) => Promise<void>) => Promise<void>;
};
const VISITS: Record<string, Visit> = {
  pictures: { scene: 'inbox', questions: [1, 2, 3], and: fullSize },
  'a wide picture': { scene: 'wide', and: fullSize },
  'a text': { scene: 'texts', and: fullSize },
  'many answers': { scene: 'many' },
  'a video': { scene: 'mixed', and: fullSize },
  'what was just sent': {
    scene: 'inbox',
    and: async (page, check) => {
      await page.locator('#note').press('Meta+Enter');
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
      await check('just sent');
      await page.locator('#list button').first().focus();
      await check('in the list');
    },
  },
  'a pull request': {
    scene: 'pull-request',
    and: async (page, check) => {
      await page.locator('#note').press('Meta+Enter');
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await check('in the confirmation');
    },
  },
  'a pull request, with Return chosen': {
    scene: 'pull-request',
    more: '&accept=return',
    and: async (page, check) => {
      await page.locator('#note').fill('');
      await page.locator('#note').blur();
      await still(page);
      await page.keyboard.press('Meta+ArrowLeft');
      await expect(page.locator('#list button:focus')).toBeVisible();
      await check('in the list');
    },
  },
  'a pull request, without letters': {
    scene: 'pull-request',
    more: '&letters=off',
  },
  'all kinds, the first': { scene: 'kinds', questions: [1, 2, 3] },
  'all kinds, the last': { scene: 'kinds', questions: [4, 5, 6] },
  'earlier answers': {
    scene: 'earlier',
    and: async (page, check) => {
      await page.locator('#note').blur();
      await page.getByRole('button', { name: /earlier answers?$/ }).click();
      await check('looking back');
    },
  },
  'the settings, with an update': {
    scene: 'inbox',
    more: '&update',
    and: async (page, check) => {
      await page.keyboard.press('Meta+,');
      await check('in the settings');
    },
  },
};

async function fullSize(page: Page, check: (when: string) => Promise<void>) {
  // A text is opened by itself.
  await page.locator('[data-opener], [data-text] button').first().click();
  await check('in full size');
  const all = page
    .getByRole('dialog')
    .getByRole('button', { name: 'All answers' });
  if (!(await all.isVisible())) return;
  await all.click();
  await check('with all answers');
}

for (const [size, width] of Object.entries(SIZES)) {
  for (const [what, { scene, more, questions = [0], and }] of Object.entries(
    VISITS,
  )) {
    test(`the same room left and right: ${what}, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const wrong: string[] = [];
      let normal = 0;
      const check = async (when: string) => {
        await still(page);
        for (const button of await look(page)) {
          if (button.sides !== null) normal++;
          const { name, left, right } = button;
          if (
            Math.abs(left - right) > 1 ||
            (button.sides !== null &&
              !button.wraps &&
              Math.abs(left - button.sides) > 1)
          )
            wrong.push(`${when}: ${name}, ${left} left, ${right} right`);
        }
      };
      await open(page, scene, more);
      for (const question of questions) {
        if (question) await page.keyboard.press(`Meta+${question}`);
        await check(`${question || ''} at rest`);
        const note = page.locator('#note');
        if (!(await note.isVisible())) continue;
        await note.focus();
        await check(`${question || ''} in the note field`);
        await page.keyboard.type('but smaller');
        await check(`${question || ''} written`);
        await note.blur();
        await check(`${question || ''} written, and left`);
      }
      await and?.(page, check);
      expect(normal).toBeGreaterThan(0);
      expect(wrong).toEqual([]);
    });
  }
}

/** px. How far the middle of the only sign in a button is from the middle of the button. */
const offMiddle = (page: Page, name: string | RegExp, sign: string) =>
  page.getByRole('button', { name }).evaluate((button, inside) => {
    const middle = (one: Element) => {
      const { top, height } = one.getBoundingClientRect();
      return top + height / 2;
    };
    return Math.abs(middle(button.querySelector(inside)!) - middle(button));
  }, sign);

test('the signs in the small buttons are in the middle', async ({ page }) => {
  await open(page, 'earlier');
  await still(page);
  expect(await offMiddle(page, /earlier answers?$/, 'svg')).toBeLessThan(0.3);
  await page.locator('#note').blur();
  await page.getByRole('button', { name: /earlier answers?$/ }).click();
  await still(page);
  for (const sign of ['svg', 'kbd'])
    expect(await offMiddle(page, 'Close history', sign)).toBeLessThan(0.3);
});

test('the button that closes the history has room for its key, also with large text in a narrow window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await open(page, 'earlier');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.getByRole('button', { name: /earlier answers?$/ }).click();
  await still(page);
  const button = page.getByRole('button', { name: 'Close history' });
  const { key, room, free } = await button.evaluate(button => {
    const cap = button.querySelector('kbd')!;
    const right = (element: Element) => element.getBoundingClientRect().right;
    return {
      key: cap.getBoundingClientRect().width,
      room: cap.parentElement!.getBoundingClientRect().width,
      free: right(button) - right(cap),
    };
  });
  expect(room).toBeGreaterThanOrEqual(key);
  expect(free).toBeGreaterThan(0);
});

test('the x of a message is in the middle', async ({ page }) => {
  await open(page, 'inbox');
  await still(page);
  await page.locator('#note').fill('but smaller');
  await page.locator('#note').press('Meta+Enter');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await page.locator('.toast').first().hover();
  await still(page);
  expect(await offMiddle(page, 'Close', 'svg')).toBeLessThan(0.3);
});

test('the button for the update has 12 px beside its words', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'inbox', '&update');
  await still(page);
  const pill = (await look(page)).find(
    ({ name }) => name === 'Restart to update',
  );
  expect(pill).toMatchObject({ left: 12, right: 12 });
});

// "+ note" is still on its way out when the last letter is gone.
for (const width of [377, 700, 920]) {
  test(`words that wrap are where they were after writing and deleting, ${width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'many');
    await still(page);
    const before = await look(page);
    const note = page.locator('#note');
    await note.focus();
    await page.keyboard.type('hi');
    await still(page);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await still(page);
    await note.blur();
    await still(page);
    const after = await look(page);
    expect(after.map(({ name, wraps }) => [name, wraps])).toEqual(
      before.map(({ name, wraps }) => [name, wraps]),
    );
    after.forEach(({ left, right }, i) => {
      expect(Math.abs(left - before[i]!.left)).toBeLessThan(1);
      expect(Math.abs(right - before[i]!.right)).toBeLessThan(1);
    });
  });
}

// The words fit on one line, but not together with the key. In WebKit such a button changed its size in every frame.
for (const width of [640, 1440]) {
  test(`with the key alone in the last line, nothing moves in the note field, ${width} wide`, async ({
    page,
  }) => {
    await page.route('**/src/demo.ts*', async route => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replaceAll(
          '"Use B"',
          '"Keep configuration"',
        ),
      });
    });
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'inbox');
    await still(page);
    const places = () =>
      page
        .getByRole('button', { name: 'Keep configuration' })
        .evaluate(button => {
          const words = document.createRange();
          words.selectNodeContents(button.firstChild!);
          const key = button.querySelector('kbd')!.getBoundingClientRect();
          return {
            lines: words.getClientRects().length,
            below: key.top > words.getBoundingClientRect().bottom - 4,
            width: button.getBoundingClientRect().width,
          };
        });
    const { width: before } = await places();
    const same = async () => {
      const { lines, below, width: now } = await places();
      expect({ lines, below }).toEqual({ lines: 1, below: true });
      expect(Math.abs(now - before)).toBeLessThan(1);
    };
    await same();
    await page.locator('#note').focus();
    await still(page);
    await same();
    await page.keyboard.type('hi');
    await still(page);
    await same();
  });
}

// Below its picture a button wraps where the picture ends, and beside the words it leaves them a third.
for (const width of [370, 600, 900, 1440]) {
  test(`a long answer never takes the room of what is beside it, ${width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'many');
    await still(page);
    const wide = await page.locator('figcaption .keyed').evaluateAll(all =>
      all
        .map(place => {
          const [mine, picture, words] = [
            place,
            place.closest('li')!,
            place.previousElementSibling!,
          ].map(one => one.getBoundingClientRect()) as [
            DOMRect,
            DOMRect,
            DOMRect,
          ];
          return {
            text: place.textContent,
            over: Math.max(mine.right, words.right) - picture.right,
            words: words.width / picture.width,
          };
        })
        .filter(({ over, words }) => over > 1 || words < 0.3),
    );
    expect(wide).toEqual([]);
  });
}

test('a long answer is on one line again when the window gets wider in small steps', async ({
  page,
}) => {
  // None of the made-up answers below a question is long enough.
  await page.route('**/src/demo.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll(
        'See my comments',
        'Merge it, but only after the tests are green and tagged',
      ),
    });
  });
  const size = (width: number) => page.setViewportSize({ width, height: 900 });
  await size(560);
  await open(page, 'pull-request');
  const answer = page.getByRole('button', { name: 'Merge it, but only' });
  const height = () =>
    answer.evaluate(one => (one as HTMLElement).offsetHeight);
  await still(page);
  const before = await height();
  await size(340);
  await expect.poll(height).toBeGreaterThan(before);
  for (let width = 346; width < 560; width += 6) await size(width);
  await size(560);
  await still(page);
  expect(await height()).toBe(before);
});
