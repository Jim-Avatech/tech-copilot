import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

test("demo job runs from home through summary on a phone", async ({ page }, testInfo) => {
  mkdirSync(shots, { recursive: true });
  const shoot = async (name: string, fullPage = false) => {
    if (testInfo.project.name !== "chromium") return;
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage });
  };

  await page.goto("/?fast=1");
  await expect(page.getByRole("heading", { name: "Tech Copilot" })).toBeVisible();
  await shoot("home_screen");

  await page.getByTestId("settings-link").click();
  await expect(page.getByRole("link", { name: /google ai studio/i })).toBeVisible();
  await expect(page.getByText(/may be used by Google/i)).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();

  await page.getByTestId("demo-job").click();
  await expect(page.getByTestId("listening-status")).toBeVisible();
  await expect(page.getByTestId("job-log")).toContainText("0.4");
  await page.getByText(/0\.4/).first().scrollIntoViewIfNeeded();
  await shoot("active_job_log");

  await expect(page.getByTestId("agent-answer")).toContainText(/microamp/i);
  await page.getByTestId("capture-nameplate").click();
  const card = page.getByTestId("nameplate-card");
  await expect(card).toContainText("Carrier");
  await expect(card).toContainText("58STA");
  await expect(card).toContainText(/Flame sensor/);
  await expect(card).toContainText("Interpreted");
  await shoot("nameplate_card");
  await page.getByTestId("close-nameplate").click();

  await expect(page.getByTestId("demo-progress")).toHaveAttribute("data-state", "done");
  await expect(page.getByTestId("job-log")).toContainText("118");
  await expect(page.getByTestId("job-log")).toContainText(/filter/i);

  await page.getByTestId("type-toggle").click();
  await page.getByTestId("composer").fill("What should my superheat be on this");
  await page.getByTestId("composer-send").click();
  await expect(page.getByTestId("agent-answer")).toContainText(/furnace/i);

  await page.getByTestId("end-job").click();
  await page.getByTestId("confirm-end").click();
  await expect(page.getByRole("heading", { name: "Customer notes" })).toBeVisible();
  await expect(page.getByTestId("job-summary")).toContainText(/maintenance plan/i);
  await expect(page.getByTestId("job-summary")).toContainText(/flame sensor/i);
  await shoot("job_summary", true);

  await page.getByTestId("copy-summary").click();
  await expect(page.getByTestId("toast")).toBeVisible();
  await page.getByTestId("share-summary").click();
  await expect(page.getByTestId("toast")).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-json").click(),
  ]);
  const exported = JSON.parse(await readFile(await download.path(), "utf8")) as {
    schemaVersion: number;
    equipment: { brand: string; photoThumb?: string };
  };
  expect(exported.schemaVersion).toBe(1);
  expect(exported.equipment.brand).toBe("Carrier");
  expect(exported.equipment.photoThumb).toBeUndefined();
  expect(JSON.stringify(exported)).not.toMatch(/AIza/);

  await page.getByTestId("done").click();
  await expect(page.getByTestId("recent-jobs")).toContainText(/Carrier furnace/i);
  await page.getByRole("link", { name: /Carrier furnace/i }).click();
  await expect(page.getByTestId("job-summary")).toBeVisible();

  await page.goto("/?fast=1");
  await expect(page.getByTestId("recent-jobs")).toContainText(/Carrier furnace/i);
});
