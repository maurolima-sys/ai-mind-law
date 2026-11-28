import { describe, expect, it } from "vitest";

import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";

// The OCR server function reads LLAMACLOUD_API_KEY from the server environment
// (src/lib/services/ocr.functions.ts); it does not use a Lovable connector.
describe("external OCR setup message", () => {
  it.each([
    ["en", en],
    ["pt", pt],
    ["es", es],
  ])("tells %s users to configure LLAMACLOUD_API_KEY, not a Lovable connector", (_, locale) => {
    expect(locale.ocr_disabled_desc).toContain("LLAMACLOUD_API_KEY");
    expect(locale.ocr_disabled_desc).not.toMatch(/lovable/i);
  });
});
