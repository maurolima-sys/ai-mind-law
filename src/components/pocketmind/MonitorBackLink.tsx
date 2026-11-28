import type { ReactNode } from "react";

import type { RunStatus } from "@/lib/analysisRunContext";
import { useT } from "@/lib/i18n";

/**
 * Header link on the processing monitor. After a completed run, "back" means
 * the finished analysis; otherwise (running, failed or cancelled) it means
 * the Processing screen.
 */
export function MonitorBackLink({
  status,
  onOpenResults,
  processingLink,
}: {
  status: RunStatus;
  onOpenResults: () => void;
  processingLink: ReactNode;
}) {
  const t = useT();
  if (status !== "completed") return <>{processingLink}</>;
  return (
    <button type="button" className="pm-run-back" onClick={onOpenResults}>
      ← {t("monitor_view_results")}
    </button>
  );
}
