import { describe, expect, it } from "vitest";

import { findMissingEvidence, reconcileMissing } from "@/lib/services/missingReconciliation";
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

describe("findMissingEvidence", () => {
  // Regression from a real scanned RFP: the delivery address, the scored
  // evaluation criteria, the clarification e-mail and the bond requirement
  // were all on the pages, yet each was listed as missing. The fixture text
  // below is invented; it only mirrors the shape of that document.
  const pages = [
    "Sealed proposals shall be delivered to:\nTown Hall Projects Office\n42 Maple Rd\nSpringfield, ME 04000",
    "All questions must be submitted in writing to clerk@springfield.example.org no later than May 2.",
    "Selection criteria\nTeam qualifications and value: 60 points\nFees: 40 points\nPerformance and payment bonds will be required; the premium shall be included in the price.",
  ];
  const locations = ["Page 1", "Page 2", "Page 3"];

  it("points each contradicted missing item to the page that answers it", () => {
    const missing = [
      "Complete physical delivery address for proposals",
      "Evaluation criteria and their weights",
      "Contact procedure for clarification questions",
      "Bonding requirements",
    ];
    const hints = findMissingEvidence(missing, pages, locations, true);
    expect(hints.map((hint) => [hint.item, hint.topic, hint.page])).toEqual([
      ["Complete physical delivery address for proposals", "address", 1],
      ["Evaluation criteria and their weights", "evaluation", 3],
      ["Contact procedure for clarification questions", "contact", 2],
      ["Bonding requirements", "bonding", 3],
    ]);
    expect(hints[0]?.excerpt).toContain("42 Maple Rd");
    expect(hints[2]?.excerpt).toContain("clerk@springfield.example.org");
  });

  it("recognises Portuguese and Spanish wording", () => {
    const hints = findMissingEvidence(
      ["Critérios de avaliação e respetivos pesos", "Requisitos de garantía (fianza)"],
      pages,
      locations,
      true,
    );
    expect(hints.map((hint) => hint.topic)).toEqual(["evaluation", "bonding"]);
    const contact = findMissingEvidence(
      ["Procedimento de contacto para esclarecimentos", "Dirección de entrega de las ofertas"],
      pages,
      locations,
      true,
    );
    expect(contact.map((hint) => hint.topic)).toEqual(["contact", "address"]);
  });

  it("finds scored criteria whose point values are paragraphs apart", () => {
    const spread = [
      `Team value (50 points): ${"Names and qualifications of the team members. ".repeat(20)}\nFees (50 points): a fixed fee proposal.`,
    ];
    const [hint] = findMissingEvidence(["Detailed evaluation criteria"], spread, ["Page 1"], true);
    expect(hint?.topic).toBe("evaluation");
  });

  it("does not flag details the pages do not answer", () => {
    const missing = [
      "Bond amount or percentage",
      "Name of the contact person",
      "Estimated contract value",
      "Website address for addenda",
    ];
    expect(findMissingEvidence(missing, pages, locations, true)).toEqual([]);
  });

  it("does not flag anything when the pages lack the evidence", () => {
    const bare = ["Proposals are due in June.", "The project is a new public building."];
    const missing = ["Delivery address", "Evaluation criteria", "Contact for questions", "Bonding"];
    expect(findMissingEvidence(missing, bare, ["Page 1", "Page 2"], true)).toEqual([]);
  });

  it("leaves the page unset when pagination is not verified", () => {
    const [hint] = findMissingEvidence(["Bonding requirements"], pages, locations, false);
    expect(hint?.page).toBeNull();
    expect(hint?.sourceLocation).toBe("Page 3");
  });
});
