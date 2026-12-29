import { expect, type Locator, type Page } from '@playwright/test';

import type { Demo, Scene } from '../../src/demo';

export async function open(page: Page, scene: Scene, more = '') {
  await page.goto(`/?scene=${scene}${more}`);
  await expect(title(page)).toBeVisible();
  // Also those that are only needed later: a font that comes late changes how wide things are.
  await page.evaluate(() =>
    Promise.all([...document.fonts].map(font => font.load())).then(
      () => undefined,
    ),
  );
}

/** Of a question that can only be answered with words. It has the focus from the start. */
export const field = (page: Page) => page.locator('#note[data-only]');
export const title = (page: Page) => page.locator('#title');
export const status = (page: Page) => page.getByRole('status').first();
export const toasts = (page: Page) =>
  page
    .getByRole('list', { name: 'Just now' })
    .locator('li:not([data-leaving])');
export const list = (page: Page) =>
  page.getByRole('navigation', { name: 'Questions' });

type Hooks = Window & { pigeon: Demo };
export const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as Hooks).pigeon.sent);
export const update = (
  page: Page,
  number: number,
  change: string,
  quiet = false,
) =>
  page.evaluate(
    ([n, text, q]) => (window as unknown as Hooks).pigeon.update(n, text, q),
    [number, change, quiet] as const,
  );
export const arrive = (page: Page, blocked = false) =>
  page.evaluate(b => (window as unknown as Hooks).pigeon.arrive(b), blocked);
export const withdraw = (page: Page, number: number) =>
  page.evaluate(n => (window as unknown as Hooks).pigeon.withdraw(n), number);
export const pickUp = (page: Page, number: number) =>
  page.evaluate(n => (window as unknown as Hooks).pigeon.pickUp(n), number);
export const deliver = (page: Page, number: number) =>
  page.evaluate(n => (window as unknown as Hooks).pigeon.deliver(n), number);

/** The names of the questions in the list, without one that is just leaving. */
export const rows = (page: Page) =>
  list(page).locator('li:not([data-leaving])');
export const row = (page: Page, name: string) =>
  list(page).getByRole('button', { name });

/** Texts to choose from, as the settings offer it. */
export async function oneAtATime(page: Page) {
  await page.keyboard.press('Meta+,');
  await page.getByRole('radio', { name: 'One at a time' }).click();
  await page.keyboard.press('Escape');
}

/** Nothing moves any more. */
export const still = (page: Page) =>
  page.waitForFunction(
    () =>
      !document.querySelector('.card') &&
      !document.documentElement.hasAttribute('data-moving') &&
      document
        .getAnimations()
        .every(animation => animation.playState !== 'running'),
  );

/** The key caps on it, as one sees them. */
export const capsOf = (button: Locator) =>
  button
    .locator('kbd')
    .evaluateAll(all =>
      all
        .filter(kbd => kbd.checkVisibility({ visibilityProperty: true }))
        .map(kbd =>
          [...kbd.querySelectorAll<HTMLElement>('[data-cap]')]
            .map(cap => cap.dataset.cap)
            .join(''),
        ),
    );
