import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const shots = "/opt/cursor/artifacts";

async function expectCleanThread(page: Page) {
  await expect.poll(async () =>
    page.evaluate(() => {
      const scroller = document.querySelector("[data-testid=transcript]");
      if (!scroller) return ["missing transcript"];
      const edge = scroller.getBoundingClientRect();
      const bad: string[] = [];
      for (const child of scroller.querySelectorAll("[data-thread-item]")) {
        const box = child.getBoundingClientRect();
        const visible = box.bottom > edge.top + 2 && box.top < edge.bottom - 2;
        if (!visible) continue;
        if (box.top < edge.top - 2 || box.bottom > edge.bottom + 2) bad.push((child.textContent || "").replace(/\s+/g, " ").slice(0, 60));
      }
      const label = document.querySelector("[data-testid=context-label]");
      if (label) {
        const bar = label.getBoundingClientRect();
        if (bar.bottom > edge.top + 1) bad.push("context bar overlaps the thread");
      }
      return bad;
    }),
  ).toEqual([]);
}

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
      await expect(page.getByRole("button", { name: "Elena Vasquez · 8:00 AM" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Marcus Hale · 10:30 AM" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Priya Shah · 1:00 PM" })).toBeVisible();
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/briefing_${theme}.png` });

      await page.getByTestId("choice-go:seed-appt-vasquez").click();
      await expect(page.getByTestId("gen-briefing")).toHaveCount(0);
      await page.getByTestId("choice-arrive:seed-job-vasquez").click();
      await expect(page.getByTestId("gen-arrive")).toHaveCount(0);
      await expect(page.getByText("I've got that visit open")).toHaveCount(0);
      await expect(page.getByText("Call out readings as you take them.")).toBeVisible();
      await expect(page.getByTestId("context-label")).toHaveText("On site · Elena Vasquez · 418 Maple Ave");
      await expect(page.getByTestId("context-label")).not.toContainText(/Gate code|water heater/);
      await page.getByTestId("composer").fill("Flame sensor reading is 0.4 microamps");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("action-receipt")).toContainText(/0\.4/);
      await expect(page.getByText("Logged.")).toHaveCount(0);
      await expectCleanThread(page);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/onsite_${theme}.png` });

      await page.getByTestId("composer").fill("what's this customer's history");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("record-card")).toContainText(/Elena|418 Maple/);
      await expectCleanThread(page);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/record_${theme}.png` });

      await page.getByTestId("composer").fill("make me a checklist for a heat pump not cooling");
      await page.getByTestId("composer-send").click();
      await expect(page.getByTestId("gen-hp-cool")).toBeVisible();
      await page.getByTestId("gen-hp-cool").getByRole("button").first().click();
      await expect(page.getByTestId("gen-hp-cool").getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText("Logged.")).toHaveCount(0);
      await expectCleanThread(page);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/genui_${theme}.png` });

      await page.getByTestId("composer").fill("wrap up");
      await page.getByTestId("composer-send").click();
      await page.getByTestId("confirm-wrap").click();
      await expect(page.getByTestId("gen-wrap")).toHaveCount(0);
      await expect(page.getByText("Wrap up and write the summary?")).toHaveCount(0);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/burners/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/0\.4/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/low vs typical/);
      await expect(page.getByTestId("gen-wrap-summary")).toContainText(/Filter and indoor coil airflow/);
      await expect(page.getByText("Want to snap the nameplate before you go?")).toBeVisible();
      await expect(page.getByText("Equipment not captured")).toHaveCount(0);
      await expect(page.getByText("Logged.")).toHaveCount(0);
      await expectCleanThread(page);
      if (testInfo.project.name === "chromium") await page.screenshot({ path: `${shots}/wrapup_${theme}.png` });
      await page.getByTestId("undo-receipt").click();
      await expect(page.getByTestId("action-receipt")).toHaveCount(0);
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }
});
