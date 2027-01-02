/**
 * Every kind of question in SPEC.md, answered by keyboard only and taken back.
 * How they look in light, dark, narrow and with large text: wcag.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { open, sent, still, title, toasts, update } from './helpers';

type Kind = {
  name: string;
  scene: Scene;
  /** How often Cmd + down from the first question. */
  at?: number;
  title: string;
  keys: string[];
  sends: object;
  says: string;
};

const kinds: Kind[] = [
  {
    name: 'pictures',
    scene: 'inbox',
    title: 'Which hat should Pip get?',
    keys: ['a'],
    sends: { option: 'A' },
    says: `Sent “Use A” to Pip's hat`,
  },
  {
    name: 'words with an explanation',
    scene: 'kinds',
    title: 'Where should the label',
    keys: ['b'],
    sends: { option: 'B', options: null },
    says: `Sent “Beside the field” to Forms`,
  },
  {
    name: 'several at once',
    scene: 'kinds',
    at: 1,
    title: 'Which of these should I fix',
    keys: ['c', 'a', 'Meta+Enter'],
    sends: { option: null, options: ['B', 'C'] },
    says: 'Sent 2 of 4 to Review',
  },
  {
    name: 'yes or no about a picture',
    scene: 'wide',
    at: 1,
    title: 'Keep the fog',
    keys: ['Meta+Enter'],
    sends: { option: 'no' },
    says: `Sent “No, remove it” to Shell`,
  },
  {
    name: 'may I do this',
    scene: 'pull-request',
    title: 'Merge the date picker fix?',
    keys: ['y', 'Meta+Shift+Enter'],
    sends: { option: 'yes' },
    says: `Sent “Yes, merge it” to Date picker`,
  },
  {
    name: 'is this text okay',
    scene: 'kinds',
    at: 2,
    title: 'May I send this reply',
    keys: ['Meta+Enter'],
    sends: { option: 'yes' },
    says: `Sent “Yes, send it” to Reply`,
  },
  {
    name: 'texts to choose from',
    scene: 'texts',
    title: 'Which post about Harbor',
    keys: ['b'],
    sends: { option: 'B' },
    says: `Sent “Go on with B” to Harbor post`,
  },
  {
    name: 'your own words',
    scene: 'kinds',
    at: 5,
    title: 'Is the new menu clear',
    keys: ['Y', 'e', 's', 'Meta+Enter'],
    sends: { option: null, note: 'Yes' },
    says: 'Sent your answer to Front page',
  },
  {
    name: 'something only you can do',
    scene: 'kinds',
    at: 3,
    title: 'Please sign in',
    keys: ['d'],
    sends: { option: 'done' },
    says: `Sent “Done, I'm signed in” to Pictures`,
  },
  {
    name: 'a few that belong together',
    scene: 'kinds',
    at: 4,
    title: 'Three things about',
    keys: ['a', 'b', 'Meta+Enter', 'Meta+Enter'],
    sends: {
      option: null,
      parts: [
        { option: 'A', note: null },
        { option: 'B', note: null },
        { option: 'B', note: null },
      ],
    },
    says: 'Sent 3 answers to Tutorial',
  },
];

const goTo = async (page: Page, scene: Scene, at = 0) => {
  await open(page, scene);
  for (let i = 0; i < at; i++) await page.keyboard.press('Meta+ArrowDown');
};

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  for (const kind of kinds) {
    test(`${kind.name}${reducedMotion === 'reduce' ? ', with less motion' : ''}: answered by keyboard and taken back`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await goTo(page, kind.scene, kind.at);
      await expect(title(page)).toContainText(kind.title);
      for (const key of kind.keys) await page.keyboard.press(key);
      await expect(toasts(page)).toContainText(kind.says);
      await expect.poll(() => sent(page)).toMatchObject([kind.sends]);
      await still(page);
      await expect(title(page)).not.toContainText(kind.title);

      await page.keyboard.press('Meta+z');
      await expect(title(page)).toContainText(kind.title);
      await expect(toasts(page)).toHaveCount(0);
      await expect.poll(() => sent(page)).toEqual([]);
      await still(page);
    });
  }
}

