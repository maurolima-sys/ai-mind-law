import { describe, expect, it } from "vitest";

import { findAnalysisItems } from "@/components/pocketmind/PocketMindApp";
import type { Analysis } from "@/lib/types";

const t = (key: string, vars?: Record<string, string | number>) =>
  vars ? `${key}:${JSON.stringify(vars)}` : key;

const analysis = (overrides: Partial<Analysis> = {}): Analysis => ({
  mode: "cloud",
  engine: "test",
  summary: "",
  requirements: [],
  deadlines: [],
  specifications: [],
  risks: [],
  missing: ["Bonding requirements", "Estimated contract value"],
  inconsistencies: [],
  generatedAt: "2026-11-30T00:00:00.000Z",
  ...overrides,
});

describe("findAnalysisItems — missing items the pages may answer", () => {
  it("attaches page and excerpt to a flagged missing item and asks for review", () => {
    const items = findAnalysisItems(
      analysis({
        missingEvidence: [
          {
            item: "Bonding requirements",
            topic: "bonding",
            page: 3,
            sourceLocation: "Page 3",
            excerpt: "Performance and payment bonds will be required.",
          },
        ],
      }),
      t as never,
    );
    const bonding = items.find((item) => item.title === "Bonding requirements");
    expect(bonding).toMatchObject({
      kind: "Missing information",
      page: 3,
      excerpt: "Performance and payment bonds will be required.",
      verified: false,
    });
    expect(bonding?.description).toContain("finding_missing_possibly_answered");
  });

  it("keeps unflagged missing items unchanged", () => {
    const items = findAnalysisItems(analysis(), t as never);
    const value = items.find((item) => item.title === "Estimated contract value");
    expect(value).toMatchObject({ page: null, excerpt: null, description: "finding_missing_desc" });
  });
});
