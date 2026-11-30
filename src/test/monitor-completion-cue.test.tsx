import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProcessingMonitor, type MonitorState } from "@/components/pocketmind/ProcessingMonitor";
import { buildDemoDocument } from "@/data/sampleTender";
import { LocaleProvider } from "@/lib/i18n";

// One completion cue per finished run: a short chime and a primary "View
// analysis results" action beside the status at the top of the monitor.

const created: number[] = [];

class FakeAudioContext {
  currentTime = 0;
  destination = {};
  state = "running";
  constructor() {
    created.push(1);
  }
  createOscillator() {
    return {
      type: "sine",
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
  }
  createGain() {
    return {
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

const running: MonitorState = {
  documentId: "doc-1",
  documentName: "scanned.pdf",
  status: "running",
  events: [{ type: "document-selected" }],
};
const result = buildDemoDocument().analysis!;
const completed: MonitorState = {
  ...running,
  status: "completed",
  events: [...running.events, { type: "checking-evidence" }],
  result,
};

function ui(monitor: MonitorState, open = vi.fn(), soundEnabled = true) {
  return (
    <LocaleProvider>
      <ProcessingMonitor
        monitor={monitor}
        onOpenResults={open}
        sectionSoundEnabled={soundEnabled}
      />
    </LocaleProvider>
  );
}

beforeEach(() => {
  created.length = 0;
  vi.stubGlobal("AudioContext", FakeAudioContext);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("monitor completion cue", () => {
  it("plays one chime when a run it watched completes, and never again on re-render", () => {
    const { rerender } = render(ui(running));
    expect(created).toHaveLength(0);
    rerender(ui(completed));
    expect(created).toHaveLength(1);
    rerender(ui({ ...completed, events: [...completed.events] }));
    expect(created).toHaveLength(1);
  });

  it("does not chime for each validated section", () => {
    const { rerender } = render(ui(running));
    rerender(
      ui({
        ...running,
        events: [...running.events, { type: "output-validated", section: 1, total: 3 }],
      }),
    );
    rerender(
      ui({
        ...running,
        events: [...running.events, { type: "output-validated", section: 2, total: 3 }],
      }),
    );
    expect(created).toHaveLength(0);
  });

  it("stays silent when the monitor opens on an already completed run", () => {
    render(ui(completed));
    expect(created).toHaveLength(0);
  });

  it("stays silent when the run fails", () => {
    const { rerender } = render(ui(running));
    rerender(ui({ ...running, status: "failed", errorMessage: "Model unavailable" }));
    expect(created).toHaveLength(0);
  });

  it("stays silent when the completion sound is turned off", () => {
    const { rerender } = render(ui(running, vi.fn(), false));
    rerender(ui(completed, vi.fn(), false));
    expect(created).toHaveLength(0);
  });

  it("keeps working when audio is unavailable", () => {
    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          throw new Error("no audio");
        }
      },
    );
    const { rerender } = render(ui(running));
    expect(() => rerender(ui(completed))).not.toThrow();
    expect(
      screen.getAllByRole("button", { name: /view analysis results/i }).length,
    ).toBeGreaterThan(0);
  });

  it("puts a primary results action beside the status at the top once completed", () => {
    const open = vi.fn();
    render(ui(completed, open));
    const heading = screen.getByTestId("monitor-heading");
    const top = within(heading).getByRole("button", { name: /view analysis results/i });
    expect(top).toHaveClass("pm-button--primary");
    fireEvent.click(top);
    expect(open).toHaveBeenCalledTimes(1);
    // It is the only results action on the monitor.
    expect(screen.getAllByRole("button", { name: /view analysis results/i })).toHaveLength(1);
  });

  it("offers no results action at the top while running or after a failure", () => {
    const { rerender } = render(ui(running));
    expect(
      within(screen.getByTestId("monitor-heading")).queryByRole("button", {
        name: /view analysis results/i,
      }),
    ).toBeNull();
    rerender(ui({ ...running, status: "failed", errorMessage: "Model unavailable" }));
    expect(
      within(screen.getByTestId("monitor-heading")).queryByRole("button", {
        name: /view analysis results/i,
      }),
    ).toBeNull();
  });
});
