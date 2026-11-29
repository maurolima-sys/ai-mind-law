import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BrainCircuit } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { MonitorBackLink } from "@/components/pocketmind/MonitorBackLink";
import { ProcessingMonitor } from "@/components/pocketmind/ProcessingMonitor";
import { useAnalysisRun } from "@/lib/analysisRunContext";
import { useT } from "@/lib/i18n";
import { loadPreferences } from "@/lib/preferences";

export const Route = createFileRoute("/monitor")({
  head: () => ({
    meta: [{ title: "Processing — PocketMind AI" }],
  }),
  component: ProcessingRunPage,
});

function ProcessingRunPage() {
  const t = useT();
  const navigate = useNavigate();
  const { run, abortController, setRunStatus, clearRun } = useAnalysisRun();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const cancelTriggerRef = useRef<HTMLButtonElement>(null);
  const preferences = loadPreferences();
  const sectionSoundEnabled = preferences.sectionSoundEnabled;

  useEffect(() => {
    const root = document.documentElement;
    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const dark =
        preferences.theme === "dark" ||
        (preferences.theme === "system" && systemPreference.matches);
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };

    applyTheme();
    if (preferences.theme !== "system") return;
    systemPreference.addEventListener("change", applyTheme);
    return () => systemPreference.removeEventListener("change", applyTheme);
  }, [preferences.theme]);

  // The run lives only in memory, so a reload or a new tab finds none. Go
  // back to Processing (where runs start and the latest result is listed),
  // not the dashboard. Defer one tick so React can flush the startRun state
  // update before this effect evaluates.
  useEffect(() => {
    if (run) return;
    const id = setTimeout(() => {
      void navigate({ to: "/processing", replace: true });
    }, 50);
    return () => clearTimeout(id);
  }, [run, navigate]);

  if (!run) return null;

  function handleCancelRequest() {
    setShowCancelDialog(true);
  }

  function handleCancelConfirm() {
    abortController?.abort();
    setRunStatus(run!.documentId, "cancelled", undefined, t("monitor_cancelled_message"));
    setShowCancelDialog(false);
  }

  function handleCancelDismiss() {
    setShowCancelDialog(false);
    cancelTriggerRef.current?.focus();
  }

  function handleBackToProcessing() {
    void navigate({ to: "/processing", search: { doc: run!.documentId } });
  }

  function handleOpenResults() {
    const docId = run!.documentId;
    void navigate({ to: "/analysis/$docId", params: { docId } }).then(() => clearRun());
  }

  const monitorStatus =
    run.status === "cancelled"
      ? ("failed" as const)
      : (run.status as "running" | "waiting" | "failed" | "completed");

  return (
    <div className="pm-run-page">
      <header className="pm-run-header">
        <Link to="/" className="pm-run-header-brand">
          <span className="pm-brand-mark" aria-hidden="true">
            <BrainCircuit size={21} strokeWidth={2.2} />
          </span>
          <span className="pm-run-header-copy">
            <strong>PocketMind AI</strong>
            <small>Tender intelligence</small>
          </span>
        </Link>
        <span className="pm-run-header-sep" aria-hidden="true">
          ·
        </span>
        <span className="pm-run-header-section">{t("nav_processing")}</span>
        <MonitorBackLink
          status={run.status}
          onOpenResults={handleOpenResults}
          processingLink={
            <Link
              to="/processing"
              search={{ doc: run.documentId }}
              className="pm-run-back"
              aria-label={t("monitor_back_to_processing")}
            >
              ← {t("monitor_back_to_processing")}
            </Link>
          }
        />
      </header>

      <main className="pm-run-main" aria-labelledby="pm-monitor-title">
        <ProcessingMonitor
          monitor={{
            documentId: run.documentId,
            documentName: run.documentName,
            status: monitorStatus,
            events: run.events,
            ...(run.startedAt !== undefined ? { startedAt: run.startedAt } : {}),
            ...(run.result ? { result: run.result } : {}),
            ...(run.errorMessage ? { errorMessage: run.errorMessage } : {}),
          }}
          onOpenResults={handleOpenResults}
          onBackToProcessing={handleBackToProcessing}
          sectionSoundEnabled={sectionSoundEnabled}
          {...(run.status === "running" || run.status === "waiting"
            ? { onCancel: handleCancelRequest }
            : {})}
        />
      </main>

      {showCancelDialog && (
        <div
          className="pm-cancel-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pm-cancel-title"
        >
          <div className="pm-cancel-dialog">
            <h2 id="pm-cancel-title">{t("monitor_cancel_title")}</h2>
            <p>{t("monitor_cancel_body")}</p>
            <div className="pm-cancel-dialog-actions">
              <button
                type="button"
                className="pm-button pm-button--outline"
                onClick={handleCancelDismiss}
              >
                {t("monitor_cancel_dismiss")}
              </button>
              <button
                type="button"
                className="pm-button pm-button--primary"
                style={{ background: "var(--pm-red, #dc2626)" }}
                onClick={handleCancelConfirm}
              >
                {t("monitor_cancel_confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
