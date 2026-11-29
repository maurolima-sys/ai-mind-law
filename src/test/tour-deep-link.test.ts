import { beforeEach, describe, expect, it } from "vitest";

import { shouldAutoStartTour } from "@/components/pocketmind/GuidedTour";

// On a first visit the tour started by itself and jumped to its first step on
// the dashboard, so a deep link such as /processing?doc=… or
// /analysis/demo-tender landed on "/" instead of the page that was opened.
describe("guided tour on a first visit", () => {
  beforeEach(() => localStorage.clear());

  it("starts by itself on the dashboard", () => {
    expect(shouldAutoStartTour("/")).toBe(true);
  });

  it.each(["/processing", "/analysis/demo-tender", "/compliance", "/monitor"])(
    "does not start by itself on %s",
    (pathname) => {
      expect(shouldAutoStartTour(pathname)).toBe(false);
    },
  );

  it("never starts by itself once completed", () => {
    localStorage.setItem("pocketmind.tour.completed", "1");
    expect(shouldAutoStartTour("/")).toBe(false);
  });
});
