import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createTenderModel: vi.fn() }));
vi.mock("@/lib/services/firebaseAi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/firebaseAi")>()),
  createTenderModel: mocks.createTenderModel,
}));

import {
  generateWithModelFallback,
  PRIMARY_GEMINI_MODEL,
  resetDailyQuotaExhaustedSession,
  SECONDARY_GEMINI_MODEL,
  TERTIARY_GEMINI_MODEL,
} from "@/lib/services/firebaseAi";
import { analyzeTender, withStageTimings } from "@/lib/services/tenderAnalysis";
import type { AttemptTrace } from "@/lib/types";

const validResponse = JSON.stringify({
  summary: "Test",
  requirements: [],
  deadlines: [],
  specifications: [],
  risks: [],
  missing: [],
  inconsistencies: [],
});

function model(source: string) {
  return {
    initializeDeviceModel: async (progress: (value: number) => void) => progress(1),
    generateContent: vi.fn().mockResolvedValue({
      response: { inferenceSource: source, text: () => validResponse },
    }),
  };
}

beforeEach(() => mocks.createTenderModel.mockReset());
afterEach(() => {
  vi.useRealTimers();
  resetDailyQuotaExhaustedSession();
});

describe("per-attempt traces in the model fallback chain", () => {
  it("reports each cloud attempt with model, outcome, HTTP status and duration", async () => {
    vi.useFakeTimers();
    const attempts: AttemptTrace[] = [];
    const request = generateWithModelFallback(
      "cloud",
      (modelName) => {
        if (modelName === PRIMARY_GEMINI_MODEL) return new Promise<string>(() => {});
        if (modelName === SECONDARY_GEMINI_MODEL)
          return Promise.reject({ customErrorData: { status: 503 } });
        return Promise.resolve("ok");
      },
      { onAttempt: (trace) => attempts.push(trace) },
    );
    await vi.runAllTimersAsync();
    await expect(request).resolves.toMatchObject({ modelName: TERTIARY_GEMINI_MODEL });

    expect(attempts.map(({ model, outcome, status }) => ({ model, outcome, status }))).toEqual([
      { model: PRIMARY_GEMINI_MODEL, outcome: "timeout", status: undefined },
      { model: SECONDARY_GEMINI_MODEL, outcome: "http-error", status: 503 },
      { model: TERTIARY_GEMINI_MODEL, outcome: "success", status: undefined },
    ]);
    expect(attempts[0]?.durationMs).toBeGreaterThanOrEqual(50_000);
    expect(attempts.every((trace) => trace.durationMs >= 0)).toBe(true);
  });

  it("reports on-device attempts under the on-device label", async () => {
    const attempts: AttemptTrace[] = [];
    await generateWithModelFallback("local", async () => "ok", {
      onAttempt: (trace) => attempts.push(trace),
    });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ model: "on-device", outcome: "success" });
  });
});

describe("analysis execution report timings", () => {
  it("records attempts, prompt/response sizes and stage timings per section", async () => {
    const cloudModel = model("in_cloud");
    mocks.createTenderModel.mockReturnValue({ model: cloudModel });

    const result = await analyzeTender(["Bidders must submit a bond."], "cloud", () => {});
    const report = result.executionReport;
    const section = report?.sections[0];

    expect(section?.attemptLog).toEqual([
      expect.objectContaining({ model: PRIMARY_GEMINI_MODEL, outcome: "success" }),
    ]);
    const prompt = cloudModel.generateContent.mock.calls[0]?.[0] as string;
    expect(section?.promptChars).toBe(prompt.length);
    expect(section?.responseChars).toBe(validResponse.length);
    expect(report?.stages?.deviceInitMs).toBeUndefined();
    expect(report?.stages?.evidenceMs).toBeGreaterThanOrEqual(0);
  });

  it("records the on-device initialization time in local mode", async () => {
    mocks.createTenderModel.mockReturnValue({ model: model("on_device") });
    const result = await analyzeTender(["Local text."], "local", () => {});
    expect(result.executionReport?.stages?.deviceInitMs).toBeGreaterThanOrEqual(0);
  });

  it("merges extraction and OCR timings without dropping existing stages", async () => {
    mocks.createTenderModel.mockReturnValue({ model: model("in_cloud") });
    const analysis = await analyzeTender(["Text."], "cloud", () => {});
    const merged = withStageTimings(analysis, { extractMs: 1200, ocrMs: 3400 });

    expect(merged.executionReport?.stages).toMatchObject({ extractMs: 1200, ocrMs: 3400 });
    expect(merged.executionReport?.stages?.evidenceMs).toBe(
      analysis.executionReport?.stages?.evidenceMs,
    );
    const { executionReport: _ignored, ...withoutReport } = analysis;
    expect(withStageTimings(withoutReport, { extractMs: 5 })).toEqual(withoutReport);
  });
});
