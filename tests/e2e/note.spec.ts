/** With something written, every button that sends says whether the note goes along. See DESIGN.md, "The note says where it goes". */
import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { capsOf, oneAtATime, open, sent, still, title } from './helpers';

const main = (page: Page) => page.getByRole('main');
const answer = (page: Page, name: string) =>
  main(page).getByRole('button', { name, exact: true });
const write = async (page: Page, words: string) => {
  await page.locator('#note').focus();
  await page.keyboard.type(words);
  await still(page);
};
async function goTo(page: Page, scene: Scene, at?: number) {
  await open(page, scene);
  if (at) await page.keyboard.press(`Meta+${at}`);
}
/** What one sees on every answer: its words, "+ note", or the sign on the corner. */
const looks = (
  page: Page,
  all = 'main [data-option] :is(.keyed, button[data-stop])',
) =>
  page.locator(all).evaluateAll(places =>
    places
      .filter(
        place =>
          !place.parentElement!.closest('.keyed') &&
          place.querySelector('.note-sign'),
      )
      .map(place => {
        const seen = (what: Element, part?: string) => {
          const style = getComputedStyle(what, part);
          return style.visibility === 'visible' && Number(style.opacity) > 0.99;
        };
        const words = place.querySelector('.plus-note');
        return (
          words ? seen(words) : seen(place.querySelector('button')!, '::after')
        )
          ? 'words'
          : seen(place.querySelector('.note-sign')!)
            ? 'sign'
            : 'nothing';
      }),
  );

test('an answer says that the note goes along as long as something is written, not only spaces, also after leaving the field', async ({
  page,
}) => {
  await open(page, 'inbox');
  expect(await looks(page)).toEqual(['nothing', 'nothing', 'nothing']);
  await expect(answer(page, 'Use B')).toBeVisible();
  await write(page, '  ');
  expect(await looks(page)).toEqual(['nothing', 'nothing', 'nothing']);
  await write(page, 'but smaller');
  expect(await looks(page)).toEqual(['words', 'words', 'words']);
  await expect(answer(page, 'Use B, with your note')).toBeVisible();
  await page.keyboard.press('Escape');
  await still(page);
  expect(await looks(page)).toEqual(['words', 'words', 'words']);
  await page.locator('#note').fill('');
  await still(page);
  expect(await looks(page)).toEqual(['nothing', 'nothing', 'nothing']);
});

test('the line above the field is always there and belongs to what the field says', async ({
  page,
}) => {
  await open(page, 'inbox');
  const line = page.getByText(
    'Goes along with your answer, or send it on its own.',
    { exact: true },
  );
  await expect(line).toBeVisible();
  await write(page, 'hm');
  await expect(line).toBeVisible();
  await expect(page.locator('#note')).toHaveAccessibleDescription(
    'Goes along with your answer, or send it on its own. Return: Send as my own answer. Shift Return makes a new line. Command Return: Use B, with your note. Escape goes to the answers.',
  );
});

test('Cmd + Return in the field takes the recommended answer with the note, and it shows that key', async ({
  page,
}) => {
  await open(page, 'inbox');
  await page.locator('#note').focus();
  await page.keyboard.press('Meta+Enter');
  await page.keyboard.type('  ');
  await page.keyboard.press('Meta+Enter');
  expect(await sent(page)).toEqual([]);
  expect(await capsOf(answer(page, 'Use B'))).toEqual([]);
  await write(page, 'but smaller');
  expect(await capsOf(answer(page, 'Use B, with your note'))).toEqual(['⌘↵']);
  expect(await capsOf(answer(page, 'Use A, with your note'))).toEqual([]);
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ number: 42, option: 'B', note: 'but smaller' }]);
});

test('Return in the field still sends only the words', async ({ page }) => {
  await open(page, 'inbox');
  await write(page, 'None of them');
  await expect(answer(page, 'Send as my own answer')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: null, note: 'None of them' }]);
});

test('with Return chosen the answer shows Cmd + Return while it goes along, and nothing lies on the next one', async ({
  page,
}) => {
  await open(page, 'pull-request', '&accept=return');
  await write(page, 'after lunch');
  expect(await capsOf(answer(page, 'Yes, merge it, with your note'))).toEqual([
    '⌘↵',
  ]);
  const boxes = await page
    .locator('main [data-answers] button')
    .evaluateAll(all =>
      all.map(one => one.getBoundingClientRect().toJSON() as DOMRect),
    );
  for (let i = 1; i < boxes.length; i++)
    expect(boxes[i]!.left - boxes[i - 1]!.right).toBeCloseTo(8, 0);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: null, note: 'after lunch' }]);
});

