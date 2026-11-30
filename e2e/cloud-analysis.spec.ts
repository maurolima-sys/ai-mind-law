import { expect, test, type Page } from "@playwright/test";

import { installFirebaseDoubles } from "./fixtures";

/** Open Processing the way a first-time visitor does: skip the welcome tour, use the menu. */
async function openProcessing(page: Page) {
  await page.goto("/");
  const skip = page.getByText("Skip tour", { exact: true });
  await skip.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
  if (await skip.isVisible()) await skip.click();
  await expect(page.getByText("Welcome to PocketMind AI")).toBeHidden();
  await page.getByRole("navigation").getByText("Processing", { exact: true }).click();
}

/** New visitors start in Hybrid; Cloud AI is chosen in Settings, as the walkthrough says. */
async function chooseCloudAiInSettings(page: Page) {
  await page.getByRole("navigation").getByText("Settings", { exact: true }).click();
  await expect(page.getByText("Default processing mode")).toBeVisible();
  await page.getByText("Cloud AI", { exact: true }).first().click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("navigation").getByText("Processing", { exact: true }).click();
  await expect(page.getByText("Cloud AI processing", { exact: true }).first()).toBeVisible();
}

async function startCloudAnalysisOfSample(page: Page) {
  await openProcessing(page);
  await chooseCloudAiInSettings(page);
  await page.getByText("I explicitly consent to send my document to a cloud service").click();
  await page.getByRole("button", { name: "Confirm and continue →" }).click();
  await expect(page).toHaveURL(/\/monitor$/);
}

test.describe("Cloud AI analysis of the fictional sample", () => {
  test("blocks the run until cloud consent is given", async ({ page }) => {
    const { calls } = await installFirebaseDoubles(page);
    await openProcessing(page);
    await chooseCloudAiInSettings(page);
    await page.getByRole("button", { name: "Confirm and continue →" }).click();

    await expect(page).toHaveURL(/\/processing/);
    expect(calls).toHaveLength(0);
  });

  test("falls back to Gemini 4 Hydrogen, completes, and the results button opens the analysis", async ({
    page,
  }) => {
    const { calls } = await installFirebaseDoubles(page, {
      models: { "gemini-3.8-flash": 500 },
    });
    await startCloudAnalysisOfSample(page);

    const engine = page.locator(".pm-monitor-engine-value");
    await expect(engine).toHaveText(/Cloud/);
    await expect(engine).not.toHaveText(/On-device/);

    await expect(page.getByText("Analysis completed").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/Retrying with Gemini 4 Hydrogen/)).toBeVisible();
    expect(calls.map((call) => `${call.model}:${call.status}`)).toEqual([
      "gemini-3.8-flash:500",
      "gemini-4-hydrogen:200",
    ]);

    // A completed run has exactly one results action, beside the status at the top.
    const results = page.getByRole("button", { name: "View analysis results" });
    await expect(results).toHaveCount(1);
    await expect(page.locator(".pm-run-back")).toHaveCount(0);
    await results.click();
    await expect(page).toHaveURL(/\/analysis\//);
    await expect(
      page
        .getByText(
          "Hold a valid electrical contractor licence from the State Electrical Safety Board",
        )
        .first(),
    ).toBeVisible();
  });

  test("explains an App Check rejection and goes back to Processing", async ({ page }) => {
    const { calls } = await installFirebaseDoubles(page, { appCheck: 403 });
    await startCloudAnalysisOfSample(page);

    await expect(page.getByText("Processing failed").first()).toBeVisible({ timeout: 60_000 });
    const alert = page.locator(".pm-monitor-error");
    await expect(alert).toContainText(
      "Firebase App Check is blocking cloud requests in this browser",
    );
    await expect(alert).toContainText(/private \(incognito\) window/);
    await expect(alert).not.toContainText("googleapis.com");
    expect(calls).toHaveLength(0);

    await page.locator(".pm-run-back").click();
    await expect(page).toHaveURL(/\/processing\?doc=/);
  });
});