test('several: the recommendation is ticked, Space on a row changes it, none is an answer too', async ({
  page,
}) => {
  await goTo(page, 'kinds', 1);
  const box = (name: string) => page.getByRole('checkbox', { name });
  await expect(box('Contrast of the hints')).toBeChecked();
  await expect(box('Toast covers a button')).not.toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(box('Contrast of the hints')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(box('Contrast of the hints')).not.toBeChecked();
  await page.keyboard.press('b');
  await expect(
    page.getByRole('button', { name: 'None of them' }),
  ).toBeVisible();
  await page.keyboard.press('Meta+Enter');
  await expect.poll(() => sent(page)).toMatchObject([{ options: [] }]);
});

test('a text: Change it goes to the note, and what is written there is sent as the change', async ({
  page,
}) => {
  await goTo(page, 'kinds', 2);
  await page.keyboard.press('c');
  await expect(page.getByRole('textbox')).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.type('Friendlier');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'change', note: 'Friendlier' }]);
});

test('an update keeps the old words available without attaching them to new parts', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  await page.keyboard.press('n');
  await page.keyboard.insertText('明日 🎥');
  await page.keyboard.press('Meta+Enter');
  await expect(page.getByText('1 of 3 answered')).toBeVisible();
  await update(page, 75, 'The tutorial changed.');
  await page.getByRole('button', { name: 'View my note' }).click();
  await expect(page.locator('[data-folded]')).toContainText('明日 🎥');
  await expect(page.getByText('0 of 3 answered')).toBeVisible();
  await expect(page.locator('#note')).toHaveValue('');
  expect(await sent(page)).toEqual([]);
});

test('a text to check that is written from right to left starts at the right', async ({
  page,
}) => {
  await goTo(page, 'kinds', 2);
  const sides = await page
    .getByRole('region', { name: 'Text to check' })
    .evaluate(box => {
      box.textContent = 'בדיקה קצרה.';
      // What WebKit does in the earlier answers, which are list items.
      box.parentElement!.style.textAlign = 'left';
      const range = document.createRange();
      range.selectNodeContents(box);
      const [around, words] = [
        box.getBoundingClientRect(),
        range.getBoundingClientRect(),
      ];
      return {
        left: words.left - around.left,
        right: around.right - words.right,
      };
    });
  expect(sides.right).toBeLessThan(sides.left);
});

test('parts: one after the other, back and forth, own words too, and nothing is sent before the end', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  const part = (name: string) => page.getByRole('heading', { name });
  await page.keyboard.press('a');
  await expect(part('How long should it be?')).toBeFocused();
  await expect(page.getByText('1 of 3 answered')).toBeVisible();
  await page.keyboard.press('Meta+z');
  await expect(part('What does the tutorial start with?')).toBeFocused();
  await page.keyboard.press('b');
  await page.keyboard.press('n');
  await page.keyboard.type('90 seconds');
  await page.keyboard.press('Enter');
  await expect(part('Which keys should it show?')).toBeFocused();
  await page.waitForTimeout(800); // who writes on after Return answers nothing with it
  await page.keyboard.press('Meta+Enter');
  await expect(
    page.getByRole('button', { name: 'Send all 3 answers' }),
  ).toBeFocused();
  expect(await sent(page)).toEqual([]);

  // Changing the first one leads back to the end.
  await page
    .getByRole('button', { name: /What does the tutorial start with.*Change/ })
    .click();
  await page.keyboard.press('a');
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([
      {
        parts: [
          { option: 'A' },
          { option: null, note: '90 seconds' },
          { option: 'B' },
        ],
      },
    ]);
});