test('an answer that asks first: Cmd + Return in the field opens that, sends nothing, and the note is still there', async ({
  page,
}) => {
  await open(page, 'pull-request');
  await write(page, 'after lunch');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Meta+Enter');
  const dialog = page.getByRole('alertdialog');
  const yes = dialog.getByRole('button', {
    name: 'Yes, merge it, with your note',
  });
  await expect(yes).toContainText('Yes, merge it + note');
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#note')).toHaveValue('after lunch');
  await expect(page.locator('#note')).toBeFocused();
  await page.keyboard.press('Meta+Enter');
  await page.keyboard.press('Meta+Shift+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'yes', note: 'after lunch' }]);
});

test('nothing is recommended: Cmd + Return in the field sends nothing and goes to the first answer', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  await expect(title(page)).toContainText('Please sign in');
  await write(page, 'in Safari');
  await page.keyboard.press('Meta+Enter');
  await expect(
    answer(page, "Done, I'm signed in, with your note"),
  ).toBeFocused();
  expect(await sent(page)).toEqual([]);
});

test('a text to check: the words alone are a change', async ({ page }) => {
  await goTo(page, 'kinds', 3);
  await expect(
    page.getByText('Goes along with your answer, or send it as a change.', {
      exact: true,
    }),
  ).toBeVisible();
  await write(page, 'say thanks');
  await expect(answer(page, 'Send as a change')).toBeVisible();
  expect(await looks(page)).toEqual(['words', 'words', 'words']);
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'yes', note: 'say thanks' }]);
});

test('one text at a time: Cmd + Return in the field takes the one that one sees', async ({
  page,
}) => {
  await open(page, 'texts');
  await oneAtATime(page);
  await main(page).getByRole('button', { name: /^C\b/ }).click();
  await write(page, 'Without the link');
  await expect(page.locator('#note')).toHaveAccessibleDescription(
    /Command Return: Go on with C, with your note\./,
  );
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'C', note: 'Without the link' }]);
});

test('several answers: a tick takes nothing along, the button that sends them does', async ({
  page,
}) => {
  await goTo(page, 'kinds', 2);
  await expect(
    page.getByText('Goes along with your answers.', { exact: true }),
  ).toBeVisible();
  await write(page, 'the rest can wait');
  await expect(page.getByRole('checkbox', { name: /your note/ })).toHaveCount(
    0,
  );
  expect(
    await looks(page, 'main [data-footer] .keyed:has([data-send])'),
  ).toEqual(['words']);
  const send = answer(page, 'Send 2 of 4, with your note');
  expect(await capsOf(send)).toEqual(['⌘↵']);
  await page.keyboard.press('Enter');
  await expect(send).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800); // the rest of a sentence isn't a key
  await page.keyboard.press('a');
  await page.keyboard.press('b');
  await expect(answer(page, 'None of them, with your note')).toBeVisible();
  await page.keyboard.press('n');
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ options: [], note: 'the rest can wait' }]);
});

test('parts: the note goes along with the open one, and at the end with all of them', async ({
  page,
}) => {
  await goTo(page, 'kinds', 5);
  await expect(
    page.getByText('Goes along with your answer, or take it on its own.', {
      exact: true,
    }),
  ).toBeVisible();
  await write(page, 'but shorter');
  await expect(answer(page, 'Take as my own answer')).toBeVisible();
  await expect(
    main(page).getByRole('button', { name: /The problem ?, with your note/ }),
  ).toBeVisible();
  // The other parts, which are closed, say nothing of it.
  expect(await page.locator('main [data-part] [data-noted]').count()).toBe(2);
  await page.keyboard.press('Meta+Enter');
  await expect(
    page.getByRole('heading', { name: 'How long should it be?' }),
  ).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('a');
  await page.keyboard.press('a');
  await expect(
    page.getByText('Goes along with your answers.', { exact: true }),
  ).toBeVisible();
  await write(page, 'no hurry');
  await page.keyboard.press('Enter');
  await expect(
    answer(page, 'Send all 3 answers, with your note'),
  ).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([
      {
        note: 'no hurry',
        parts: [
          { option: 'A', note: 'but shorter' },
          { option: 'A', note: null },
          { option: 'A', note: null },
        ],
      },
    ]);
});

