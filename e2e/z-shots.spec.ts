import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

async function ready(page: Page, theme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((mode) => {
    localStorage.setItem("techcopilot.theme", mode);
  }, theme);
  await page.goto("/?fast=1");
  await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /light/);
}

test.describe("demo book screenshots", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`${theme} book`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "one set of screenshots");
      test.setTimeout(90_000);
      mkdirSync(shots, { recursive: true });
      await ready(page, theme);
      const shot = (name: string) => page.screenshot({ path: `${shots}/${name}_${theme}.png` });

      await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
      await expect(page.getByText("Who pays")).toHaveCount(0);
      const vasquez = page.getByTestId("appt-seed-appt-vasquez");
      await expect(vasquez).toContainText("Diagnostic · Demo");
      await expect(vasquez.getByText("Scheduled", { exact: true })).toHaveCount(1);
      await shot("today");

      await page.getByRole("link", { name: "Customers" }).first().click();
      await expect(page.getByRole("heading", { name: "Customers" })).toBeVisible();
      await expect(page.getByPlaceholder("Name, phone, or address")).toHaveCount(0);
      await expect(page.getByText("Tap Household")).toHaveCount(0);
      await shot("customers");

      await page.getByRole("link", { name: "Activity" }).first().click();
      const feed = page.getByTestId("activity-feed");
      await expect(feed).toContainText("James scheduled");
      await expect(feed).toContainText("Tech Copilot saved");
      await expect(feed).not.toContainText("System added");
      await expect(feed.getByText("system", { exact: true })).toHaveCount(0);
      await shot("activity");

      await page.getByRole("link", { name: "Today" }).first().click();
      await page.getByTestId("settings-link").click();
      await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
      await shot("settings");

      await page.getByRole("link", { name: "Customers" }).first().click();
      await page.getByTestId("account-link-seed-acct-vasquez").click();
      await expect(page.getByRole("heading", { name: "Elena Vasquez" })).toBeVisible();
      await expect(page.getByText("Maintenance plan")).toBeVisible();
      await expect(page.getByText("maintenance-plan")).toHaveCount(0);
      await shot("account");

      await page.getByTestId("work-seed-job-vasquez").click();
      await expect(page.getByTestId("job-detail")).toBeVisible();
      await expect(page.getByTestId("job-detail")).toContainText("No heat");
      await expect(page.getByTestId("job-detail")).toContainText(/[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+/);
      await expect(page.getByTestId("job-detail")).not.toContainText(/\d{4}-\d{2}-\d{2}/);
      await expect(page.getByText("Tap Household")).toHaveCount(0);
      await shot("job");

      await page.getByRole("link", { name: "Customers" }).first().click();
      await page.getByTestId("account-link-seed-acct-vasquez").click();
      await page.getByTestId("ask-account").click();
      await page.getByTestId("start-demo-chat").click();
      await expect(page.getByRole("heading", { name: "No heat. Furnace starts, then the burners quit." })).toBeVisible();
      await expect(page.getByTestId("job-log")).toContainText("0.4");
      await page.getByTestId("capture-nameplate").click();
      await expect(page.getByTestId("nameplate-card")).toContainText("Sample plate");
      await expect(page.getByTestId("nameplate-card")).not.toContainText(/plaie/i);
      await page.getByTestId("close-nameplate").click();
      await page.getByTestId("confirm-save").click();
      await expect(page.getByTestId("undo-save")).toBeVisible();
      const dismiss = page.getByRole("button", { name: "Dismiss" });
      if (await dismiss.isVisible()) await dismiss.click();
      await page.getByTestId("nameplate-card").evaluate((node) => node.scrollIntoView({ block: "center" }));
      await expect(page.getByText("Sample plate")).toBeVisible();
      await expect(page.getByTestId("undo-save")).toBeVisible();
      await shot("chat");
    });
  }

  test("desktop uses two columns", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop only");
    mkdirSync(shots, { recursive: true });
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("techcopilot.theme", "light"));
    await page.goto("/");
    await expect(page.getByTestId("sidebar")).toBeVisible();
    const first = await page.getByTestId("today-list").locator(":scope > li").nth(0).boundingBox();
    const second = await page.getByTestId("today-list").locator(":scope > li").nth(1).boundingBox();
    expect(first && second && second.x > first.x + 40 && Math.abs(first.y - second.y) < 24).toBeTruthy();
    await page.screenshot({ path: `${shots}/desktop_today_light.png` });
  });
});