test('Cmd + Z in the note field: takes back the answer, but belongs to the text once something was typed', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('b');
  await still(page);
  await page.keyboard.press('n');
  await page.keyboard.type('hm');
  await page.keyboard.press('Meta+z');
  await expect(toasts(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.press('n');
  await page.keyboard.press('Meta+z');
  await expect(title(page)).toHaveText('Which hat should Pip get?');
});

test('toasts lie behind each other and fan out for the focus and the pointer', async ({
  page,
}) => {
  await open(page, 'inbox');
  for (const key of ['b', 'x', 'a']) {
    await page.keyboard.press(key);
    await still(page);
  }
  const tops = async () => {
    await still(page);
    return toasts(page).evaluateAll(all =>
      all.map(toast => Math.round(toast.getBoundingClientRect().top)),
    );
  };
  const apart = (list: number[]) =>
    list.slice(1).map((top, i) => top - list[i]!);
  for (const gap of apart(await tops())) expect(gap).toBeLessThan(20);
  await toasts(page).first().getByRole('button', { name: 'Undo' }).focus();
  for (const gap of apart(await tops())) expect(gap).toBeGreaterThan(50);
  await page.keyboard.press('Escape');
  await title(page).focus();
  for (const gap of apart(await tops())) expect(gap).toBeLessThan(20);
  await toasts(page).last().hover();
  for (const gap of apart(await tops())) expect(gap).toBeGreaterThan(50);
});

test('the open part is one card with its answers right below the question, and then its card is put on the pile and the next one comes', async ({
  page,
}) => {
  // It looks at more than 200 frames.
  test.slow();
  await page.clock.install();
  await goTo(page, 'kinds', 4);
  await page.clock.pauseAt(Date.now() + 2000);
  await page.clock.runFor(1000);
  const look = () =>
    page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect();
      const heads = [...document.querySelectorAll<HTMLElement>('[data-head]')];
      const cards = [...document.querySelectorAll('[data-card]')].map(card => {
        const { top, bottom } = box(card);
        return { top, bottom };
      });
      return {
        size: Math.round(box(heads[0]!.closest('ol')!.parentElement!).height),
        heads: heads
          .map(head => [head.offsetWidth, head.offsetHeight].join())
          .join(' '),
        titles: heads
          .map(head => {
            const { left, width } = box(head.querySelector('[data-title]')!);
            return [left, width].map(Math.round).join();
          })
          .join(' '),
        tops: heads.map(head => box(head).top),
        cards,
        // What can be seen of the answers, from top to bottom.
        panels: [
          ...document.querySelectorAll<HTMLElement>('li > [data-panel]'),
        ].map(panel => {
          const { top, bottom } = box(panel);
          return { top, bottom };
        }),
      };
    });
  const start = await look();
  const { size, heads, titles } = start;
  expect(start.panels[0]!.top).toBeCloseTo(
    start.tops[0]! + Number(heads.split(' ')[0]!.split(',')[1]),
    0,
  );
  // The number of what is open afterwards. Three are all, then only the end is left.
  for (const [key, open, frames] of [
    ['a', 1, 45],
    ['b', 2, 45],
    ['b', 3, 45],
    ['Meta+z', 2, 45],
    ['Meta+z', 1, 5],
    ['Meta+z', 0, 45],
  ] as const) {
    let last = await look();
    await page.keyboard.press(key);
    const way = last.tops.map((top, i) => (i <= open ? -1 : 1) * top);
    for (let i = 0; i < frames; i++) {
      await page.clock.runFor(17);
      const now = await look();
      expect(now).toMatchObject({ size, heads, titles });
      now.panels.forEach((panel, n) => {
        // Never below the next question or its card, never out of its own.
        if (n < 2)
          expect(panel.bottom).toBeLessThanOrEqual(now.tops[n + 1]! + 2.6);
        if (n < 2)
          expect(panel.bottom).toBeLessThanOrEqual(now.cards[n + 1]!.top + 0.5);
        if (panel.bottom - panel.top > 1)
          expect(panel.bottom).toBeCloseTo(now.cards[n]!.bottom, 0);
      });
      if (frames === 45 && i === 44 && open < 3)
        expect(now.cards[open]!.top).toBeCloseTo(now.tops[open]!, 0);
      // Each title goes one way only. When the next card stops, they give way by about 2 px.
      if (frames === 45 && key !== 'Meta+z')
        now.tops.forEach((top, n) =>
          expect(way[n]! <= 0 ? top : -top).toBeLessThanOrEqual(
            (way[n]! <= 0 ? last.tops[n]! : -last.tops[n]!) + 2.6,
          ),
        );
      last = now;
    }
  }
  expect((await look()).tops).toEqual(start.tops);
});