test('in full size the answers say it too, and take it along', async ({
  page,
}) => {
  await open(page, 'wide');
  await write(page, 'but darker');
  await page.keyboard.press('Meta+y');
  const full = page.getByRole('dialog');
  await expect(
    full.getByRole('button', { name: 'Use A, with your note' }),
  ).toBeVisible();
  await full.getByRole('button', { name: 'All answers' }).click();
  await still(page);
  expect(await looks(page, '[data-all-answers] button[data-stop]')).toEqual([
    'words',
    'words',
    'words',
    'words',
  ]);
  await full.getByRole('button', { name: /Use C ?, with your note/ }).click();
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'C', note: 'but darker' }]);
});

test('own words only: no line, and nothing to go along with', async ({
  page,
}) => {
  await goTo(page, 'kinds', 6);
  await expect(page.getByText(/^Goes along/)).toHaveCount(0);
  await page.keyboard.type('Yes');
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: null, note: 'Yes' }]);
});

/** Every answer is held down at its right end, where it would get away first, and one of them is really clicked. */
for (const [scene, at, widths, option] of [
  ['pull-request', 0, [640, 700, 1000, 1200], 'show'],
  ['inbox', 0, [560, 680, 840, 880], 'today'],
  ['many', 0, [800, 1000, 1600], 'show'],
  ['kinds', 4, [680, 800], 'no'],
  ['kinds', 3, [640, 1000], 'no'],
] as const) {
  for (const width of widths)
    test(`with something written, nothing in the line moves while an answer is held down: ${scene} ${at || ''}, ${width}`, async ({
      page,
    }) => {
      const place = (id: string) =>
        page.locator(`main [data-option="${id}"] .keyed > button`);
      const look = () =>
        page.locator('main .keyed:not(.keyed-in-field)').evaluateAll(all =>
          all.map(one => {
            const box = one.querySelector('button')!.getBoundingClientRect();
            const seen = (what: string) =>
              Number(
                getComputedStyle(one.querySelector(what)!).opacity,
              ).toFixed(1);
            // Pressed it gets a bit smaller, but its middle stays.
            return {
              middle: Math.round((box.left + box.right) / 2),
              words: seen('.plus-note'),
              sign: seen('.note-sign'),
            };
          }),
        );
      /** The end of the button, seen as wide as it is while nobody presses it. */
      const hold = async (id: string) => {
        await place(id).scrollIntoViewIfNeeded();
        const { right, y } = await place(id).evaluate(one => {
          const box = one.getBoundingClientRect();
          return { right: box.right, y: box.top + box.height / 2 };
        });
        await page.mouse.move(right - 5, y);
        const before = await look();
        await page.mouse.down();
        await page.waitForTimeout(250);
        expect(await look(), id).toEqual(before);
      };
      await page.setViewportSize({ width, height: 900 });
      await goTo(page, scene, at);
      await page.waitForTimeout(800); // for one that Pigeon opened itself
      await write(page, 'hm');
      const ids = await page
        .locator('main [data-option]:has(.keyed)')
        .evaluateAll(all =>
          all.map(one => (one as HTMLElement).dataset.option!),
        );
      for (const id of ids) {
        await hold(id);
        await page.mouse.move(2, 2);
        await page.mouse.up();
        await page.locator('#note').focus();
        await still(page);
      }
      await hold(option);
      await page.mouse.up();
      await expect
        .poll(() => sent(page))
        .toMatchObject([{ option, note: 'hm' }]);
    });
}

/** After a picture is dragged, WebKit says neither pointerup nor pointercancel. */
const withoutEnd = (page: Page) =>
  page.addInitScript(() => {
    for (const end of ['pointerup', 'pointercancel'])
      window.addEventListener(
        end,
        event => event.stopImmediatePropagation(),
        true,
      );
  });
const pressed = (page: Page) => page.locator(':root[data-still-typing]');

