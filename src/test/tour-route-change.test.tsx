import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GuidedTour, shouldAutoStartTour } from "@/components/pocketmind/GuidedTour";
import { LocaleProvider } from "@/lib/i18n";

// Each route mounts its own PocketMindApp, so moving to the next tour step
// (for example /documents) started a new instance with the tour inactive and
// the step back at 0: the tour vanished after "Next" on step 1.
describe("guided tour across route changes", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("does not resume a saved tour after a page reload", () => {
    sessionStorage.setItem("pocketmind.tour.step", "2");
    expect(shouldAutoStartTour("/settings")).toBe(false);
    expect(sessionStorage.getItem("pocketmind.tour.step")).toBeNull();
  });

  it("stays active on another page while a tour is in progress", () => {
    render(
      <LocaleProvider>
        <GuidedTour
          active
          screen="overview"
          narrationEnabled={false}
          onNavigate={() => {}}
          onEnd={() => {}}
        />
      </LocaleProvider>,
    );
    sessionStorage.setItem("pocketmind.tour.step", "2");
    expect(shouldAutoStartTour("/documents")).toBe(true);
  });

  it("does not start by itself on another page when no tour is in progress", () => {
    expect(shouldAutoStartTour("/documents")).toBe(false);
  });

  it("resumes at the saved step instead of the welcome step", () => {
    sessionStorage.setItem("pocketmind.tour.step", "2");
    const onNavigate = vi.fn();
    render(
      <LocaleProvider>
        <GuidedTour
          active
          screen="library"
          narrationEnabled={false}
          onNavigate={onNavigate}
          onEnd={() => {}}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText("Step 2 of 9")).toBeInTheDocument();
    expect(screen.getByText("Your local document library")).toBeInTheDocument();
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
