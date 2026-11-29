import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it } from "vitest";

import { buildDemoDocument, DEMO_DOC_ID, restoreDemoDocument } from "@/data/sampleTender";
import { loadLocalWorkspace, saveDocumentRecord } from "@/lib/services/localWorkspace";
import type { DocumentRecord } from "@/lib/types";

function deleteWorkspace() {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("pocketmind-local-workspace");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// "View analysis results" opens /analysis/demo-tender, which mounts a new app
// instance and reloads the workspace. A live analysis of the built-in sample
// was never saved, so that screen showed the prepared demo analysis instead
// of the result the person had just waited for.
describe("live analysis of the built-in sample", () => {
  beforeEach(deleteWorkspace);

  it("is still shown after the workspace is reloaded", async () => {
    const demo = buildDemoDocument();
    const live: DocumentRecord = {
      ...demo,
      analysis: {
        ...demo.analysis!,
        mode: "hybrid",
        engine: "Firebase AI Logic · cloud",
        generatedAt: "2026-11-29T16:46:00.000Z",
      },
    };

    await saveDocumentRecord(live);
    const workspace = await loadLocalWorkspace();
    const restored = restoreDemoDocument(
      workspace.documents.find((document) => document.id === DEMO_DOC_ID),
    );

    expect(restored.analysis?.mode).toBe("hybrid");
    expect(restored.analysis?.generatedAt).toBe("2026-11-29T16:46:00.000Z");
    expect(restored.source).toBe("demo");
  });

  it("keeps the prepared analysis when no live run was saved", async () => {
    await saveDocumentRecord(buildDemoDocument());
    const workspace = await loadLocalWorkspace();

    expect(workspace.documents.some((document) => document.id === DEMO_DOC_ID)).toBe(false);
    expect(restoreDemoDocument(undefined).analysis?.mode).toBe("demo");
  });
});
