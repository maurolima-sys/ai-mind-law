import { describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { act, render } from "@testing-library/react";

import { GuidedTour } from "@/components/pocketmind/GuidedTour";
import { LocaleProvider } from "@/lib/i18n";

function TourHarness({ active }: { active: boolean }) {
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  return (
    <LocaleProvider>
      <button ref={returnFocusRef} type="button" data-testid="tour-return">
        Take the tour
      </button>
      <GuidedTour
        active={active}
        screen="overview"
        narrationEnabled={false}
        onNavigate={() => {}}
        onEnd={() => {}}
        returnFocusRef={returnFocusRef}
      />
    </LocaleProvider>
  );
}

describe("GuidedTour focus restore (UX-02)", () => {
  it("does not focus the return target on mount while inactive", () => {
    const view = render(<TourHarness active={false} />);
    const target = view.getByTestId("tour-return");
    expect(document.activeElement).not.toBe(target);
  });

  it("restores focus only after an active → inactive transition", () => {
    const view = render(<TourHarness active={true} />);
    const target = view.getByTestId("tour-return");
    const focusSpy = vi.spyOn(target, "focus");
    focusSpy.mockClear();
    act(() => {
      view.rerender(<TourHarness active={false} />);
    });
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(target);
  });
});
