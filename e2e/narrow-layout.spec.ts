import { expect, test } from "@playwright/test";

import { installFirebaseDoubles } from "./fixtures";

// Regression: below about 970 px the workspace button in the top bar extended
// past the page, so every screen scrolled sideways. The 860 px rule that hides
// its label was overridden by a later rule with the same specificity.
const WIDTHS = [760, 900, 1000];
const ROUTES = ["/", "/processing", "/compliance"];

for (const width of WIDTHS) {
  test(`no horizontal page scroll at ${width}px`, async ({ page }) => {
    await installFirebaseDoubles(page);
    await page.setViewportSize({ width, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      const skip = page.getByText("Skip tour", { exact: true });
      await skip.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
      if (await skip.isVisible()) await skip.click();
      await page.locator(".pm-topbar").waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(0);
      // The top bar clips its overflow, so also require the last control
      // (the workspace menu) to stay reachable inside the viewport.
      const menuRight = await page
        .locator(".pm-user-pill")
        .evaluate((element) => element.getBoundingClientRect().right);
      const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect(menuRight, `workspace menu on ${route} at ${width}px`).toBeLessThanOrEqual(
        viewportWidth,
      );
    }
  });
}
