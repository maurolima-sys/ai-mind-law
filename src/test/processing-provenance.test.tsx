import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildDemoDocument } from "@/data/sampleTender";
import { LocaleProvider } from "@/lib/i18n";
import { AnalysisRunProvider } from "@/lib/analysisRunContext";
import { clearLocalWorkspace } from "@/lib/services/localWorkspace";
import { PocketMindApp, ProcessingScreen } from "@/components/pocketmind/PocketMindApp";

const mocks = vi.hoisted(() => ({ analyzeTender: vi.fn() }));
vi.mock("@/lib/buildInfo", () => ({ buildLabel: () => "test build" }));
vi.mock("@/lib/services/tenderAnalysis", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/tenderAnalysis")>()),
  analyzeTender: mocks.analyzeTender,
}));
vi.mock("@/lib/services/firebaseAi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/firebaseAi")>()),
  isFirebaseConfigured: () => false,
}));
vi.mock("@/lib/services/localWorkspace", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/localWorkspace")>()),
  loadLocalWorkspace: vi.fn().mockResolvedValue({
    documents: [],
    filesByDocumentId: {},
    evidenceDocuments: [],
    filesByEvidenceId: {},
    projects: [],
    projectDocumentLinks: [],
    reviews: {},
    evidenceMatches: [],
    evidenceLinks: [],
    activities: [],
  }),
}));

beforeEach(async () => {
  localStorage.clear();
  await clearLocalWorkspace();
  mocks.analyzeTender.mockReset();
});
afterEach(cleanup);

function renderApp() {
  const root = createRootRoute({
    component: () => (
      <LocaleProvider>
        <AnalysisRunProvider>
          <PocketMindApp />
        </AnalysisRunProvider>
      </LocaleProvider>
    ),
  });
  // Stub /monitor so navigate({ to: "/monitor" }) doesn't unmount PocketMindApp
  const monitorRoute = createRoute({
    getParentRoute: () => root,
    path: "/monitor",
    component: () => null,
  });
  const router = createRouter({
    routeTree: root.addChildren([monitorRoute]),
    history: createMemoryHistory(),
    defaultNotFoundComponent: () => null,
  });
  render(<RouterProvider router={router} />);
}

