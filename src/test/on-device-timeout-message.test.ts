import { describe, expect, it } from "vitest";
import { ON_DEVICE_GENERATION_TIMEOUT_MS } from "@/lib/services/firebaseAi";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";
import { interpolate } from "@/lib/i18n";

// The on-device generation timeout message must state the limit the code
// actually enforces. It said 120 s while the timeout was 180 s.
describe("on-device generation timeout message", () => {
  const seconds = ON_DEVICE_GENERATION_TIMEOUT_MS / 1000;

  it.each([
    ["en", en],
    ["pt", pt],
    ["es", es],
  ])("%s reads the limit from the timeout constant", (_locale, dict) => {
    const template = dict.on_device_generation_timeout_error;
    expect(template).toContain("{{seconds}}");
    expect(template).not.toMatch(/\d/);
    expect(interpolate(template, { seconds })).toContain(`${seconds}`);
  });
});
