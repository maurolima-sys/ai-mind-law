import type { ReactNode } from "react";

import type { RunStatus } from "@/lib/analysisRunContext";

/**
 * Header link on the processing monitor: back to Processing while a run is
 * running, waiting, failed or cancelled. After a completed run the header is
 * empty, because the monitor's own primary "View analysis results" button,
 * beside the status, is the single way forward.
 */
export function MonitorBackLink({
  status,
  processingLink,
}: {
  status: RunStatus;
  onOpenResults?: () => void;
  processingLink: ReactNode;
}) {
  if (status === "completed") return null;
  return <>{processingLink}</>;
}
