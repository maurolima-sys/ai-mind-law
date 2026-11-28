import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProcessingMonitor, type MonitorState } from "@/components/pocketmind/ProcessingMonitor";
import { LocaleProvider } from "@/lib/i18n";

afterEach(cleanup);

function show(monitor: MonitorState, handlers: { open?: () => void; back?: () => void } = {}) {
  const open = handlers.open ?? vi.fn();
  const back = handlers.back ?? vi.fn();
  const view = render(
    <LocaleProvider>
      <ProcessingMonitor monitor={monitor} onOpenResults={open} onBackToProcessing={back} />
    </LocaleProvider>,
  );
  return { open, back, view };
}

function engineText(container: HTMLElement) {
  return container.querySelector(".pm-monitor-engine-value")?.textContent ?? "";
}

describe("processing monitor UI fixes (judge walkthrough)", () => {
  it("labels a Cloud AI run as cloud before any response arrives", () => {
    const { view } = show({
      documentId: "doc",
      documentName: "sample.pdf",
      status: "running",
      events: [
        { type: "initializing", mode: "cloud" },
        { type: "model-ready" },
        { type: "request-started", section: 1, total: 1 },
      ],
    });
    expect(engineText(view.container)).toMatch(/cloud/i);
    expect(engineText(view.container)).not.toMatch(/on-device/i);
  });

  it("shows why a run failed", () => {
    show({
      documentId: "doc",
      documentName: "sample.pdf",
      status: "failed",
      events: [{ type: "initializing", mode: "cloud" }],
      errorMessage: "Firebase App Check could not verify this browser.",
    });
    expect(
      screen.getByText("Firebase App Check could not verify this browser."),
    ).toBeInTheDocument();
  });

  it("sends 'Back to Processing' to Processing, not to the analysis", () => {
    const { open, back } = show({
      documentId: "doc",
      documentName: "sample.pdf",
      status: "failed",
      events: [{ type: "initializing", mode: "cloud" }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Back to Processing" }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });
});

describe("processing screen copy (judge walkthrough)", () => {
  it("shows a tender example, not an invoice, and makes no offline promise", async () => {
    const { en } = await import("@/lib/i18n/en");
    const { pt } = await import("@/lib/i18n/pt");
    const { es } = await import("@/lib/i18n/es");
    for (const locale of [en, pt, es]) {
      const sample = [
        locale.proc_sample_invoice,
        locale.proc_sample_date,
        locale.proc_sample_amount,
        locale.proc_sample_vendor,
      ].join(" ");
      expect(sample).not.toMatch(/invoice|fatura|factura|vendor|fornecedor|proveedor/i);
      expect(locale.proc_card_local_p2).not.toMatch(/offline|sin conexión/i);
    }
  });
});