for (const words of ['', 'hm']) {
  test(`a press that never ends: the key of Cmd + Return is on the answer that is sent${words && ', with a note'}`, async ({
    page,
  }) => {
    await withoutEnd(page);
    await goTo(page, 'inbox');
    if (words) await write(page, words);
    await page.locator('main [data-shot]').nth(1).hover();
    await page.mouse.down();
    await page.locator('main [data-shot]').nth(1).focus();
    await page.keyboard.press('ArrowLeft');
    const now = answer(
      page,
      words ? "Keep today's, with your note" : "Keep today's",
    );
    await expect(
      page.locator('main [data-option=today] [data-shot]'),
    ).toBeFocused();
    await expect.poll(() => capsOf(now)).toEqual(['⌘↵']);
    await page.keyboard.press('Meta+Enter');
    await expect.poll(() => sent(page)).toMatchObject([{ option: 'today' }]);
  });
}

test('a press is over with a drag, and at the latest when the pointer moves without a button', async ({
  page,
}) => {
  await withoutEnd(page);
  await goTo(page, 'inbox');
  const press = async () => {
    await write(page, 'hm');
    await page.locator('main [data-shot]').nth(1).hover();
    await page.mouse.down();
    await expect(pressed(page)).toBeAttached();
  };
  await press();
  await page.locator('main [data-shot]').nth(1).dispatchEvent('dragstart');
  await expect(pressed(page)).not.toBeAttached();
  await page.mouse.up();
  await page.keyboard.press('Escape');
  if (await page.locator('.full').isVisible())
    await page.keyboard.press('Escape');
  await expect(page.locator('.full')).not.toBeAttached();

  await press();
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent('pointermove', { buttons: 1 })),
  );
  await expect(pressed(page)).toBeAttached();
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent('pointermove', { buttons: 0 })),
  );
  await expect(pressed(page)).not.toBeAttached();
});

for (const [what, key] of [
  ['the first letter', 'h'],
  ['the last one was deleted', 'Backspace'],
] as const) {
  test(`an answer stays under the pointer right after ${what}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    for (const wait of [20, 60, 110]) {
      await goTo(page, 'pull-request');
      if (key === 'Backspace') await write(page, 'h');
      else await page.locator('#note').focus();
      await still(page);
      const button = page.locator('main [data-option=no] .keyed > button');
      const middle = () =>
        button.evaluate(one => {
          const { left, right } = one.getBoundingClientRect();
          return (left + right) / 2;
        });
      const { y, height } = (await button.boundingBox())!;
      await page.keyboard.press(key);
      await page.waitForTimeout(wait);
      await page.mouse.move(await middle(), y + height / 2);
      await page.mouse.down();
      const before = await middle();
      await page.waitForTimeout(250);
      expect(Math.abs((await middle()) - before), `${wait} ms`).toBeLessThan(1);
      await page.mouse.up();
      await expect.poll(() => sent(page)).toMatchObject([{ option: 'no' }]);
    }
  });
}

test('nothing is recommended: Cmd + Return twice only goes to the first answer, a later one takes it', async ({
  page,
}) => {
  await goTo(page, 'kinds', 4);
  await write(page, 'Safari asks for a code');
  await page.keyboard.press('Meta+Enter');
  const first = answer(page, "Done, I'm signed in, with your note");
  await expect(first).toBeFocused();
  await page.waitForTimeout(300);
  await page.keyboard.press('Meta+Enter');
  await page.waitForTimeout(150);
  expect(await sent(page)).toEqual([]);
  await expect(first).toBeFocused();
  await page.waitForTimeout(800);
  await page.keyboard.press('Meta+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([{ option: 'done', note: 'Safari asks for a code' }]);
});

for (const [scene, at, width, form] of [
  ['loose', 3, 480, 'sign'],
  ['loose', 3, 520, 'sign'],
  ['loose', 3, 880, 'sign'],
  ['loose', 3, 1000, 'words'],
  ['loose', 3, 1440, 'words'],
  ['media', 2, 480, 'words'],
  ['media', 2, 840, 'sign'],
  ['media', 2, 900, 'sign'],
  ['media', 2, 1200, 'words'],
  ['wide', 2, 480, 'words'],
  ['wide', 2, 1200, 'words'],
] as const) {
  test(`full size is laid out the same with a note: ${scene}, ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const look = async (words: string, more: string) => {
      await open(page, scene, more);
      await page.keyboard.press(`Meta+${at}`);
      if (words) await write(page, words);
      await page.keyboard.press('Meta+y');
      await expect(page.locator('.full .keyed').first()).toBeAttached();
      await page.waitForTimeout(400);
      await still(page);
      if (words)
        for (const seen of await looks(
          page,
          '.full .keyed:not([aria-hidden] *)',
        ))
          expect(more ? ['words', 'sign'] : [form]).toContain(seen); // Return is a shorter key, so more fits
      return page.locator('.full').evaluate(full => ({
        picture: full
          .querySelector('img, video')!
          .getBoundingClientRect()
          .toJSON() as DOMRect,
        lines: [...full.querySelectorAll('[role=group], .keyed > button')].map(
          one =>
            [
              one.getBoundingClientRect().top,
              one.getBoundingClientRect().height,
            ].map(Math.round),
        ),
        inside: [...full.querySelectorAll('.keyed > button')].every(
          one =>
            one.getBoundingClientRect().right <= innerWidth &&
            one.getBoundingClientRect().left >= 0,
        ),
      }));
    };
    for (const more of ['', '&accept=return'])
      expect(await look('NN', more), more).toEqual(await look('', more));
  });
}

