import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

async function noContrastIssues(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const contrast = results.violations.filter((violation) => violation.id === "color-contrast");
  expect(contrast, `${label}\n${JSON.stringify(contrast, null, 2)}`).toEqual([]);
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test.describe("tap through", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`${theme} theme uses every control`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "phone tap-through");
      test.setTimeout(180_000);
      mkdirSync(shots, { recursive: true });
      const errors = watchErrors(page);
      await page.emulateMedia({ colorScheme: theme });
      await page.addInitScript((mode) => {
        localStorage.setItem("techcopilot.theme", mode);
      }, theme);
      const shoot = async (name: string) => {
        if (testInfo.project.name !== "chromium") return;
        await page.screenshot({ path: `${shots}/${name}_${theme}.png` });
      };

      await page.goto("/?fast=1");
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /light/);
      await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
      await noContrastIssues(page, `today ${theme}`);
      await shoot("today");

      await page.getByTestId("theme-toggle").click();
      await expect(page.locator("html")).toHaveClass(theme === "light" ? /dark/ : /light/);
      await page.getByTestId("theme-toggle").click();
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /light/);

      await page.getByRole("button", { name: "Search" }).click();
      await expect(page.getByPlaceholder("Search customers, jobs, addresses")).toBeVisible();
      await page.getByPlaceholder("Search customers, jobs, addresses").fill("Hale");
      await page.getByRole("option", { name: "Marcus Hale" }).click();
      await expect(page.getByRole("heading", { name: "Marcus Hale" })).toBeVisible();
      await page.getByRole("link", { name: "Today" }).first().click();

      await page.getByRole("button", { name: "Search" }).click();
      await page.getByPlaceholder("Search customers, jobs, addresses").fill("cafe");
      await page.getByRole("option", { name: /Oak Street Cafe/ }).click();
      await expect(page.getByRole("heading", { name: /Oak Street Cafe/ })).toBeVisible();
      await page.getByRole("link", { name: "Today" }).first().click();

      await page.getByRole("radio", { name: "Maintenance" }).click();
      await expect(page.getByRole("radio", { name: "Maintenance" })).toHaveAttribute("aria-checked", "true");
      await page.getByTestId("start-job").click();
      await expect(page.getByTestId("listening-status")).toBeVisible();
      await page.getByRole("link", { name: "Today" }).click();
      await expect(page.getByText("Visit in progress")).toBeVisible();

      await page.getByTestId("settings-link").click();
      await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
      await noContrastIssues(page, `settings ${theme}`);
      await shoot("settings");
      await page.getByTestId("api-key-input").fill("test-key-not-real");
      await page.getByTestId("save-key").click();
      await expect(page.getByText("A key is saved on this device.")).toBeVisible();
      await page.getByRole("button", { name: "Remove" }).click();
      await expect(page.getByText("A key is saved on this device.")).toHaveCount(0);
      const download = page.waitForEvent("download");
      await page.getByTestId("export-data").click();
      expect((await download).suggestedFilename()).toContain(".json");
      await page.getByTestId("reset-demo").click();
      await expect(page.getByTestId("reset-demo")).toHaveText(/Confirm reset/);
      await page.getByTestId("reset-demo").click();
      await page.getByRole("link", { name: "Job history" }).click();
      await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
      await noContrastIssues(page, `history ${theme}`);
      await page.getByRole("link", { name: "Back" }).click();

      await page.getByRole("link", { name: "Customers" }).first().click();
      await expect(page.getByRole("heading", { name: "Customers" })).toBeVisible();
      await noContrastIssues(page, `customers ${theme}`);
      await shoot("customers");
      await page.getByRole("link", { name: "New" }).click();
      await page.getByTestId("account-name").fill("Tap Household");
      await page.getByTestId("save-account").click();
      await expect(page.getByRole("heading", { name: "Tap Household" })).toBeVisible();
      await page.getByRole("link", { name: "Edit" }).click();
      await page.getByTestId("account-name").fill("Tap Household Edited");
      await page.getByTestId("save-account").click();
      await expect(page.getByRole("heading", { name: "Tap Household Edited" })).toBeVisible();

      await page.getByRole("link", { name: "Add" }).first().click();
      await page.getByTestId("contact-name").fill("Pat Tester");
      await page.getByTestId("contact-phone").fill("(614) 555-0199");
      await page.getByTestId("save-contact").click();
      await expect(page.getByText("Pat Tester")).toBeVisible();
      await expect(page.getByRole("link", { name: "Call" })).toHaveAttribute("href", /tel:/);
      await expect(page.getByRole("link", { name: "Text" })).toHaveAttribute("href", /sms:/);

      await page.getByRole("link", { name: "Add" }).nth(1).click();
      await page.getByTestId("property-name").fill("Garage");
      await page.getByTestId("property-street").fill("9 Test Lane");
      await page.getByTestId("save-property").click();
      await expect(page.getByRole("heading", { name: "Garage" })).toBeVisible();
      await noContrastIssues(page, `property ${theme}`);
      await page.getByRole("link", { name: "Edit" }).click();
      await page.getByTestId("save-property").click();
      await page.getByRole("link", { name: "Back" }).click();

      await page.getByRole("link", { name: "Add" }).nth(2).click();
      await page.locator("textarea").fill("Tap job for the form");
      await page.getByTestId("save-job").click();
      await expect(page.getByTestId("job-detail")).toContainText("Tap job for the form");
      await noContrastIssues(page, `job ${theme}`);
      await page.getByRole("link", { name: "Add" }).click();
      await page.getByTestId("appt-date").fill("2026-12-20");
      await page.getByTestId("save-appointment").click();
      await expect(page.getByText("2026-12-20")).toBeVisible();
      await shoot("job");
      await page.getByRole("link", { name: "Edit" }).click();
      await page.locator("textarea").fill("Tap job updated");
      await page.getByTestId("save-job").click();
      await expect(page.getByTestId("job-detail")).toContainText("Tap job updated");

      await page.getByRole("link", { name: "Schedule" }).first().click();
      await expect(page.getByTestId("schedule-screen")).toBeVisible();
      await noContrastIssues(page, `schedule ${theme}`);
      await page.getByRole("button", { name: "Day", exact: true }).click();
      await page.getByRole("button", { name: "Earlier" }).click();
      await page.getByRole("button", { name: "Later" }).click();
      await page.getByRole("button", { name: "Week" }).click();
      await page.getByRole("button", { name: "Today", exact: true }).click();

      await page.getByRole("link", { name: "Activity" }).first().click();
      await expect(page.getByTestId("activity-feed")).toBeVisible();
      await noContrastIssues(page, `activity ${theme}`);
      await page.getByRole("button", { name: "People" }).click();
      await page.getByRole("button", { name: "Agent" }).click();
      await page.getByRole("button", { name: "System" }).click();
      await page.getByRole("button", { name: "All", exact: true }).click();
      await page.getByLabel("Event type").selectOption({ index: 1 });
      await page.getByLabel("Event type").selectOption("all");
      await page.getByTestId("activity-feed").locator("ol button").first().click();
      await expect(page.locator("pre").first()).toBeVisible();
      await page.getByTestId("activity-feed").locator("ol button").first().click();
      await expect(page.locator("pre")).toHaveCount(0);
      await shoot("activity");

      await page.getByRole("link", { name: "Customers" }).first().click();
      await page.getByTestId("customer-search").fill("Vasquez");
      await page.getByTestId("account-link-seed-acct-vasquez").click();
      await noContrastIssues(page, `account ${theme}`);
      await shoot("account");
      await page.getByTestId("ask-account").click();
      await expect(page.getByTestId("context-chip")).toContainText("Elena Vasquez");
      await page.getByTestId("remove-context").click();
      await expect(page.getByTestId("context-chip")).toHaveCount(0);
      await page.getByTestId("start-demo-chat").click();
      await expect(page.getByTestId("job-log")).toContainText("0.4");
      await expect(page.getByTestId("agent-answer")).toContainText(/microamp/i);
      await noContrastIssues(page, `chat ${theme}`);
      await page.getByTestId("capture-nameplate").click();
      await expect(page.getByTestId("nameplate-card")).toContainText("Carrier");
      await page.getByTestId("close-nameplate").click();
      await page.getByTestId("confirm-save").click();
      await expect(page.getByTestId("agent-action").first()).toContainText(/Tech Copilot saved/);
      await page.getByTestId("agent-action").first().scrollIntoViewIfNeeded();
      await shoot("chat");
      await page.getByTestId("undo-save").click();
      await expect(page.getByTestId("confirm-save")).toBeVisible();
      await page.getByTestId("composer").fill("filter is dirty");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("job-log")).toContainText(/filter/i);
      await page.getByTestId("mic-toggle").click();
      if ((await page.getByTestId("mic-toggle").getAttribute("aria-pressed")) !== "true") {
        await expect(page.getByTestId("mic-banner")).toBeVisible();
        await page.getByRole("button", { name: "Dismiss" }).click();
        await expect(page.getByTestId("mic-banner")).toHaveCount(0);
      }
      await page.getByTestId("end-job").click();
      await page.getByRole("button", { name: "Keep working" }).click();
      await expect(page.getByTestId("listening-status")).toBeVisible();
      await page.getByTestId("end-job").click();
      await page.getByTestId("confirm-end").click();
      await expect(page.getByTestId("job-summary")).toBeVisible();
      await noContrastIssues(page, `summary ${theme}`);
      const summaryDownload = page.waitForEvent("download");
      await page.getByTestId("export-json").click();
      expect((await summaryDownload).suggestedFilename()).toContain(".json");
      await page.getByTestId("copy-summary").click();
      await page.getByTestId("share-summary").click();
      await page.getByTestId("done").click();
      await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();

      const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      expect(wide).toBe(false);
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }

  test("desktop today", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop only");
    mkdirSync(shots, { recursive: true });
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("techcopilot.theme", "light"));
    await page.goto("/?fast=1");
    await expect(page.getByTestId("sidebar")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
    await noContrastIssues(page, "desktop today");
    await page.screenshot({ path: `${shots}/desktop_today_light.png` });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
