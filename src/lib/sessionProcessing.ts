import type { InferencePreference } from "@/lib/types";

/**
 * The processing mode and cloud consent chosen for one document in this
 * browser tab.
 *
 * Every screen route mounts its own PocketMindApp, so component state alone
 * is lost when the user moves between Processing and Analysis. This keeps the
 * last choice in module memory for the life of the page: it is never written
 * to localStorage, sessionStorage or IndexedDB ("Consent is never saved"), it
 * is gone after a reload, and it applies only to the document it was given
 * for. Switching document or mode clears consent as before.
 */
export type SessionProcessing = {
  documentId: string;
  choice: "demo" | InferencePreference;
  cloudConsent: boolean;
};

let current: SessionProcessing | null = null;

export function rememberSessionProcessing(next: SessionProcessing): void {
  // Server renders share module state across requests; only the browser keeps it.
  if (typeof window === "undefined") return;
  current = { ...next };
}

export function recallSessionProcessing(documentId: string): SessionProcessing | null {
  if (typeof window === "undefined") return null;
  return current && current.documentId === documentId ? { ...current } : null;
}

export function forgetSessionProcessing(): void {
  current = null;
}