test('full size never tries the words on: the picture could be measured in between', async ({
  page,
}) => {
  await page.setViewportSize({ width: 840, height: 800 });
  await open(page, 'media');
  await page.keyboard.press('Meta+3');
  await write(page, 'NN');
  await page.keyboard.press('Meta+y');
  await expect(
    page.locator('.full .keyed[data-fits=always]').first(),
  ).toBeAttached();
  await still(page);
  const tried = await page.evaluate(async () => {
    const all: (string | null)[] = [];
    const observer = new MutationObserver(changes =>
      all.push(...changes.map(({ oldValue }) => oldValue)),
    );
    observer.observe(document.querySelector('.full')!, {
      subtree: true,
      attributeFilter: ['data-fits'],
      attributeOldValue: true,
    });
    // The title gets another size, so everything is looked at again.
    document.querySelector<HTMLElement>('[data-full-title]')!.style.height =
      '30px';
    await new Promise(done => setTimeout(done, 300));
    return all;
  });
  expect(tried).not.toContain('never');
});

test('full size keeps the picture where it belongs, also if the bar was lower for a moment', async ({
  page,
}) => {
  // As in WebKit: something else in the same round of sizes changes the bar, and it is back before anyone hears of it.
  await page.addInitScript(() => {
    const Real = window.ResizeObserver;
    window.ResizeObserver = class extends Real {
      constructor(tell: ResizeObserverCallback) {
        super((entries, observer) => {
          const bar = document.querySelector<HTMLElement>('[data-full-bar]');
          const area = document.querySelector('.full .touch-none');
          const now = bar && entries.some(({ target }) => target === area);
          if (now) bar.style.height = '58px';
          tell(entries, observer);
          if (now) bar.style.height = '';
        });
      }
    };
  });
  await page.setViewportSize({ width: 840, height: 800 });
  await open(page, 'media');
  await page.keyboard.press('Meta+3');
  await write(page, 'NN');
  await page.keyboard.press('Meta+y');
  await expect(
    page.locator('.full .touch-none:not([data-flying])'),
  ).toBeVisible();
  await page.waitForTimeout(400);
  const off = await page.locator('.full').evaluate(full => {
    const [area, video] = ['.touch-none', 'video'].map(what =>
      full.querySelector(what)!.getBoundingClientRect(),
    );
    return Math.abs(area!.top + area!.bottom - video!.top - video!.bottom);
  });
  expect(off).toBeLessThan(3);
});

test('full size makes room for another group of buttons, and for another key on the answers', async ({
  page,
}) => {
  // One line that is just wide enough with the words: every other thing in it needs their room.
  await open(page, 'loose');
  await page.keyboard.press('Meta+3');
  await write(page, 'NN');
  await page.keyboard.press('Meta+y');
  const all = '.full [data-full-answers] .keyed';
  for (const [where, from] of [
    ['[data-full-bar]', 1440],
    ['[data-full-answers]', 800],
  ] as const) {
    // From 800 on the answers have a line of their own.
    let width: number = from;
    for (
      await page.setViewportSize({ width, height: 800 });
      width > 400;
      width -= 10
    ) {
      await page.setViewportSize({ width: width - 10, height: 800 });
      await page.waitForTimeout(60);
      if ((await looks(page, all)).includes('sign')) break;
    }
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => looks(page, all))
      .toEqual(['words', 'words', 'words']);
    const add = (there: boolean) =>
      page.evaluate(
        ([where, there]) => {
          document.querySelector('#more')?.remove();
          if (!there) return;
          const more = Object.assign(document.createElement('div'), {
            id: 'more',
            role: 'group',
          });
          more.style.cssText = 'width: 40px; height: 36px; flex: none';
          document.querySelector(where as string)!.prepend(more);
        },
        [where, there] as const,
      );
    await add(true);
    await expect
      .poll(() => looks(page, all), where)
      .toEqual(['sign', 'sign', 'sign']);
    await add(false);
    await expect
      .poll(() => looks(page, all), where)
      .toEqual(['words', 'words', 'words']);
  }
});

