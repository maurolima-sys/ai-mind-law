import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createTenderModel: vi.fn() }));
vi.mock("@/lib/services/firebaseAi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/firebaseAi")>()),
  createTenderModel: mocks.createTenderModel,
}));

import { ON_DEVICE_GENERATION_TIMEOUT_MS } from "@/lib/services/firebaseAi";
import { analyzeTender, type AnalysisProgressEvent } from "@/lib/services/tenderAnalysis";

const validResponse = JSON.stringify({
  summary: "Test",
  requirements: [],
  deadlines: [],
  specifications: [],
  risks: [],
  missing: [],
  inconsistencies: [],
});

function sourceOf(prompt: string) {
  return (prompt.split("SOURCE TEXT:\n")[1] ?? "").replace(
    /^--- SOURCE INDEX 1 · Page 1 ---\n/,
    "",
  );
}

function localModel(generate: (prompt: string) => Promise<unknown>) {
  return {
    initializeDeviceModel: async () => {},
    generateContent: vi.fn(generate),
  };
}

beforeEach(() => {
  mocks.createTenderModel.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("on-device generation timeout recovery (local-only mode)", () => {
  it("splits a timed-out section and retries it on this device, never in the cloud", async () => {
    const text = "a".repeat(1500) + "b".repeat(1500);
    const accepted: string[] = [];
    const model = localModel((prompt) => {
      const source = sourceOf(prompt);
      // The full section stalls past the on-device timeout; halves answer.
      if (source.length > 2000) return new Promise(() => {});
      accepted.push(source);
      return Promise.resolve({
        response: { inferenceSource: "on_device", text: () => validResponse },
      });
    });
    mocks.createTenderModel.mockReturnValue({ model });
    const events: AnalysisProgressEvent[] = [];

    const analysis = analyzeTender(
      [text],
      "local",
      () => {},
      () => {},
      {
        onEvent: (event) => events.push(event),
      },
    );
    await vi.advanceTimersByTimeAsync(ON_DEVICE_GENERATION_TIMEOUT_MS + 1_000);
    const result = await analysis;

    expect(result.processingSource).toBe("on-device");
    expect(accepted.join("")).toBe(text);
    expect(mocks.createTenderModel.mock.calls.every(([mode]) => mode === "local")).toBe(true);
    expect(events).toContainEqual({ type: "local-split", section: 1, newTotal: 2 });
  });

  it("stops after two splits and reports the timeout instead of retrying forever", async () => {
    const model = localModel(() => new Promise(() => {}));
    mocks.createTenderModel.mockReturnValue({ model });

    const analysis = analyzeTender(["c".repeat(3000)], "local", () => {});
    const outcome = analysis.then(
      () => "resolved",
      (error: Error) => error.message,
    );
    // 180 s (full) + 45 s (first half) + 45 s (first quarter) + buffer
    await vi.advanceTimersByTimeAsync(ON_DEVICE_GENERATION_TIMEOUT_MS + 45_000 * 2 + 5_000);

    expect(await outcome).toMatch(/timed out/i);
    // Full-size attempt, then first half, then first quarter — MAX_ON_DEVICE_TIMEOUT_SPLITS = 2.
    expect(model.generateContent).toHaveBeenCalledTimes(3);
  });
});
