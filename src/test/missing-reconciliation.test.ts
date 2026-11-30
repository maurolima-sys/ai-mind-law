import { describe, expect, it } from "vitest";

import { reconcileMissing } from "@/lib/services/missingReconciliation";
import type { Deadline } from "@/lib/types";

const deadline = (overrides: Partial<Deadline> = {}): Deadline => ({
  id: "d1",
  description: "Proposals must be submitted by",
  date: "2023-06-08",
  relatedRequirement: null,
  evidence: { page: 1, excerpt: "Proposals are due June 8, 2023", verified: true },
  ...overrides,
});

describe("reconcileMissing", () => {
  // Regression: each section reports what it cannot see, and the merge only
  // concatenated those lists, so a submission deadline found with evidence in
  // one section still appeared under "Missing" because another section lacked it.
  it("drops a missing submission deadline that another section found with page evidence", () => {
    const missing = ["Data limite de entrega das propostas", "Valor estimado do contrato"];
    const deadlines = [deadline({ description: "Data de entrega das propostas" })];
    expect(reconcileMissing(missing, deadlines)).toEqual(["Valor estimado do contrato"]);
  });

  it("works for English and Spanish wording", () => {
    expect(reconcileMissing(["Proposal submission deadline"], [deadline()])).toEqual([]);
    expect(
      reconcileMissing(
        ["Fecha límite de presentación de ofertas"],
        [deadline({ description: "Presentación de ofertas" })],
      ),
    ).toEqual([]);
  });

  it("keeps the item when the found deadline has no verified page evidence", () => {
    const missing = ["Proposal submission deadline"];
    const unverified = deadline({ evidence: { page: null, excerpt: null, verified: false } });
    expect(reconcileMissing(missing, [unverified])).toEqual(missing);
  });

  it("keeps the item when the found deadline has no date", () => {
    const missing = ["Proposal submission deadline"];
    expect(reconcileMissing(missing, [deadline({ date: null })])).toEqual(missing);
  });

  it("keeps other missing deadlines, such as the question deadline", () => {
    const missing = ["Deadline for written questions"];
    expect(reconcileMissing(missing, [deadline()])).toEqual(missing);
  });

  it("keeps the item when the only deadline found is not a submission deadline", () => {
    const missing = ["Proposal submission deadline"];
    const siteVisit = deadline({ description: "Mandatory site visit" });
    expect(reconcileMissing(missing, [siteVisit])).toEqual(missing);
  });
});
