import { useCallback, useSyncExternalStore } from "react";

type DateValue = string | number | Date;

export interface LocalDateFormat {
  kind?: "date" | "datetime" | "time";
  locale?: string | string[];
  options?: Intl.DateTimeFormatOptions;
}

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true afterwards (and on every
 * client-only render). Locale and time zone differ between the server and
 * the browser, so anything formatted with them must wait for this — or React
 * reports a text mismatch (#418) and re-renders the tree on the client.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * The server and the hydrating client must print the same text, so before
 * hydration a stored date is shown as its UTC ISO form, which depends on
 * neither locale nor time zone, and "now" (no value) is left empty.
 */
function stableDate(value: DateValue | undefined, kind: LocalDateFormat["kind"]): string {
  if (value === undefined) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const iso = date.toISOString();
  if (kind === "time") return `${iso.slice(11, 16)} UTC`;
  if (kind === "datetime") return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
  return iso.slice(0, 10);
}

export function formatLocalDate(
  value: DateValue | undefined,
  format: LocalDateFormat = {},
): string {
  const date = value === undefined ? new Date() : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const { kind = "date", locale, options } = format;
  if (kind === "datetime") return date.toLocaleString(locale, options);
  if (kind === "time") return date.toLocaleTimeString(locale, options);
  return date.toLocaleDateString(locale, options);
}

/** For dates interpolated into strings (e.g. `t(key, { date })`): hydration-safe. */
export function useLocalDateFormatter() {
  const hydrated = useHydrated();
  return useCallback(
    (value: DateValue | undefined, format: LocalDateFormat = {}) =>
      hydrated ? formatLocalDate(value, format) : stableDate(value, format.kind),
    [hydrated],
  );
}

/** A date in the viewer's locale and time zone. Omit `value` for "now". */
export function LocalDate({ value, ...format }: LocalDateFormat & { value?: DateValue }) {
  const formatDate = useLocalDateFormatter();
  return <>{formatDate(value, format)}</>;
}
