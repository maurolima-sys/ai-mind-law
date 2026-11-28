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
import { analyzeTender } from "@/lib/services/tenderAnalysis";

const validResponse = JSON.stringify({
  summary: "Test",
  requirements: [],
  deadlines: [],
  specifications: [],
  risks: [],
  missing: [],
  inconsistencies: [],
});

beforeEach(() => mocks.createTenderModel.mockReset());
afterEach(() => {
  vi.useRealTimers();
  resetDailyQuotaExhaustedSession();
});

describe("fallback chain start model", () => {
  it("starts at the requested model and skips earlier models while later ones answer", async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const request = generateWithModelFallback(
      "cloud",
      async (modelName) => {
        calls.push(modelName);
        if (modelName === SECONDARY_GEMINI_MODEL) throw { customErrorData: { status: 500 } };
        return "ok";
      },
      { firstModel: SECONDARY_GEMINI_MODEL },
    );
    await vi.runAllTimersAsync();
    await expect(request).resolves.toMatchObject({ modelName: TERTIARY_GEMINI_MODEL });
    expect(calls).toEqual([SECONDARY_GEMINI_MODEL, TERTIARY_GEMINI_MODEL]);
  });

  it("falls back to earlier models when the start model fails", async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const request = generateWithModelFallback(
      "cloud",
      async (modelName) => {
        calls.push(modelName);
        if (modelName === TERTIARY_GEMINI_MODEL) throw { customErrorData: { status: 503 } };
        return "ok";
      },
      { firstModel: TERTIARY_GEMINI_MODEL },
    );
    await vi.runAllTimersAsync();
    await expect(request).resolves.toMatchObject({ modelName: PRIMARY_GEMINI_MODEL });
    expect(calls).toEqual([TERTIARY_GEMINI_MODEL, PRIMARY_GEMINI_MODEL]);
  });

  it("keeps the full chain when no start model is given", async () => {
    const calls: string[] = [];
    await generateWithModelFallback("cloud", async (modelName) => {
      calls.push(modelName);
      return "ok";
    });
    expect(calls).toEqual([PRIMARY_GEMINI_MODEL]);
  });
});

describe("analysis remembers the cloud model that answered", () => {
  it("starts later sections at the fallback model instead of retrying the failed primary", async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    mocks.createTenderModel.mockImplementation((_preference: string, modelName?: string) => {
      const name = modelName ?? PRIMARY_GEMINI_MODEL;
      return {
        model: {
          initializeDeviceModel: async () => {},
          generateContent: vi.fn(async () => {
            calls.push(name);
            if (name === PRIMARY_GEMINI_MODEL) throw { customErrorData: { status: 503 } };
            return { response: { inferenceSource: "in_cloud", text: () => validResponse } };
          }),
        },
      };
    });

    const analysis = analyzeTender(["a".repeat(10_000), "b".repeat(10_000)], "cloud", () => {});
    await vi.runAllTimersAsync();
    const result = await analysis;

    expect(result.executionReport?.sections).toHaveLength(2);
    // Section 1 pays for the failed primary once; section 2 starts at the model that answered.
    expect(calls).toEqual([PRIMARY_GEMINI_MODEL, SECONDARY_GEMINI_MODEL, SECONDARY_GEMINI_MODEL]);
  });
});
