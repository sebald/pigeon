import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { open } from "./helpers";

const FILE = /harbor-light.*\.mp4/;
const video = (page: Page) => page.locator("video");
const ready = (page: Page) => expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
const failed = (page: Page) => expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.error !== null)).toBe(true);
const message = (page: Page) => page.getByText("This video can't be played.");

/** What macOS tells the page when the window goes out of sight and comes back. */
async function sight(page: Page, seen: boolean) {
  await page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (s ? "visible" : "hidden") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, seen);
}

test("a video that arrives while the window is out of sight loads when it can be seen", async ({ page }) => {
  let asked = 0;
  page.on("request", (request) => FILE.test(request.url()) && request.resourceType() === "media" && asked++);
  await page.addInitScript(() => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }));
  await open(page, "video");
  await expect(video(page)).toBeVisible();
  expect(asked).toBe(0);
  await sight(page, true);
  await ready(page);
});

for (const when of ["before", "after"] as const) {
  test(`a video that failed while the page slept loads again, told ${when} the window is back`, async ({ page }) => {
    let fail = () => {};
    const held = new Promise<void>((resolve) => (fail = resolve));
    let first = true;
    await page.route(FILE, async (route) => {
      if (route.request().resourceType() !== "media" || !first) return route.continue();
      first = false;
      await held;
      await route.abort("timedout");
    });
    await open(page, "video");
    await sight(page, false);
    if (when === "before") {
      fail();
      await failed(page);
      await sight(page, true);
    } else {
      await sight(page, true);
      fail();
    }
    await ready(page);
    await expect(message(page)).toHaveCount(0);
  });
}

test("a video that can't be played says so and can be tried again with the keyboard", async ({ page }) => {
  let broken = true;
  await page.route(FILE, (route) => (broken && route.request().resourceType() === "media" ? route.abort() : route.continue()));
  await open(page, "video");
  await expect(message(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  const again = page.getByRole("button", { name: "Try again" });
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(again).toBeFocused();
  broken = false;
  await page.keyboard.press("Space");
  await ready(page);
  await expect(message(page)).toHaveCount(0);
  await expect(video(page)).toBeFocused();
});
