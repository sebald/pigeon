import { expect, type Page } from "@playwright/test";
import type { Demo, Scene } from "../../src/demo";

export async function open(page: Page, scene: Scene, more = "") {
  await page.goto(`/?scene=${scene}${more}`);
  await expect(question(page)).toBeVisible();
}

export const question = (page: Page) => page.locator("#question");
export const status = (page: Page) => page.getByRole("status");
export const list = (page: Page) => page.getByRole("navigation", { name: "Inbox" });

type Hooks = Window & { pigeon: Demo };
export const sent = (page: Page) => page.evaluate(() => (window as unknown as Hooks).pigeon.sent);
export const update = (page: Page, number: number, change: string, quiet = false) =>
  page.evaluate(([n, text, q]) => (window as unknown as Hooks).pigeon.update(n, text, q), [number, change, quiet] as const);
export const arrive = (page: Page) => page.evaluate(() => (window as unknown as Hooks).pigeon.arrive());