test('full size shows the key that works there, also with a note', async ({
  page,
}) => {
  await open(page, 'loose', '&accept=return');
  await page.keyboard.press('Meta+3');
  await write(page, 'NN');
  await page.keyboard.press('Meta+y');
  const button = page
    .locator('.full')
    .getByRole('button', { name: 'Yes, publish it, with your note' });
  await expect.poll(() => capsOf(button)).toEqual(['↵']);
});

test('a row without room for the words shows the sign', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await goTo(page, 'kinds', 1);
  const words = page.locator('main [data-stop] > span > span > [data-words]');
  await expect(words).toHaveCount(3);
  // A last line that is nearly full, whatever the font.
  await words.first().evaluate(one => {
    const text = one.firstChild as Text;
    const range = document.createRange();
    const end = () => {
      range.selectNodeContents(text);
      return [...range.getClientRects()].at(-1)!.right;
    };
    while (one.getBoundingClientRect().right - end() > 25) text.data += 'i';
  });
  const height = await words
    .first()
    .evaluate(one => one.closest('button')!.offsetHeight);
  await write(page, 'hm');
  const forms = await looks(page, 'main button[data-stop]');
  expect(forms[0]).toBe('sign');
  expect(forms).toContain('words');
  const sign = (await page
    .locator('main button[data-stop] > .note-sign')
    .first()
    .boundingBox())!;
  expect(sign.x + sign.width).toBeLessThanOrEqual(320);
  expect(
    await words.first().evaluate(one => one.closest('button')!.offsetHeight),
  ).toBe(height);
});

/** The field gets narrower for the button beside it, as before. Everything else stays. */
const PLACES =
  'main :is([data-shot], figcaption p, [data-page], [data-footer], [data-answers], [data-words], [data-caption] p, [data-reading])';
