import { expect, test } from "@playwright/test";

import { fictionalTenderPdf, installFirebaseDoubles } from "./fixtures";

// Reading + Analysis must be a real split workspace: the original PDF on the
// left and the analysis on the right, filling the viewport, each scrolling on
// its own, with a finding's source button moving the PDF to its page.
const PDF = {
  name: "e2e-reading-tender.pdf",
  mimeType: "application/pdf",
  buffer: fictionalTenderPdf([
    "CITY OF EXAMPLEVILLE - FICTIONAL TENDER FOR E2E TESTS",
    "Tenderers must hold a valid electrical contractor licence issued by the State Electrical Safety Board.",
    "Bidders must submit a signed proposal by 1 March 2027.",
  ]),
};

test("Reading + Analysis shows the PDF and the analysis side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await installFirebaseDoubles(page);
  await page.goto("/");
  const skip = page.getByText("Skip tour", { exact: true });
  await skip.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
  if (await skip.isVisible()) await skip.click();

  // Upload, then run a (mocked) Cloud AI analysis with explicit consent.
  await page.getByRole("navigation").getByText("Settings", { exact: true }).click();
  await page.getByText("Cloud AI", { exact: true }).first().click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("navigation").getByText("Processing", { exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose document" }).click();
  await (await chooser).setFiles(PDF);
  await expect(page).toHaveURL(/\/processing\?doc=upload-/);
  await page.getByText("I explicitly consent to send my document to a cloud service").click();
  await page.getByRole("button", { name: "Confirm and continue →" }).click();
  // A three-line test PDF counts as sparse, so analyse its extracted text as is.
  await page.getByRole("button", { name: "Analyze the text available in this browser" }).click();
  await expect(page.getByText("Analysis completed").first()).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "View analysis results" }).click();
  await expect(page).toHaveURL(/\/analysis\/upload-/);

  await page.getByRole("button", { name: "Reading + Analysis" }).first().click();

  const pdfPanel = page.locator(".pm-source-panel");
  const analysisPanel = page.locator(".pm-findings-panel");
  const pdfBox = await pdfPanel.boundingBox();
  const analysisBox = await analysisPanel.boundingBox();
  expect(pdfBox && analysisBox).toBeTruthy();
  // Side by side, PDF on the left, both directly under the mode toolbar and
  // filling the rest of the viewport (no page heading or document card above).
  expect(pdfBox!.x).toBeLessThan(analysisBox!.x);
  expect(pdfBox!.width).toBeGreaterThan(analysisBox!.width);
  expect(pdfBox!.y).toBeLessThan(80);
  expect(analysisBox!.y).toBeLessThan(80);
  expect(analysisBox!.height).toBeGreaterThan(950);
  await expect(page.locator(".pm-page-heading")).toBeHidden();
  const pageOverflow = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(pageOverflow).toBeLessThanOrEqual(0);

  // The analysis tabs stay usable in the split.
  await expect(analysisPanel.getByRole("button", { name: "Q&A" })).toBeVisible();

  // A finding's source button keeps the PDF on that page.
  await analysisPanel.getByRole("button", { name: "Page 1" }).first().click();
  await expect(page.getByText("Page 1 of 1").first()).toBeVisible();

  // Fullscreen PDF and back returns to the split.
  await page.getByRole("button", { name: "Fullscreen PDF" }).click();
  await page.getByRole("button", { name: "Reading + Analysis" }).last().click();
  await expect(page.locator(".pm-analysis-screen")).toHaveClass(/is-reading-analysis/);
  await expect(analysisPanel).toBeVisible();
});
