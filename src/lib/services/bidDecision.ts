import type { BidDecision, BidDecisionStatus } from "@/lib/types";

export const BID_DECISION_MAX_RATIONALE_LENGTH = 2_000;

export function createBidDecision(
  status: BidDecisionStatus,
  rationale: string,
  now = new Date(),
): BidDecision | null {
  const normalizedRationale = rationale.trim();
  if (normalizedRationale.length > BID_DECISION_MAX_RATIONALE_LENGTH) return null;
  if ((status === "go-with-conditions" || status === "no-go") && !normalizedRationale) return null;

  return {
    status,
    rationale: normalizedRationale,
    updatedAt: now.toISOString(),
  };
}