test('with less motion the title of a part that is answered changes its place at once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Narrow enough that the title stands above the room for its answer.
  await page.setViewportSize({ width: 640, height: 900 });
  await goTo(page, 'kinds', 4);
  const places = await page.evaluateHandle(() => {
    const title = document.querySelector('[data-part="0"] [data-title]')!;
    const seen = new Set<string>();
    const look = () => {
      seen.add(getComputedStyle(title).translate);
      requestAnimationFrame(look);
    };
    look();
    return seen;
  });
  await page.keyboard.press('a');
  await expect(page.getByText('1 of 3 answered')).toBeVisible();
  await still(page);
  const seen = await places.evaluate(all => [...all]);
  expect(seen).toHaveLength(2);
  expect(seen[1]).toBe('none');
});

test('the next part has the focus, and its whole card shows it, not only the question', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  const card = page.locator('[data-card][data-open]');
  await expect(card).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('a');
  await expect(
    page.getByRole('heading', { name: 'How long should it be?' }),
  ).toBeFocused();
  await expect(card).toHaveCSS('outline-width', '4px');
  await expect(card).toHaveCSS('outline-style', 'solid');
  // On an answer only the answer.
  await page.keyboard.press('ArrowDown');
  await expect(card).toHaveCSS('outline-style', 'none');
  // Back to the first one, and a click on what is open already.
  await page
    .getByRole('button', { name: /What does the tutorial start with.*Change/ })
    .press('Enter');
  await expect(
    page.getByRole('heading', { name: 'What does the tutorial start with?' }),
  ).toBeFocused();
  await expect(card).toHaveCSS('outline-style', 'solid');
  await expect(
    page.locator('[data-part-now], [data-part-now] > button').first(),
  ).toHaveCSS('outline-style', 'none');
});

test('an arrow right after an answer already finds the answers of the next part', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  const stop = await page.evaluate(async () => {
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
    press('a');
    // Shown, but before the first frame of its motion.
    while (!document.activeElement?.textContent?.includes('How long'))
      await Promise.resolve();
    press('ArrowDown');
    return (document.activeElement as HTMLElement).dataset.stop;
  });
  expect(stop).toBe('A');
});

test('a line under the pointer keeps 2 px to the glow of the open card', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  await page.keyboard.press('a');
  await still(page);
  const line = page.getByRole('button', {
    name: /What does the tutorial start with.*Change/,
  });
  await line.hover();
  const [box, card] = [
    (await line.boundingBox())!,
    (await page.locator('[data-card][data-open]').boundingBox())!,
  ];
  expect(card.y - (box.y + box.height)).toBeCloseTo(4 + 2, 0);
});

test('in a low window the next part ends up in sight, question first', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 420 });
  await goTo(page, 'kinds', 4);
  for (const [key, name] of [
    ['a', 'How long should it be?'],
    ['a', 'Which keys should it show?'],
    ['Meta+z', 'How long should it be?'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(page.getByRole('heading', { name })).toBeFocused();
    await still(page);
    await expect(page.getByRole('heading', { name })).toBeInViewport({
      ratio: 1,
    });
  }
});

