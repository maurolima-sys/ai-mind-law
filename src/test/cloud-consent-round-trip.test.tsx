import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildDemoDocument } from "@/data/sampleTender";
import { PocketMindApp } from "@/components/pocketmind/PocketMindApp";
import { AnalysisRunProvider } from "@/lib/analysisRunContext";
import { LocaleProvider } from "@/lib/i18n";
import { clearLocalWorkspace } from "@/lib/services/localWorkspace";
import { forgetSessionProcessing } from "@/lib/sessionProcessing";

const DOC_ID = "upload-consent-round-trip";
const OTHER_DOC_ID = "upload-consent-other";

function uploadedDocument(id: string, name: string) {
  const { analysis: _analysis, ...demo } = buildDemoDocument();
  return { ...demo, id, name, source: "upload" as const };
}

vi.mock("@/lib/buildInfo", () => ({ buildLabel: () => "test build" }));
vi.mock("@/lib/services/firebaseAi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/firebaseAi")>()),
  isFirebaseConfigured: () => false,
}));
vi.mock("@/lib/services/localWorkspace", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/localWorkspace")>()),
  loadLocalWorkspace: vi.fn().mockImplementation(async () => ({
    documents: [
      uploadedDocument(DOC_ID, "consent-tender.pdf"),
      uploadedDocument(OTHER_DOC_ID, "other-tender.pdf"),
    ],
    filesByDocumentId: {
      [DOC_ID]: new File(["%PDF-1.4"], "consent-tender.pdf", { type: "application/pdf" }),
      [OTHER_DOC_ID]: new File(["%PDF-1.4"], "other-tender.pdf", { type: "application/pdf" }),
    },
    evidenceDocuments: [],
    filesByEvidenceId: {},
    projects: [],
    projectDocumentLinks: [],
    reviews: {},
    evidenceMatches: [],
    evidenceLinks: [],
    activities: [],
  })),
}));

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  // Production defaults to Hybrid when Firebase is configured; here Firebase is
  // mocked off, so pick Cloud as the saved default to keep every mount on a
  // mode that needs consent.
  localStorage.setItem(
    "pocketmind.preferences",
    JSON.stringify({ version: 1, defaultProcessingMode: "cloud" }),
  );
  forgetSessionProcessing();
  await clearLocalWorkspace();
});
afterEach(cleanup);

// Mirror the production route tree: every screen route mounts its own
// PocketMindApp (src/routes/processing.tsx, src/routes/analysis/$docId.tsx),
// so state held only in the component is lost on navigation.
function renderApp(initialPath: string) {
  const root = createRootRoute({
    component: () => (
      <LocaleProvider>
        <AnalysisRunProvider>
          <Outlet />
        </AnalysisRunProvider>
      </LocaleProvider>
    ),
  });
  const processingRoute = createRoute({
    getParentRoute: () => root,
    path: "/processing",
    validateSearch: (search: Record<string, unknown>) => ({
      doc: typeof search["doc"] === "string" ? search["doc"] : undefined,
    }),
    component: function ProcessingRoute() {
      const { doc } = processingRoute.useSearch();
      return (
        <PocketMindApp initialScreen="processing" {...(doc ? { initialDocumentId: doc } : {})} />
      );
    },
  });
  const analysisRoute = createRoute({
    getParentRoute: () => root,
    path: "/analysis/$docId",
    component: function AnalysisRoute() {
      const { docId } = analysisRoute.useParams();
      return <PocketMindApp key={docId} initialScreen="analysis" initialDocumentId={docId} />;
    },
  });
  const router = createRouter({
    routeTree: root.addChildren([processingRoute, analysisRoute]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    defaultNotFoundComponent: () => null,
  });
  render(<RouterProvider router={router} />);
  return router;
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function giveCloudConsentOnProcessing() {
  const consent = await screen.findByRole("checkbox", {
    name: "I explicitly consent to send my document to a cloud service",
  });
  expect(consent).not.toBeChecked();
  fireEvent.click(consent);
  expect(consent).toBeChecked();
}

describe("cloud consent across Processing and Analysis", () => {
  it("keeps the consent given on Processing when Ask about this document opens Analysis", async () => {
    const router = renderApp(`/processing?doc=${DOC_ID}`);
    await screen.findAllByText("consent-tender.pdf");
    await giveCloudConsentOnProcessing();

    fireEvent.click(screen.getByRole("button", { name: "Ask about this document" }));
    await settle();
    expect(router.state.location.pathname).toBe(`/analysis/${DOC_ID}`);

    // The Q&A panel must not ask for consent again.
    await screen.findByRole("heading", { name: /Ask/i, level: 2 });
    expect(screen.queryByRole("button", { name: "Review cloud consent" })).toBeNull();

    // And Processing still shows the consent switch on for this document.
    await act(async () => {
      await router.navigate({ to: "/processing", search: { doc: DOC_ID } });
    });
    await settle();
    expect(
      await screen.findByRole("checkbox", {
        name: "I explicitly consent to send my document to a cloud service",
      }),
    ).toBeChecked();
  });

  it("does not carry the consent over to a different document", async () => {
    const router = renderApp(`/processing?doc=${DOC_ID}`);
    await screen.findAllByText("consent-tender.pdf");
    await giveCloudConsentOnProcessing();

    await act(async () => {
      await router.navigate({ to: "/analysis/$docId", params: { docId: OTHER_DOC_ID } });
    });
    await settle();
    expect(await screen.findByRole("button", { name: "Review cloud consent" })).toBeInTheDocument();
  });

  it("never writes the consent to browser storage", async () => {
    renderApp(`/processing?doc=${DOC_ID}`);
    await screen.findAllByText("consent-tender.pdf");
    await giveCloudConsentOnProcessing();

    const stored = [
      ...Object.keys(localStorage).map((key) => localStorage.getItem(key) ?? ""),
      ...Object.keys(sessionStorage).map((key) => sessionStorage.getItem(key) ?? ""),
    ].join("\n");
    expect(stored).not.toMatch(/consent/i);
  });
});
