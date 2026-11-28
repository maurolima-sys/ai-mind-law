import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MonitorBackLink } from "@/components/pocketmind/MonitorBackLink";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";
import { LocaleProvider } from "@/lib/i18n";

afterEach(cleanup);

function show(status: "running" | "waiting" | "failed" | "completed" | "cancelled") {
  const open = vi.fn();
  render(
    <LocaleProvider>
      <MonitorBackLink
        status={status}
        onOpenResults={open}
        processingLink={<a href="/processing">processing-link</a>}
      />
    </LocaleProvider>,
  );
  return open;
}

describe("monitor header back link", () => {
  it("opens the finished analysis when the run completed", () => {
    const open = show("completed");
    expect(screen.queryByText("processing-link")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /View analysis results/i }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it.each(["running", "failed", "cancelled"] as const)(
    "goes back to Processing while %s",
    (status) => {
      show(status);
      expect(screen.getByText("processing-link")).toBeInTheDocument();
    },
  );
});

describe("App Check lockout message", () => {
  it.each([
    ["en", en, /private|incognito/i],
    ["pt", pt, /anónima|privada/i],
    ["es", es, /incógnito|privada/i],
  ])("%s tells people how to get past the browser lockout", (_locale, dict, pattern) => {
    expect(dict.firebase_app_check_throttled_error).toMatch(pattern);
    expect(dict.firebase_app_check_throttled_error).toMatch(/on-device|dispositivo/i);
  });
});
