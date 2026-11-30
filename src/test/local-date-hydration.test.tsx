import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LocalDate, useLocalDateFormatter } from "@/components/pocketmind/LocalDate";

// Production logged React error #418 (text mismatch) on /analysis/demo-tender:
// the Vercel server formats the sample's generatedAt in en-US ("11/10/2026"),
// a browser in en-GB renders "10/11/2026" on its first render. The dashboard's
// "today" label has the same shape across time zones and cached HTML.

type Locale = Intl.LocalesArgument;

function forceDefaultLocale(defaultLocale: string) {
  const pick = (locale: Locale) => locale ?? defaultLocale;
  const toDate = Date.prototype.toLocaleDateString;
  const toString = Date.prototype.toLocaleString;
  const toTime = Date.prototype.toLocaleTimeString;
  vi.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(function (
    this: Date,
    locale?: Locale,
    options?: Intl.DateTimeFormatOptions,
  ) {
    return toDate.call(this, pick(locale), { timeZone: "UTC", ...options });
  });
  vi.spyOn(Date.prototype, "toLocaleString").mockImplementation(function (
    this: Date,
    locale?: Locale,
    options?: Intl.DateTimeFormatOptions,
  ) {
    return toString.call(this, pick(locale), { timeZone: "UTC", ...options });
  });
  vi.spyOn(Date.prototype, "toLocaleTimeString").mockImplementation(function (
    this: Date,
    locale?: Locale,
    options?: Intl.DateTimeFormatOptions,
  ) {
    return toTime.call(this, pick(locale), { timeZone: "UTC", ...options });
  });
}

function SavedResult({ value }: { value: string }) {
  const formatDate = useLocalDateFormatter();
  return <span>Saved {formatDate(value, { kind: "datetime" })}</span>;
}

async function hydrateAcross(
  element: React.ReactElement,
  server: () => void,
  client: () => void,
): Promise<{ errors: unknown[]; container: HTMLElement }> {
  server();
  const html = renderToString(element);
  vi.restoreAllMocks();
  client();

  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.appendChild(container);
  const errors: unknown[] = [];
  await act(async () => {
    hydrateRoot(container, element, {
      onRecoverableError: (error) => errors.push(error),
    });
  });
  return { errors, container };
}

describe("locale-dependent dates hydrate without a text mismatch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("a stored date renders on an en-US server and an en-GB browser", async () => {
    const { errors, container } = await hydrateAcross(
      <small>
        <LocalDate value="2026-11-10T09:00:00.000Z" />
      </small>,
      () => forceDefaultLocale("en-US"),
      () => forceDefaultLocale("en-GB"),
    );
    expect(errors).toEqual([]);
    // After hydration the viewer still gets their own locale.
    expect(container.textContent).toBe("10/11/2026");
  });

  it("a date interpolated into a sentence hydrates across locales", async () => {
    const { errors, container } = await hydrateAcross(
      <SavedResult value="2026-11-10T09:00:00.000Z" />,
      () => forceDefaultLocale("en-US"),
      () => forceDefaultLocale("en-GB"),
    );
    expect(errors).toEqual([]);
    expect(container.textContent).toContain("10/11/2026");
  });

  it("today's date hydrates when the server rendered on another day", async () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    };
    const { errors, container } = await hydrateAcross(
      <time>
        <LocalDate locale="en-GB" options={options} />
      </time>,
      () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-11-29T23:59:00.000Z"));
      },
      () => {
        vi.setSystemTime(new Date("2026-11-30T00:01:00.000Z"));
      },
    );
    expect(errors).toEqual([]);
    expect(container.textContent).toBe("Mon, 30 Nov 2026");
  });
});