for (const [scene, at, width] of [
  ['inbox', 0, 1200],
  ['wide', 0, 1440],
  ['three', 0, 1440],
  ['many', 0, 900],
  ['many', 0, 320],
  ['pull-request', 0, 1200],
  ['pull-request', 0, 1000],
  ['pull-request', 0, 900],
  ['pull-request', 0, 560],
  ['pull-request', 0, 320],
  ['texts', 0, 1000],
  ['kinds', 1, 320],
  ['kinds', 5, 400],
  ['kinds', 2, 320],
] as const) {
  test(`writing moves nothing: ${scene} ${at || ''}, ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await goTo(page, scene, at);
    await page.locator('#note').focus();
    await still(page);
    const look = () =>
      page.evaluate(
        places => ({
          rest: [...document.querySelectorAll(places)].map(one => {
            const { x, y, width, height } = one.getBoundingClientRect();
            return [x, y, width, height].map(Math.round);
          }),
          // The lines of the answers and of the field.
          lines: [
            ...document.querySelectorAll(
              'main :is([data-option] button, [data-field], [data-send])',
            ),
          ].map(one =>
            [
              one.getBoundingClientRect().top,
              one.getBoundingClientRect().bottom,
            ].map(Math.round),
          ),
        }),
        PLACES,
      );
    const before = await look();
    // In every frame on the way too.
    await page.evaluate(places => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      const step = () => {
        seen.add(
          [...document.querySelectorAll(places)]
            .map(one => Math.round(one.getBoundingClientRect().top))
            .join(),
        );
        requestAnimationFrame(step);
      };
      step();
    }, PLACES);
    await page.keyboard.type('hm');
    await page.waitForTimeout(300);
    await still(page);
    expect(await look()).toEqual(before);
    expect(
      await page.evaluate(
        () => (window as unknown as { seen: Set<string> }).seen.size,
      ),
    ).toBe(1);
    const said = await looks(
      page,
      scene === 'kinds' && at === 2
        ? 'main .keyed:has([data-send])'
        : 'main [data-option]:not([inert] *) :is(.keyed, button[data-stop]:not([data-shot]))',
    );
    expect(said.length).toBeGreaterThan(0);
    expect(said).not.toContain('nothing');
    // Where there is plenty of room it is never only the sign.
    if (width >= 1200) expect(said).not.toContain('sign');
    // Inside of the window, and not on top of each other.
    const wrong = await page
      .locator('main [data-answers] button')
      .evaluateAll(all => {
        const boxes = all.map(one => one.getBoundingClientRect());
        return boxes.filter(
          (box, i) =>
            box.right > innerWidth ||
            boxes.some(
              (other, j) =>
                j > i && other.top === box.top && other.left < box.right + 7,
            ),
        );
      });
    expect(wrong).toEqual([]);
    // Nor over the words beside a button.
    const over = await page.locator('main figcaption').evaluateAll(all =>
      all.some(caption => {
        const button = caption.querySelector('button')!.getBoundingClientRect();
        return [...caption.querySelectorAll('b, span.text-recommend')].some(
          words => {
            const box = words.getBoundingClientRect();
            return (
              box.right > button.left &&
              box.left < button.right &&
              box.bottom > button.top &&
              box.top < button.bottom
            );
          },
        );
      }),
    );
    expect(over).toBe(false);
    // Not with Esc: in one column that scrolls up to the title.
    await page.locator('#note').blur();
    await page.waitForTimeout(300);
    await still(page);
    expect((await look()).rest).toEqual(before.rest);
  });
}

/** In every frame, not only before and after: a line that breaks at another word for a moment throws the buttons about. */
for (const [width, scene] of [
  [840, 'pull-request'],
  [640, 'pull-request'],
  [560, 'inbox'],
  [1200, 'many'],
] as const) {
  test(`no answer changes its line while "+ note" comes or goes: ${scene}, ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, scene);
    await page.locator('#note').focus();
    await still(page);
    for (const key of ['h', 'Backspace']) {
      const tops = page.evaluate(async () => {
        const seen = new Set<string>();
        for (const end = performance.now() + 500; performance.now() < end;) {
          const places = [
            ...document.querySelectorAll('main .keyed:not(.keyed-in-field)'),
          ].map(place => Math.round(place.getBoundingClientRect().top));
          seen.add(places.join(' '));
          await new Promise(requestAnimationFrame);
        }
        return [...seen];
      });
      await page.keyboard.press(key);
      expect(await tops, key).toHaveLength(1);
    }
  });
}

test('conditional merge goes only with the confirmed answer', async ({
  page,
}) => {
  await open(page, 'pull-request');
  await write(page, 'Use squash.');
  await page.keyboard.press('Meta+Enter');
  const box = page.getByRole('checkbox', { name: /Merge only if CI passes/ });
  await expect(box).not.toBeChecked();
  await page.keyboard.press('Shift+Tab');
  await expect(box).toBeFocused();
  await page.keyboard.press('Space');
  await expect(box).toBeChecked();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press('Meta+Shift+Enter');
  await expect
    .poll(() => sent(page))
    .toMatchObject([
      {
        option: 'yes',
        note: expect.stringMatching(
          /^Use squash\.\nWait for CI\. Merge this PR without asking again only if CI passes/,
        ),
      },
    ]);
  await page.keyboard.press('Meta+z');
  await expect(page.locator('#note')).toHaveValue('Use squash.');
  await page.keyboard.press('Meta+Enter');
  await expect(box).not.toBeChecked();
  await box.click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Meta+Enter');
  await expect(box).not.toBeChecked();
});

// 480 px at 200 % leaves 240 px. From 320 px on there is room beside the button.
for (const [width, below] of [
  [240, true],
  [300, true],
  [320, false],
  [480, false],
] as const) {
  test(`there is room to read what one writes, ${width} px: the button is ${below ? 'below' : 'beside'} the field`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 480 });
    await open(page, 'pull-request');
    const field = page.locator('[data-note] [data-field]');
    const empty = (await field.boundingBox())!;
    await write(page, 'The brown one, but a bit smaller');
    const now = (await field.boundingBox())!;
    const send = (await answer(page, 'Send as my own answer').boundingBox())!;
    expect(send.y >= now.y + now.height).toBe(below);
    expect(now.width === empty.width).toBe(below);
    expect(Math.round(send.x + send.width)).toBe(
      Math.round(empty.x + empty.width),
    );
    expect((await page.locator('#note').boundingBox())!.width).toBeGreaterThan(
      70,
    );
  });
}
