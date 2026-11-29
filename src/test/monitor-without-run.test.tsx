import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AnalysisRunProvider } from "@/lib/analysisRunContext";
import { LocaleProvider } from "@/lib/i18n";
import { Route as MonitorRoute } from "@/routes/monitor";

// The run shown on /monitor lives only in memory. Reloading the monitor, or
// opening it in another tab, found no run and sent the person to the
// dashboard, away from the processing flow they were in.
describe("/monitor without a run in memory", () => {
  it("returns to Processing instead of the dashboard", async () => {
    const root = createRootRoute({
      component: () => (
        <LocaleProvider>
          <AnalysisRunProvider>
            <Outlet />
          </AnalysisRunProvider>
        </LocaleProvider>
      ),
    });
    const home = createRoute({
      getParentRoute: () => root,
      path: "/",
      component: () => <p>dashboard page</p>,
    });
    const processing = createRoute({
      getParentRoute: () => root,
      path: "/processing",
      component: () => <p>processing page</p>,
    });
    const monitor = createRoute({
      getParentRoute: () => root,
      path: "/monitor",
      component: MonitorRoute.options.component!,
    });
    const router = createRouter({
      routeTree: root.addChildren([home, processing, monitor]),
      history: createMemoryHistory({ initialEntries: ["/monitor"] }),
    });

    render(<RouterProvider router={router} />);

    expect(await screen.findByText("processing page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/processing");
  });
});
