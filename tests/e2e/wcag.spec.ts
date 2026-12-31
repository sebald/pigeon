import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import type { Scene } from '../../src/demo';
import { oneAtATime, open, still, toasts } from './helpers';

const looks: {
  name: string;
  scene: Scene;
  more?: string;
  act?: (page: Page) => Promise<void>;
  /** Keys and words are cut off on purpose, note.spec.ts looks at the rest. */ clips?: true;
}[] = [
  { name: 'inbox', scene: 'inbox' },
  { name: 'wide', scene: 'wide' },
  { name: 'three wide pictures', scene: 'three' },
  { name: 'own words about a picture', scene: 'media' },
  {
    name: 'focus on the button for the pictures',
    scene: 'wide',
    act: page => page.locator('main [data-opener]').focus(),
  },
  { name: 'pull-request', scene: 'pull-request' },
  { name: 'thread', scene: 'thread' },
  {
    name: 'earlier answers',
    scene: 'thread',
    act: page =>
      page.getByRole('button', { name: '4 earlier answers' }).click(),
  },
  {
    name: 'many earlier answers',
    scene: 'earlier',
    act: page =>
      page.getByRole('button', { name: '12 earlier answers' }).click(),
  },
  ...[
    'pictures',
    'parts',
    'a text',
    'several',
    'a video',
    'texts to choose from',
  ].map((name, i) => ({
    name: `an earlier answer: ${name}`,
    scene: 'earlier' as const,
    act: async (page: Page) => {
      await page.keyboard.press('Meta+ArrowDown');
      await page.getByRole('button', { name: '6 earlier answers' }).click();
      const line = page
        .getByRole('list', { name: 'All answers, the latest first' })
        .locator(':scope > li')
        .nth(i + 1)
        .getByRole('button')
        .first();
      if ((await line.getAttribute('aria-expanded')) === 'false')
        await line.click();
    },
  })),
  {
    name: 'updated',
    scene: 'updated',
    act: page =>
      page
        .getByRole('heading', { name: 'Changed just now', exact: true })
        .waitFor(),
  },
  { name: 'not-picked-up', scene: 'not-picked-up' },
  { name: 'answered', scene: 'answered' },
  { name: 'empty', scene: 'empty' },
  { name: "empty, Claude isn't connected", scene: 'empty', more: '&claude' },
  {
    name: 'empty, Codex setup',
    scene: 'empty',
    more: '&claude',
    act: page => page.getByRole('checkbox', { name: 'Codex' }).click(),
  },
  {
    name: 'empty, something is in the way',
    scene: 'empty',
    more: '&claude&link=other',
  },
  { name: 'many', scene: 'many' },
  {
    name: 'toasts',
    scene: 'inbox',
    act: async page => {
      await page.keyboard.press('Meta+Enter');
      await still(page);
      await page.keyboard.press('x');
      await toasts(page).nth(1).waitFor();
    },
  },
  {
    name: 'toasts, fanned out',
    scene: 'inbox',
    act: async page => {
      for (const key of ['b', 'x', 'a']) {
        await page.keyboard.press(key);
        await still(page);
      }
      await toasts(page).first().getByRole('button', { name: 'Undo' }).focus();
    },
  },
  {
    name: 'closing a toast',
    scene: 'inbox',
    act: async page => {
      await page.keyboard.press('b');
      await still(page);
      await toasts(page).hover();
    },
  },
  ...['words', 'several', 'text', 'only you', 'parts', 'own words'].map(
    (name, i) => ({
      name: `kind: ${name}`,
      scene: 'kinds' as const,
      act: async (page: Page) => {
        for (let n = 0; n < i; n++) await page.keyboard.press('Meta+ArrowDown');
      },
    }),
  ),
  {
    name: 'highlighted recommendation',
    scene: 'kinds',
    act: async page => {
      await page.keyboard.press('Meta+,');
      await page
        .getByRole('switch', { name: 'Highlight the recommendation' })
        .click();
      await page.keyboard.press('Escape');
      for (let n = 0; n < 4; n++) await page.keyboard.press('Meta+ArrowDown');
    },
  },
  {
    name: 'parts, all answered',
    scene: 'kinds',
    act: async page => {
      for (let n = 0; n < 4; n++) await page.keyboard.press('Meta+ArrowDown');
      for (let n = 0; n < 3; n++) await page.keyboard.press('Meta+Enter');
    },
  },
  {
    name: 'numbers',
    scene: 'many',
    act: async page => {
      await page.keyboard.down('Meta');
      await expect(page.locator('li .with-cmd').first()).toHaveCSS(
        'opacity',
        '1',
      );
    },
  },
  {
    name: 'an option made of words, pressed',
    scene: 'kinds',
    act: async page => {
      await page.getByRole('button', { name: 'Beside the field' }).hover();
      await page.mouse.down();
    },
  },
  ...['long', 'short', 'five'].map((name, i) => ({
    name: `texts: ${name}`,
    scene: 'texts' as const,
    act: async (page: Page) => {
      for (let n = 0; n < i; n++) await page.keyboard.press('Meta+ArrowDown');
    },
  })),
  ...['long', 'short', 'five'].map((name, i) => ({
    name: `one text at a time: ${name}`,
    scene: 'texts' as const,
    act: async (page: Page) => {
      await oneAtATime(page);
      for (let n = 0; n < i; n++) await page.keyboard.press('Meta+ArrowDown');
    },
  })),
  ...['long', 'short', 'five', 'with all answers'].map((name, i) => ({
    name: `text in full size: ${name}`,
    scene: 'texts' as const,
    act: async (page: Page) => {
      for (let n = 0; n < i % 3; n++)
        await page.keyboard.press('Meta+ArrowDown');
      await page.keyboard.press('Space');
      await page
        .getByRole('dialog')
        .getByRole('region', { name: /^Text/ })
        .waitFor();
      if (i === 3)
        await page.getByRole('button', { name: 'All answers' }).click();
    },
  })),
  { name: 'video', scene: 'video' },
  { name: 'pictures and a video', scene: 'mixed' },
  ...['playing', 'paused'].map(name => ({
    name: `video in full size, ${name}`,
    scene: 'mixed' as const,
    act: async (page: Page) => {
      await page.keyboard.press('Space');
      await page
        .getByRole('dialog')
        .getByRole('slider', { name: 'Time' })
        .waitFor();
      if (name === 'paused') await page.keyboard.press('p');
    },
  })),
  { name: 'key sheet', scene: 'inbox', act: page => page.keyboard.press('?') },
  {
    name: 'settings',
    scene: 'inbox',
    act: page => page.keyboard.press('Meta+,'),
  },
  { name: 'update', scene: 'inbox', more: '&update' },
  {
    name: 'settings with an update',
    scene: 'inbox',
    more: '&update',
    act: page => page.keyboard.press('Meta+,'),
  },
  {
    name: 'settings, nothing set up for Claude',
    scene: 'inbox',
    more: '&claude',
    act: page => page.keyboard.press('Meta+,'),
  },
  {
    name: 'settings, blocked by the Mac',
    scene: 'inbox',
    more: '&blocked',
    act: page => page.keyboard.press('Meta+,'),
  },
  {
    name: 'settings, Antigravity connected',
    scene: 'inbox',
    act: async page => {
      await page.keyboard.press('Meta+,');
      const region = page.getByRole('region', { name: 'Antigravity sessions' });
      await region.getByRole('button', { name: 'Connect Antigravity' }).click();
      await region.getByRole('button', { name: 'Copy allow rules' }).waitFor();
    },
  },
  {
    name: 'restart',
    scene: 'inbox',
    more: '&update',
    act: async page => {
      await page.keyboard.press('b');
      await still(page);
      await page.getByRole('button', { name: 'Restart to update' }).click();
    },
  },
  {
    name: 'focused option',
    scene: 'wide',
    act: async page => {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
    },
  },
  ...(['pull-request', 'wide', 'kinds'] as const).map(scene => ({
    name: `something written, ${scene}`,
    scene,
    clips: true as const,
    act: async (page: Page) => {
      await page.locator('#note').focus();
      await page.keyboard.type('hm');
    },
  })),
  {
    name: 'confirmation',
    scene: 'pull-request',
    act: page => page.keyboard.press('Meta+Enter'),
  },
  {
    name: 'confirmation, refused',
    scene: 'pull-request',
    act: async page => {
      await page.keyboard.press('Meta+Enter');
      await page.keyboard.press('Meta+Enter');
    },
  },
  {
    name: 'full size',
    scene: 'wide',
    act: async page => {
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Zoom in' }).click();
    },
  },
  ...(['wide', 'many', 'loose'] as const).map(scene => ({
    name: `full size with all answers, ${scene === 'loose' ? 'several' : scene}`,
    scene,
    act: async (page: Page) => {
      if (scene === 'loose')
        await expect(page.getByRole('checkbox').first()).toBeVisible();
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'All answers' }).click();
    },
  })),
];

