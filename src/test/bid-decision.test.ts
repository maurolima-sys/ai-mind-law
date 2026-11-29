import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { BID_DECISION_MAX_RATIONALE_LENGTH, createBidDecision } from "@/lib/services/bidDecision";
import {
  deleteDocumentRecord,
  loadLocalWorkspace,
  saveBidDecisionRecord,
  saveLocalWorkspaceState,
} from "@/lib/services/localWorkspace";

function deleteWorkspace() {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("pocketmind-local-workspace");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

const now = new Date("2026-11-29T18:00:00.000Z");

describe("human bid decision", () => {
  beforeEach(deleteWorkspace);

  it("requires a rationale for Go with conditions and No-go, not for Go", () => {
    expect(createBidDecision("go", "", now)).toEqual({
      status: "go",
      rationale: "",
      updatedAt: now.toISOString(),
    });
    expect(createBidDecision("go-with-conditions", "   ", now)).toBeNull();
    expect(createBidDecision("no-go", "", now)).toBeNull();
    expect(createBidDecision("no-go", "  Insurance cap too high  ", now)?.rationale).toBe(
      "Insurance cap too high",
    );
    expect(
      createBidDecision("go", "x".repeat(BID_DECISION_MAX_RATIONALE_LENGTH + 1), now),
    ).toBeNull();
  });

  it("is saved per document, survives a reload and keeps other workspace state", async () => {
    await saveLocalWorkspaceState({
      reviews: { "doc-a:r1": { status: "reviewed", notes: "kept" } },
      evidenceMatches: [],
      evidenceLinks: [],
      activities: [],
    });
    await saveBidDecisionRecord("doc-a", createBidDecision("no-go", "Bond not available", now));
    await saveBidDecisionRecord("doc-b", createBidDecision("go", "", now));

    const workspace = await loadLocalWorkspace();
    expect(workspace.bidDecisions?.["doc-a"]?.status).toBe("no-go");
    expect(workspace.bidDecisions?.["doc-b"]?.status).toBe("go");
    expect(workspace.reviews["doc-a:r1"]?.notes).toBe("kept");
  });

  it("can be cleared, and is removed with its document only", async () => {
    await saveBidDecisionRecord("doc-a", createBidDecision("go", "", now));
    await saveBidDecisionRecord("doc-b", createBidDecision("go", "", now));
    await saveBidDecisionRecord("doc-a", null);
    expect((await loadLocalWorkspace()).bidDecisions?.["doc-a"]).toBeUndefined();

    await saveBidDecisionRecord("doc-a", createBidDecision("go", "", now));
    await deleteDocumentRecord("doc-a");
    const workspace = await loadLocalWorkspace();
    expect(workspace.bidDecisions?.["doc-a"]).toBeUndefined();
    expect(workspace.bidDecisions?.["doc-b"]?.status).toBe("go");
  });

  it("loads older workspaces that have no decisions yet", async () => {
    await saveLocalWorkspaceState({
      reviews: {},
      evidenceMatches: [],
      evidenceLinks: [],
      activities: [],
    });
    expect((await loadLocalWorkspace()).bidDecisions).toEqual({});
  });
});
