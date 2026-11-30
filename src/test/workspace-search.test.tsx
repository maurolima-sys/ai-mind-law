import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildDemoDocument } from "@/data/sampleTender";
import { PocketMindApp } from "@/components/pocketmind/PocketMindApp";
import { AnalysisRunProvider } from "@/lib/analysisRunContext";
import { LocaleProvider } from "@/lib/i18n";
import { clearLocalWorkspace } from "@/lib/services/localWorkspace";

vi.mock("@/lib/buildInfo", () => ({ buildLabel: () => "test build" }));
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
  const routes = ["/monitor", "/documents", "/projects", "/integrations", "/analysis/$docId"].map(
    (path) => createRoute({ getParentRoute: () => root, path, component: () => null }),
  );
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    defaultNotFoundComponent: () => null,
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("workspace header controls", () => {
  it("toggles the sidebar and focuses the global search when selected", async () => {
    renderApp();
    const toggle = await screen.findByRole("button", { name: "Collapse menu" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem("pocketmind.layout.sidebar-expanded")).toBe("0");
    expect(document.getElementById("pm-workspace-sidebar")).toHaveClass("is-collapsed");

    const search = screen.getByRole("textbox", { name: "Search current workspace" });
    search.focus();
    expect(search).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Expand menu" }));
    expect(screen.getByRole("button", { name: "Collapse menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(document.getElementById("pm-workspace-sidebar")).not.toHaveClass("is-collapsed");
    expect(localStorage.getItem("pocketmind.layout.sidebar-expanded")).toBe("1");
  });

  it("shows global document and risk matches and opens the selected document", async () => {
    const router = renderApp();
    await screen.findByRole("navigation", { name: "Main navigation" });
    const search = screen.getByRole("textbox", { name: "Search current workspace" });
    fireEvent.change(search, { target: { value: "Annex D" } });

    expect(screen.getByRole("region", { name: "Workspace search" })).toBeInTheDocument();
    const results = within(screen.getByRole("region", { name: "Workspace search" }));
    expect(
      results.getAllByRole("button", { name: /Northbridge Smart LED Street Lighting/ }),
    ).toHaveLength(3);
    expect(results.getByRole("button", { name: /Referenced Annex D/ })).toBeInTheDocument();
    fireEvent.click(results.getByRole("button", { name: /Referenced Annex D/ }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(router.state.location.pathname).toBe("/analysis/demo-tender");
    expect(search).toHaveValue("");
  });

  it("opens Firebase status and closes it on Escape", async () => {
    renderApp();
    fireEvent.click(await screen.findByRole("button", { name: /Firebase setup required/ }));
    expect(screen.getByRole("dialog", { name: "Firebase AI Logic status" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Firebase AI Logic status" }),
    ).not.toBeInTheDocument();
  });

  it("opens workspace shortcuts from the header identity", async () => {
    const router = renderApp();
    fireEvent.click(await screen.findByRole("button", { name: "Open workspace menu" }));

    const menu = screen.getByRole("dialog", { name: "Workspace options" });
    expect(menu).toHaveTextContent("Your documents stay in this browser workspace.");
    fireEvent.click(within(menu).getByRole("button", { name: "Settings" }));

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(router.state.location.pathname).toBe("/settings");
    expect(screen.queryByRole("dialog", { name: "Workspace options" })).not.toBeInTheDocument();
  });

  it("keeps Sample Studio as a non-interactive studio identity", async () => {
    renderApp();
    const studioIdentity = await screen.findByText("Sample Studio");

    expect(studioIdentity.closest("button")).toBeNull();
    fireEvent.click(studioIdentity);
    expect(screen.queryByRole("dialog", { name: "Workspace options" })).not.toBeInTheDocument();
  });

  it("switches directly between dark and light themes from the header", async () => {
    renderApp();
    fireEvent.click(await screen.findByRole("button", { name: "Switch to dark theme" }));
    expect(await screen.findByRole("button", { name: "Switch to light theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(document.documentElement).toHaveClass("dark");
    expect(JSON.parse(localStorage.getItem("pocketmind.preferences") ?? "{}").theme).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(await screen.findByRole("button", { name: "Switch to dark theme" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
