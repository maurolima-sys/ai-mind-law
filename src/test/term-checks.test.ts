import { describe, expect, it } from "vitest";

import { scanDocumentTerms, type TermRule } from "@/lib/services/termChecks";

const rules: TermRule[] = [
  { term: "shall", category: "obligation" },
  { term: "obrigatório", category: "obligation" },
  { term: "no inferior a", category: "threshold" },
  { term: "inferior", category: "risk" },
];

describe("deterministic term checks", () => {
  it("counts repeated matches per source and keeps the source location", () => {
    const [shall] = scanDocumentTerms(
      ["The bidder shall attend. It SHALL sign.", "Nothing here.", "Supplier shall pay."],
      ["Page 1", "Page 2", "Sheet Prices, row 4"],
      rules,
    );

    expect(shall?.count).toBe(3);
    expect(shall?.sourceCount).toBe(2);
    expect(shall?.locations.map((location) => [location.sourceLocation, location.count])).toEqual([
      ["Page 1", 2],
      ["Sheet Prices, row 4", 1],
    ]);
    expect(shall?.locations[0]?.sourceIndex).toBe(1);
    expect(shall?.locations[1]?.sourceIndex).toBe(3);
  });

  it("cuts excerpts at word boundaries, never mid-word", () => {
    const before = "electrical contractor licence issued by the State Electrical Safety Board 2.2";
    const after = "attend the mandatory site briefing held at the Northbridge depot on 8 January";
    const [shall] = scanDocumentTerms([`${before} Tenderers shall ${after}`], ["Page 1"], rules);
    const excerpt = shall?.locations[0]?.excerpt ?? "";
    const words = new Set(`${before} Tenderers shall ${after}`.split(" "));

    expect(excerpt).toContain("Tenderers shall attend");
    const body = excerpt.replace(/^…/, "").replace(/…$/, "").trim();
    const [first, ...rest] = body.split(" ");
    expect(words.has(first ?? "")).toBe(true);
    expect(words.has(rest.at(-1) ?? "")).toBe(true);
  });

  it("matches whole words only, around punctuation", () => {
    const results = scanDocumentTerms(["(shall), shall. marshall shallow"], [], rules);
    expect(results.find((result) => result.term === "shall")?.count).toBe(2);
  });

  it("matches accented terms regardless of case and Unicode form", () => {
    const decomposed = "É OBRIGATÓRIO".normalize("NFD");
    const results = scanDocumentTerms([decomposed], [], rules);
    expect(results.find((result) => result.term === "obrigatório")?.count).toBe(1);
  });

  it("prefers the longer phrase when terms overlap", () => {
    const results = scanDocumentTerms(["Precio no inferior a 10."], [], rules);
    expect(results.find((result) => result.term === "no inferior a")?.count).toBe(1);
    expect(results.find((result) => result.term === "inferior")).toBeUndefined();
  });

  it("skips empty sources and returns nothing when no term is present", () => {
    expect(scanDocumentTerms(["", "   ", "plain text"], [], rules)).toEqual([]);
    expect(scanDocumentTerms([], [], rules)).toEqual([]);
  });
});