test('a question that needs words has its field ready, and says what it asks', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('Meta+5');
  const field = page.getByRole('textbox', {
    name: 'Is the new menu clear on a phone? Your answer',
  });
  await expect(field).toBeFocused();
  await expect(field).toHaveAccessibleDescription(
    /one button now instead of five links/,
  );
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  // Nothing is written yet, so the keys still go through the questions.
  await page.keyboard.press('Meta+ArrowUp');
  await expect(title(page)).toHaveText('Keep the fog on the water?');
  await page.keyboard.press('Meta+ArrowDown');
  await page.keyboard.type('I looked for');
  await page.keyboard.press('Meta+ArrowUp');
  await expect(field).toBeFocused();
  await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled();
});

test('several: Return on a row ticks it, and takes the tick back', async ({
  page,
}) => {
  await goTo(page, 'kinds', 1);
  const box = page.getByRole('checkbox', { name: /Toast covers a button/ });
  await box.focus();
  await page.keyboard.press('Enter');
  await expect(box).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(box).not.toBeChecked();
});

// For WebKit, which GitHub doesn't run: there a tabindex lets a click give a row the
// focus, and Space then takes the tick back. Chrome can only see the attribute.
test('no row one can tick has a tabindex', async ({ page }) => {
  const without = async () => {
    const boxes = page.getByRole('main').getByRole('checkbox');
    await expect(boxes.first()).toBeVisible();
    for (const box of await boxes.all())
      await expect(box).not.toHaveAttribute('tabindex');
  };
  await goTo(page, 'kinds', 1);
  await without();
  await open(page, 'empty', '&claude');
  await without();
});

test('a tick is drawn, and wiped away', async ({ page }) => {
  await goTo(page, 'kinds', 1);
  const tick = page
    .getByRole('checkbox', { name: /Toast covers a button/ })
    .locator('svg path');
  await expect(tick).toHaveCSS('stroke-dashoffset', '28px');
  await page.keyboard.press('c');
  await expect(tick).toHaveCSS('stroke-dashoffset', '0px');
  await page.keyboard.press('c');
  await expect(tick).toHaveCSS('stroke-dashoffset', '28px');
});

/** Return in the field, for every kind of question that has one. */
const written: (Pick<Kind, 'scene' | 'at' | 'title'> & {
  button: string;
  sends: object;
})[] = [
  {
    scene: 'inbox',
    title: 'Which hat',
    button: 'Send as my own answer',
    sends: { option: null, note: 'Hm' },
  },
  {
    scene: 'kinds',
    title: 'Where should the label',
    button: 'Send as my own answer',
    sends: { option: null, note: 'Hm' },
  },
  {
    scene: 'wide',
    at: 1,
    title: 'Keep the fog',
    button: 'Send as my own answer',
    sends: { option: null, note: 'Hm' },
  },
  {
    scene: 'pull-request',
    title: 'Merge the date picker fix?',
    button: 'Send as my own answer',
    sends: { option: null, note: 'Hm' },
  },
  {
    scene: 'kinds',
    at: 2,
    title: 'May I send this reply',
    button: 'Send as a change',
    sends: { option: 'change', note: 'Hm' },
  },
  {
    scene: 'kinds',
    at: 3,
    title: 'Please sign in',
    button: 'Send as my own answer',
    sends: { option: null, note: 'Hm' },
  },
  {
    scene: 'kinds',
    at: 5,
    title: 'Is the new menu clear',
    button: 'Send',
    sends: { option: null, note: 'Hm' },
  },
];
for (const { scene, at, title: name, button, sends } of written) {
  test(`Return in the field: ${name}`, async ({ page }) => {
    await goTo(page, scene, at);
    await expect(title(page)).toContainText(name);
    await page.locator('#note').focus();
    await page.waitForTimeout(800); // for one that Pigeon opened itself
    await page.keyboard.press('Enter');
    await page.keyboard.type('  ');
    await page.keyboard.press('Enter');
    await expect(page.locator('#note')).toHaveValue('  ');
    expect(await sent(page)).toEqual([]);
    await page.keyboard.type('Hm');
    await expect(
      page.getByRole('button', { name: button, exact: true }),
    ).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect.poll(() => sent(page)).toMatchObject([sends]);
    // What was written is there again.
    await page.keyboard.press('Meta+z');
    await expect(page.locator('#note')).toHaveValue('Hm');
  });
}