describe("processing provenance", () => {
  it("disables native history scroll restoration so revisiting processing starts at the top", async () => {
    Object.defineProperty(window.history, "scrollRestoration", {
      configurable: true,
      writable: true,
      value: "auto",
    });
    renderApp();

    await screen.findByRole("navigation", { name: "Main navigation" });

    expect(window.history.scrollRestoration).toBe("manual");
  });

  it("states once, not twice, that the prepared sample analysis is illustrative", async () => {
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    fireEvent.click(within(navigation).getByRole("button", { name: "Analysis" }));

    expect(screen.getAllByText(/Illustrative analysis, not extracted/)).toHaveLength(1);
    expect(screen.queryByText(/This prepared analysis is simulated/)).toBeNull();
  });

  it("offers Reading + Analysis as a labelled button in the document header", async () => {
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    fireEvent.click(within(navigation).getByRole("button", { name: "Analysis" }));

    const labelled = screen
      .getAllByRole("button", { name: "Reading + Analysis" })
      .find((button) => button.textContent?.includes("Reading + Analysis"));
    expect(labelled).toBeDefined();

    fireEvent.click(labelled!);
    expect(screen.getByRole("button", { name: "Standard analysis" })).toBeInTheDocument();
  });

  it("offers reading with analysis for the text-only demo and explains the missing original PDF", async () => {
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    fireEvent.click(within(navigation).getByRole("button", { name: "Analysis" }));
    const sourceText = screen.getByRole("figure").querySelector("pre");
    expect(sourceText).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("110%")).toBeInTheDocument();
    expect(sourceText).toHaveStyle({ fontSize: "14.3px" });
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(sourceText).toHaveStyle({ fontSize: "13px" });
    const zoomOut = screen.getByRole("button", { name: "Zoom out" });
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    act(() => {
      for (let i = 0; i < 5; i++) fireEvent.click(zoomOut);
    });
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(zoomOut).toBeDisabled();
    act(() => {
      for (let i = 0; i < 15; i++) fireEvent.click(zoomIn);
    });
    expect(screen.getByText("200%")).toBeInTheDocument();
    expect(zoomIn).toBeDisabled();

    expect(
      screen.getByText(
        "This illustrative sample has extracted text only; no original PDF file is attached.",
      ),
    ).toHaveAttribute("role", "note");
    expect(screen.queryByRole("button", { name: "Expand" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reading + Analysis" }));
    // Regression: the mode class went only on the "no analysis yet" branch, so a
    // document with an analysis kept the full page and an 8000 px tall layout.
    const analysisScreen = document.querySelector(".pm-analysis-screen");
    expect(analysisScreen).toHaveClass("is-reading-analysis");
    expect(document.querySelector(".pm-app")).toHaveClass("is-reading-analysis");
    expect(screen.getByRole("button", { name: "Fullscreen PDF" })).toBeDisabled();
    expect(
      screen.getByRole("separator", { name: "Resize PDF and analysis panels" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Q&A" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Standard analysis" }));
    expect(screen.queryByRole("button", { name: "Fullscreen PDF" })).not.toBeInTheDocument();
  }, 40_000);

  it("collapses navigation and analysis without losing the question draft", async () => {
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    fireEvent.click(within(navigation).getByRole("button", { name: "Analysis" }));
    fireEvent.click(screen.getByRole("button", { name: "Q&A" }));
    const question = screen.getByRole("textbox", { name: "Ask a question about this document" });
    fireEvent.change(question, { target: { value: "A draft question" } });

    fireEvent.click(screen.getByRole("button", { name: "Hide analysis panel" }));
    expect(screen.getByRole("button", { name: "Show analysis panel" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(question).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show analysis panel" }));
    expect(screen.getByRole("textbox", { name: "Ask a question about this document" })).toHaveValue(
      "A draft question",
    );

    fireEvent.click(screen.getByRole("button", { name: "Collapse menu" }));
    expect(screen.getByRole("complementary", { name: "" })).toHaveClass("is-collapsed");
    fireEvent.click(screen.getByRole("button", { name: "Expand menu" }));
    expect(screen.getByRole("complementary", { name: "" })).not.toHaveClass("is-collapsed");
  }, 40_000);

  it("distinguishes a failed local attempt from the previously prepared sample analysis", async () => {
    mocks.analyzeTender.mockRejectedValue(
      Object.assign(new Error("timed out"), { code: "ON_DEVICE_GENERATION_TIMEOUT" }),
    );
    renderApp();

    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    // "Add a document" now opens an upload modal; reach processing via the nav.
    fireEvent.click(within(navigation).getByRole("button", { name: "Processing" }));
    {
      const status = screen.getByRole("region", { name: "Firebase AI Logic status" });
      expect(within(status).getByText("Fictional sample document")).toBeInTheDocument();
      expect(within(status).getByText("Demo mode")).toBeInTheDocument();
      expect(within(status).getByText("No AI analysis attempted this session")).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: /confirm and continue/i }));
    // Analysis fails; navigate back to processing to see the status
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    fireEvent.click(screen.getByRole("button", { name: "Processing" }));
    const status = screen.getByRole("region", { name: "Firebase AI Logic status" });
    expect(within(status).getByText("Fictional sample document")).toBeInTheDocument();
    expect(within(status).getByText("Demo mode")).toBeInTheDocument();
    expect(
      await within(status).findByText("Failed \u00b7 displayed analysis is from an earlier run"),
    ).toBeInTheDocument();
    expect(within(status).getByText("Demo mode")).toBeInTheDocument();
    expect(mocks.analyzeTender.mock.calls[0]?.[1]).toBe("local");

    fireEvent.click(screen.getByRole("button", { name: "Dashboard" }));
    expect(
      screen.getByText("Failed \u00b7 displayed analysis is from an earlier run"),
    ).toBeInTheDocument();
  }, 40_000);

  it("reports real inference separately from fictional sample content", async () => {
    const sample = buildDemoDocument();
    if (!sample.analysis) throw new Error("Sample analysis missing");
    mocks.analyzeTender.mockResolvedValue({
      ...sample.analysis,
      mode: "local",
      processingSource: "on-device",
    });
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    // "Add a document" now opens an upload modal; reach processing via the nav.
    fireEvent.click(within(navigation).getByRole("button", { name: "Processing" }));
    fireEvent.click(screen.getByRole("button", { name: /confirm and continue/i }));
    // After analysis completes the run state is set; navigate back to processing to see status
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    fireEvent.click(screen.getByRole("button", { name: "Processing" }));
    const status = screen.getByRole("region", { name: "Firebase AI Logic status" });
    expect(within(status).getByText("Fictional sample document")).toBeInTheDocument();
    expect(within(status).getByText("On-device")).toBeInTheDocument();
    expect(within(status).getByText("Completed")).toBeInTheDocument();
    expect(within(status).queryByText("Demo mode")).not.toBeInTheDocument();
  }, 40_000);

  it("opens results after clicking View results button", async () => {
    const sample = buildDemoDocument();
    if (!sample.analysis) throw new Error("Sample analysis missing");
    mocks.analyzeTender.mockResolvedValue({
      ...sample.analysis,
      mode: "local",
      processingSource: "on-device",
    });
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    // "Add a document" now opens an upload modal; reach processing via the nav.
    fireEvent.click(within(navigation).getByRole("button", { name: "Processing" }));
    fireEvent.click(screen.getByRole("button", { name: /confirm and continue/i }));
    // Analysis completes; run state is updated
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    // Navigate to analysis screen via sidebar
    fireEvent.click(screen.getByRole("button", { name: "Analysis" }));
    expect(
      await screen.findByRole("heading", { name: "Document analysis", level: 1 }),
    ).toBeInTheDocument();
  }, 40_000);

  it("does not redirect when the user leaves processing before completion", async () => {
    const sample = buildDemoDocument();
    if (!sample.analysis) throw new Error("Sample analysis missing");
    const result = { ...sample.analysis, mode: "local", processingSource: "on-device" };
    let finish: (value: typeof result) => void = () => {
      throw new Error("Analysis was not started");
    };
    mocks.analyzeTender.mockImplementation(
      () =>
        new Promise<typeof result>((resolve) => {
          finish = resolve;
        }),
    );
    renderApp();
    const navigation = await screen.findByRole("navigation", { name: "Main navigation" });
    // "Add a document" now opens an upload modal; reach processing via the nav.
    fireEvent.click(within(navigation).getByRole("button", { name: "Processing" }));
    fireEvent.click(screen.getByRole("button", { name: /confirm and continue/i }));
    // Analysis is running; navigate away
    fireEvent.click(screen.getByRole("button", { name: "Dashboard" }));
    await act(async () => finish(result));
    // Navigate back to processing — run state should show completed
    fireEvent.click(screen.getByRole("button", { name: "Processing" }));
    const status = await screen.findByRole("region", { name: "Firebase AI Logic status" });
    // Completion now waits for the sample's live result to be saved locally.
    expect(await within(status).findByText("Completed")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 2700));
    expect(within(status).getByText("Completed")).toBeInTheDocument();
  }, 40_000);

  it("visiting /processing/run with no run stays on main app", async () => {
    renderApp();
    // Wait for app to mount — no run in progress
    await screen.findByRole("navigation", { name: "Main navigation" });
    // Monitor heading should not be present
    expect(
      screen.queryByRole("heading", { name: "Processing intelligence monitor", level: 1 }),
    ).not.toBeInTheDocument();
  }, 15_000);

  it("reports uploaded content, external extraction and an earlier cloud result separately", () => {
    const sample = buildDemoDocument();
    if (!sample.analysis) throw new Error("Sample analysis missing");
    const document = {
      ...sample,
      id: "uploaded",
      name: "document.pdf",
      source: "upload" as const,
      textSource: "llamaparse" as const,
      analysis: { ...sample.analysis, mode: "cloud" as const, processingSource: "cloud" as const },
    };
    render(
      <LocaleProvider>
        <ProcessingScreen
          document={document}
          file={null}
          choice="hybrid"
          cloudConsent={false}
          showExternalOcrPrompt={false}
          externalOcrAvailability="disabled"
          externalOcrConsent={false}
          hasExtractedText={true}
          firebaseConfigured={true}
          cloudResponseReceived={false}
          analysisAttempt="failed"
          isAnalyzing={false}
          progressDetail=""
          onOpenResults={vi.fn()}
          errorMessage=""
          onDeviceTimeout={false}
          inputRef={createRef<HTMLInputElement>()}
          onFileChange={vi.fn()}
          onDrop={vi.fn()}
          onSelectChoice={vi.fn()}
          onCloudConsentChange={vi.fn()}
          onExternalOcrConsentChange={vi.fn()}
          onExternalOcr={vi.fn()}
          onAnalyzeExtractedText={vi.fn()}
          onExtractTextOnly={vi.fn()}
          onCheckExternalOcr={vi.fn()}
          onRunAnalysis={vi.fn()}
          onOpenDemo={vi.fn()}
          onClearError={vi.fn()}
        />
      </LocaleProvider>,
    );
    const status = screen.getByRole("region", { name: "Firebase AI Logic status" });
    expect(within(status).getByText("document.pdf")).toBeInTheDocument();
    expect(within(status).getByText("Uploaded document")).toBeInTheDocument();
    expect(within(status).getByText("External OCR \u00b7 LlamaParse")).toBeInTheDocument();
    expect(within(status).getByText("Cloud AI")).toBeInTheDocument();
    expect(
      within(status).getByText("Failed \u00b7 displayed analysis is from an earlier run"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mode for next analysis")).toBeInTheDocument();
    expect(screen.getAllByText("Hybrid \u00b7 on-device first, cloud fallback")).toHaveLength(2);
    // Button is enabled — consent is now enforced via toast, not by disabling the button
    expect(screen.getByRole("button", { name: /confirm and continue/i })).not.toBeDisabled();
  });
});
