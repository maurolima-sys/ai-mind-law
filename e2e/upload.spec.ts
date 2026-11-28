import { expect, test } from "@playwright/test";

import { fictionalTenderPdf, installFirebaseDoubles } from "./fixtures";

const PDF = {
  name: "e2e-fictional-tender.pdf",
  mimeType: "application/pdf",
  buffer: fictionalTenderPdf([
    "CITY OF EXAMPLEVILLE - FICTIONAL TENDER FOR E2E TESTS",
    "Bidders must submit a signed proposal by 1 March 2027.",
    "A mandatory site visit takes place on 10 February 2027.",
  ]),
};

test("uploads a PDF and keeps it in the local library after a reload", async ({ page }) => {
  const { calls } = await installFirebaseDoubles(page);
  await page.goto("/");
  const skip = page.getByText("Skip tour", { exact: true });
  await skip.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
  if (await skip.isVisible()) await skip.click();

  await page.getByRole("navigation").getByText("Processing", { exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose document" }).click();
  await (await chooser).setFiles(PDF);
  await expect(page).toHaveURL(/\/processing\?doc=upload-/);
  await expect(page.getByText("e2e-fictional-tender.pdf").first()).toBeVisible();

  await page.reload();
  await page.getByRole("navigation").getByText("Documents", { exact: true }).click();
  await expect(page.getByText("e2e-fictional-tender.pdf").first()).toBeVisible();
  // Adding a document never calls a model.
  expect(calls).toHaveLength(0);
});