test('Return in the field of several: goes to the button, and only there it sends the ticks with the note', async ({
  page,
}) => {
  await goTo(page, 'kinds', 1);
  await page.keyboard.press('n');
  await page.keyboard.type('After the release');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Send 2 of 4' })).toBeFocused();
  await page.keyboard.press('Enter'); // pressed twice by accident
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ options: ['A', 'B'], note: 'After the release' }]);
});

test('Return in the field of a part: takes the words for it, and at the end goes to the button', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  await page.keyboard.press('n');
  await page.keyboard.type('A question');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'How long should it be?' }),
  ).toBeFocused();
  await page.waitForTimeout(800);
  await page.keyboard.press('a');
  await page.keyboard.press('a');
  const all = page.getByRole('button', { name: 'Send all 3 answers' });
  await expect(all).toBeFocused();
  await page.keyboard.press('n');
  await page.keyboard.type('Thanks');
  await page.keyboard.press('Enter');
  await expect(all).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([
      {
        note: 'Thanks',
        parts: [
          { option: null, note: 'A question' },
          { option: 'A' },
          { option: 'A' },
        ],
      },
    ]);
});

test('a note for an answer: the field says that Return leaves the answer out, and Esc keeps both', async ({
  page,
}) => {
  await open(page, 'inbox');
  const hint = page
    .locator('[data-field]')
    .getByText('to the answers')
    .and(page.locator('[data-where]'));
  await expect(hint).toHaveCount(0);
  await page.keyboard.press('n');
  await page.keyboard.type('but smaller');
  await expect(hint).toBeVisible();
  await expect(page.locator('#note')).toHaveAccessibleDescription(
    /Return: Send as my own answer\. .*Escape goes to the answers\.$/,
  );
  await page.keyboard.press('Escape');
  await expect(hint).toBeHidden();
  await page.keyboard.press('b');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'B', note: 'but smaller' }]);
});

test('who expected a new line and writes on after Return answers nothing with it', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.keyboard.press('n');
  await page.keyboard.type('None.');
  await page.keyboard.press('Enter');
  await page.keyboard.type('xyc xyc xyc xyc', { delay: 80 });
  await expect(title(page)).toHaveText('Merge the date picker fix?');
  expect(await sent(page)).toMatchObject([{ number: 42, note: 'None.' }]);
});

test('in the field: pasted lines send nothing, nor does a held Return or the one that confirms a word in WebKit', async ({
  page,
}) => {
  await goTo(page, 'kinds', 5);
  await page.keyboard.insertText('One\n\nTwo');
  const kept = await page.evaluate(() => {
    const down = (init: KeyboardEventInit) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
          ...init,
        }),
      );
    return [
      down({ keyCode: 229 } as KeyboardEventInit),
      down({ repeat: true }),
    ];
  });
  expect(kept).toEqual([true, false]); // the first one belongs to the input method
  await expect(page.locator('#note')).toHaveValue('One\n\nTwo');
  expect(await sent(page)).toEqual([]);
});

test("Return right after the question changed by itself doesn't send yet, and nothing gets lost", async ({
  page,
}) => {
  await goTo(page, 'kinds', 5);
  await page.keyboard.type('Yes');
  await update(page, 43, 'Shorter.');
  await page.keyboard.press('Enter');
  await expect(page.locator('#note')).toHaveValue('Yes');
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ number: 43, note: 'Yes' }]);
});
