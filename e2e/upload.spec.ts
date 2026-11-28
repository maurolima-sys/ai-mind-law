import path from "node:path";

import { expect, test } from "@playwright/test";

import { installFirebaseDoubles } from "./fixtures";

const RFP = path.join(process.cwd(), "docs", "tenders", "request_for_proposal.pdf");

test("uploads a PDF and keeps it in the local library after a reload", async ({ page }) => {
  const { calls } = await installFirebaseDoubles(page);
  await page.goto("/");
  const skip = page.getByText("Skip tour", { exact: true });
  await skip.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
  if (await skip.isVisible()) await skip.click();

  await page.getByRole("navigation").getByText("Processing", { exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose document" }).click();
  await (await chooser).setFiles(RFP);
  await expect(page).toHaveURL(/\/processing\?doc=upload-/);
  await expect(page.getByText("request_for_proposal.pdf").first()).toBeVisible();

  await page.reload();
  await page.getByRole("navigation").getByText("Documents", { exact: true }).click();
  await expect(page.getByText("request_for_proposal.pdf").first()).toBeVisible();
  // Adding a document never calls a model.
  expect(calls).toHaveLength(0);
});
