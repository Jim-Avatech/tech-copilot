import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

test("today's appointment runs through the property and the account", async ({ page }, testInfo) => {
  mkdirSync(shots, { recursive: true });
  const shoot = async (name: string) => {
    if (testInfo.project.name !== "chromium") return;
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  };

  await page.goto("/?fast=1");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByTestId("start-seed-appt-vasquez")).toBeVisible();
  await shoot("today_screen");

  await page.getByTestId("settings-link").click();
  await expect(page.getByRole("link", { name: /google ai studio/i })).toBeVisible();
  await expect(page.getByText(/may be used by Google/i)).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();

  await page.getByTestId("start-seed-appt-vasquez").click();
  await expect(page.getByTestId("listening-status")).toBeVisible();
  await expect(page.getByTestId("job-log")).toContainText("0.4");
  await expect(page.getByTestId("agent-answer")).toContainText(/microamp/i);

  await page.getByTestId("capture-nameplate").click();
  const card = page.getByTestId("nameplate-card");
  await expect(card).toContainText("Carrier");
  await expect(card).toContainText("58STA");
  await expect(card).toContainText("Interpreted");
  await page.getByTestId("close-nameplate").click();

  await expect(page.getByTestId("demo-progress")).toHaveAttribute("data-state", "done");
  await page.getByTestId("end-job").click();
  await page.getByTestId("confirm-end").click();
  await expect(page.getByRole("heading", { name: "Customer notes" })).toBeVisible();
  await expect(page.getByTestId("job-summary")).toContainText(/flame sensor/i);

  await page.evaluate(() => {
    window.location.hash = "#/customers";
  });
  await page.getByTestId("customer-search").fill("Vasquez");
  await page.getByTestId("account-link-seed-acct-vasquez").click();
  await expect(page.getByTestId("account-detail")).toContainText("Elena Vasquez");
  await expect(page.getByTestId("account-detail")).toContainText(/completed/i);
  await expect(page.getByRole("link", { name: "Call" })).toBeVisible();
  await shoot("account_detail");

  await page.getByTestId("property-seed-prop-vasquez").click();
  const equipment = page.getByTestId("property-equipment");
  await expect(equipment).toContainText("58STA");
  await expect(equipment).toContainText(/Interpreted|nameplate/i);
  await expect(page.getByText(/Gate code 1492/)).toBeVisible();
  await shoot("property_equipment");

  await page.getByRole("link", { name: "Back" }).click();
  await page.getByTestId("work-seed-job-vasquez").click();
  await expect(page.getByTestId("job-detail")).toContainText(/completed/i);
  await expect(page.getByTestId("job-detail")).toContainText(/No heat/);
  await expect(page.getByTestId("job-detail")).toContainText(/Done/);
  await shoot("job_detail");
});