for (const { name, scene, more, act, clips } of looks) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name}, ${colorScheme}: axe finds nothing`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, scene, more);
      await act?.(page);
      await still(page);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        violations.map(v => `${v.id}: ${v.nodes.map(n => n.html).join('\n')}`),
      ).toEqual([]);
    });
  }

  if (clips) continue;
  for (const [size, width, height, text] of [
    ['320 px', 320, 640, 1],
    ['200 % text', 1440, 900, 2],
    ['200 % text, small window', 980, 720, 2],
  ] as const) {
    test(`${name}, ${size}: nothing is cut off, everything can be reached`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await open(page, scene, more);
      await page.addStyleTag({ content: `html { font-size: ${text * 100}% }` });
      await act?.(page);
      await still(page);
      expect(await cutOff(page)).toEqual([]);
    });
  }
}

/** Texts and buttons that stick out sideways, are clipped, or are smaller than 24 px. */
function cutOff(page: Page) {
  return page.evaluate(async () => {
    await new Promise(done =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    const wrong: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > innerWidth)
      wrong.push(`page is ${root.scrollWidth} px wide`);
    const scope =
      document.querySelector('[role="dialog"], [role="alertdialog"]') ??
      document.body;
    for (const element of scope.querySelectorAll<HTMLElement>(
      'button, [role=radio], [role=switch], [role=checkbox], p, h1, h2, dt, dd, li, textarea, output, figcaption, b, span',
    )) {
      if (element.closest('.sr-only') || element.offsetWidth === 0) continue;
      const box = element.getBoundingClientRect();
      const about = `${element.tagName} "${(element.textContent ?? '').slice(0, 40)}"`;
      if (box.left < -1 || box.right > innerWidth + 1)
        wrong.push(
          `${about} sticks out: ${Math.round(box.left)} to ${Math.round(box.right)}`,
        );
      if (
        element.scrollWidth > element.clientWidth + 1 &&
        element.clientWidth > 0 &&
        getComputedStyle(element).overflowX !== 'visible'
      ) {
        wrong.push(`${about} is clipped`);
      }
      if (
        element.matches('button, [role=radio], [role=switch]') &&
        (box.width < 24 || box.height < 24)
      )
        wrong.push(`${about} is ${box.width} by ${box.height}`);

      // Whatever is outside of the window has to be in something that scrolls.
      if (box.bottom > innerHeight + 1 || box.top < -1) {
        const dialog = scope === document.body ? null : scope;
        let parent: HTMLElement | null = element.parentElement;
        // One that has nothing to scroll right now cuts nothing off, then it is up to the one around it.
        while (
          parent &&
          !(
            /auto|scroll/.test(getComputedStyle(parent).overflowY) &&
            parent.scrollHeight > parent.clientHeight
          )
        )
          parent = parent === dialog ? null : parent.parentElement;
        // The page behind a dialog may scroll, that shows nothing more of the dialog.
        if (!parent && (dialog || root.scrollHeight <= root.clientHeight))
          wrong.push(`${about} can't be scrolled to`);
      }
    }
    // The fade has no content and lies on top on purpose.
    // What stays at the top while the rest scrolls below it does so too.
    const parts = [...document.querySelectorAll('main > :not(.edge)')]
      .filter(part => getComputedStyle(part).position !== 'sticky')
      .map(part => part.getBoundingClientRect());
    parts.forEach((part, i) => {
      if (i > 0 && part.top < parts[i - 1]!.bottom - 1)
        wrong.push(`part ${i + 1} of the question lies on the one before`);
    });
    return wrong;
  });
}
