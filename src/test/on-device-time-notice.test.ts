import { describe, expect, it } from "vitest";

import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";

// Production runs showed Gemini Nano taking minutes per section, while a
// Cloud AI analysis of the sample finished in about 1.5 minutes. The policy
// text shown right above "Confirm and continue" must set that expectation for
// on-device and hybrid runs, so nobody abandons a run that is still working.
describe("on-device time expectation", () => {
  it.each([
    ["en", en, /several minutes/i, /1.2 minutes/i],
    ["pt", pt, /vários minutos/i, /1.2 minutos/i],
    ["es", es, /varios minutos/i, /1.2 minutos/i],
  ])(
    "%s warns about on-device duration and points to the faster cloud path",
    (_l, dict, slow, fast) => {
      expect(dict.proc_confirm_privacy_stays).toMatch(slow);
      expect(dict.proc_confirm_privacy_stays).toMatch(fast);
      expect(dict.proc_confirm_privacy_hybrid_desc).toMatch(slow);
    },
  );
});
