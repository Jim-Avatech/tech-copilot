import { expect, test } from "@playwright/test";

test("desktop copilot is the home surface", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop only");
  await page.goto("/?fast=1");
  await expect(page.getByTestId("sidebar")).toBeVisible();
  await expect(page.getByTestId("agent-home")).toBeVisible();
  await expect(page.getByText(/Good (morning|afternoon|evening)/)).toBeVisible();
});
