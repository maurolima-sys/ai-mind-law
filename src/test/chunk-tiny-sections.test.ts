import { describe, expect, it } from "vitest";

import {
  chunkTenderText,
  MIN_SECTION_CHARACTERS,
  ON_DEVICE_CHUNK_CHARACTERS,
} from "@/lib/services/tenderAnalysis";

const body = (seed: string, length: number) =>
  `${seed} `.repeat(Math.ceil(length / (seed.length + 1))).slice(0, length);
const chunkLength = (chunk: ReturnType<typeof chunkTenderText>[number]) =>
  chunk.pages.reduce((total, page) => total + page.text.length, 0);

// A production RFP produced a 31-character first section (the cover-letter
// title before the first heading). The on-device model spent its whole
// 180 s timeout on it, and it was too small to split and retry.
describe("tiny sections", () => {
  it("merges a title-only section into the next section instead of analysing it alone", () => {
    const text = `Design Build RFP Cover Letter\nINTRODUCTION TO THE PROJECT\n${body("Bidders must submit a proposal.", 2_800)}`;

    const chunks = chunkTenderText([text], ["Page 1"], ON_DEVICE_CHUNK_CHARACTERS);

    expect(chunks.every((chunk) => chunkLength(chunk) >= MIN_SECTION_CHARACTERS)).toBe(true);
    expect(chunks.flatMap((chunk) => chunk.pages.map((page) => page.text)).join("")).toBe(text);
    expect(chunks[0]?.pages[0]?.text).toContain("Design Build RFP Cover Letter");
  });

  it("merges a trailing tiny section into the previous one", () => {
    const text = `INTRODUCTION TO THE PROJECT\n${body("Scope of work.", 1_500)}\nCONTACT DETAILS\nEmail the owner.`;

    const chunks = chunkTenderText([text], ["Page 1"], ON_DEVICE_CHUNK_CHARACTERS);

    expect(chunks).toHaveLength(1);
    expect(chunks.flatMap((chunk) => chunk.pages.map((page) => page.text)).join("")).toBe(text);
  });

  it("never merges past the section size limit", () => {
    const text = `Short preface\nINTRODUCTION TO THE PROJECT\n${body("Long text.", ON_DEVICE_CHUNK_CHARACTERS - 30)}`;

    const chunks = chunkTenderText([text], ["Page 1"], ON_DEVICE_CHUNK_CHARACTERS);

    expect(chunks.every((chunk) => chunkLength(chunk) <= ON_DEVICE_CHUNK_CHARACTERS)).toBe(true);
    expect(chunks.flatMap((chunk) => chunk.pages.map((page) => page.text)).join("")).toBe(text);
  });

  it("keeps a whole document that is itself shorter than the minimum as one section", () => {
    const chunks = chunkTenderText(["A one-line notice."], ["Page 1"], ON_DEVICE_CHUNK_CHARACTERS);
    expect(chunks).toHaveLength(1);
  });
});
