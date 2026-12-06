import { expect, test, type Page } from "@playwright/test";

async function standalone(page: Page) {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      if (query.includes("display-mode") && query.includes("standalone")) {
        return { matches: true, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } as MediaQueryList;
      }
      return original(query);
    };
    const mark = () => {
      const root = document.documentElement;
      if (!root) return;
      root.classList.add("standalone");
      root.style.setProperty("--safe-top", "47px");
      root.style.setProperty("--safe-bottom", "34px");
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark);
    else mark();
  });
}

test("composer dock stays a capped height in standalone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "phone chrome");
  await standalone(page);
  await page.goto("/?fast=1");
  await expect(page.getByTestId("composer-dock")).toBeVisible();
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-bottom", "34px"));
  const before = await page.getByTestId("composer-dock").boundingBox();
  await page.getByTestId("menu").click();
  await page.getByTestId("browse-menu").getByRole("link", { name: "Today", exact: true }).click();
  await page.getByTestId("menu").click();
  await page.getByTestId("browse-menu").getByRole("link", { name: "Copilot", exact: true }).click();
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-bottom", "280px"));
  const after = await page.getByTestId("composer-dock").boundingBox();
  expect(before && after && Math.abs(after.height - before.height) < 2).toBeTruthy();
  expect(after && after.height <= 160).toBeTruthy();
  const viewport = page.viewportSize();
  expect(before && viewport && Math.abs(before.y + before.height - viewport.height) <= 2).toBeTruthy();
  expect(after && viewport && Math.abs(after.y + after.height - viewport.height) <= 2).toBeTruthy();
});
