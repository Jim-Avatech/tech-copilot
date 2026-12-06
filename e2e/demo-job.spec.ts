import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

test("chat demo logs attributed activity", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "phone flow");
  mkdirSync(shots, { recursive: true });
  const shoot = async (name: string) => {
    if (testInfo.project.name !== "chromium") return;
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  };

  await page.goto("/?fast=1");
  await page.getByTestId("menu").click();
  await page.getByTestId("browse-menu").getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByTestId("start-seed-appt-vasquez")).toBeVisible();
  await shoot("today_screen");

  await page.getByTestId("menu").click();
  await page.getByTestId("browse-menu").getByRole("link", { name: "Customers", exact: true }).click();
  await page.getByTestId("account-link-seed-acct-vasquez").click();
  await expect(page.getByTestId("account-detail")).toContainText("Elena Vasquez");
  await shoot("account_detail");

  await page.getByTestId("ask-account").click();
  await expect(page.getByTestId("context-chip")).toContainText("Elena Vasquez");
  await page.getByTestId("start-demo-chat").click();

  await expect(page.getByTestId("listening-status")).toBeVisible();
  await expect(page.getByTestId("job-log")).toContainText("0.4");
  await expect(page.getByTestId("agent-answer")).toContainText(/microamp/i);
  await page.getByTestId("capture-nameplate").click();
  await expect(page.getByTestId("nameplate-card")).toContainText("58STA");
  await expect(page.getByTestId("nameplate-card")).toContainText("Interpreted");
  await page.getByTestId("close-nameplate").click();
  await page.getByTestId("confirm-save").click();
  await expect(page.getByTestId("agent-action").first()).toContainText(/Tech Copilot saved/);
  await shoot("chat_job");
  await page.getByTestId("undo-save").click();
  await expect(page.getByTestId("confirm-save")).toBeVisible();

  await page.evaluate(() => {
    window.location.hash = "#/account/seed-acct-vasquez";
  });
  const record = page.getByTestId("account-activity");
  await expect(record).toContainText("Tech Copilot");
  await expect(record).toContainText("James");
  await record.scrollIntoViewIfNeeded();
  if (testInfo.project.name === "chromium") await record.screenshot({ path: `${shots}/activity_timeline.png` });

  await page.getByTestId("menu").click();
  await page.getByTestId("browse-menu").getByRole("link", { name: "Activity", exact: true }).click();
  const feed = page.getByTestId("activity-feed");
  await expect(feed).toContainText("Tech Copilot");
  await expect(feed).toContainText(/James undid/);
});

test("desktop sidebar", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop only");
  mkdirSync(shots, { recursive: true });
  await page.goto("/#/today");
  await expect(page.getByTestId("sidebar")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.screenshot({ path: `${shots}/desktop_today.png` });
});
