import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

async function boot(page: Page, theme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((mode) => {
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
    localStorage.setItem("techcopilot.theme", mode);
  }, theme);
  await page.goto("/?fast=1");
  await expect(page.getByTestId("agent-home")).toBeVisible();
  await expect(page.getByText(/Good (morning|afternoon|evening)/)).toBeVisible();
  const dock = await page.getByTestId("composer-dock").boundingBox();
  const viewport = page.viewportSize();
  expect(dock && viewport && Math.abs(dock.y + dock.height - viewport.height) <= 2).toBeTruthy();
}

test.describe("agent morning", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`${theme} briefing through wrap-up`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "phone");
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      mkdirSync(shots, { recursive: true });
      await boot(page, theme);
      const axe = await new AxeBuilder({ page }).analyze();
      expect(axe.violations.filter((item) => item.id === "color-contrast")).toEqual([]);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/briefing_${theme}.png` });

      await page.getByTestId("choice-go:seed-appt-vasquez").click();
      await page.getByTestId("choice-arrive:seed-job-vasquez").click();
      await expect(page.getByTestId("context-label")).toContainText(/Elena Vasquez/);
      await page.getByTestId("composer").fill("Flame sensor reading is 0.4 microamps");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("action-receipt")).toContainText(/0\.4/);
      await expect(page.getByText("Logged.")).toHaveCount(0);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/onsite_${theme}.png` });

      await page.getByTestId("composer").fill("what's this customer's history");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("record-card")).toContainText(/Elena|418 Maple/);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/record_${theme}.png` });

      await page.getByTestId("composer").fill("make me a checklist for a heat pump not cooling");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("gen-hp-cool")).toBeVisible();
      await page.getByTestId("gen-hp-cool").getByRole("button").first().click();
      await expect(page.getByTestId("gen-hp-cool").getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText("Logged.")).toHaveCount(0);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/genui_${theme}.png` });

      await page.getByTestId("composer").fill("wrap up");
      await page.getByTestId("composer-send").click();
      await page.getByTestId("confirm-wrap").click();
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/burners/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/0\.4/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/low vs typical/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/Filter and indoor coil airflow/);
      await expect(page.getByText("Want to snap the nameplate before you go?")).toBeVisible();
      await expect(page.getByText("Equipment not captured")).toHaveCount(0);
      await expect(page.getByText("Logged.")).toHaveCount(0);
      await page.getByTestId("undo-receipt").click();
      await expect(page.getByTestId("action-receipt")).toHaveCount(0);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/wrapup_${theme}.png` });
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }
});
