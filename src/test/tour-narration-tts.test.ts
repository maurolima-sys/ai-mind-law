import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";
import { isTourNarrationText, TOUR_STEP_KEYS, tourStepText } from "@/lib/tourNarrationText";
import { synthesiseNarration } from "@/lib/tourNarrationTts";

const step0 = tourStepText(en.tour_step0_title, en.tour_step0_body);

function audioResponse(bytes = [1, 2, 3]) {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "Content-Type": "audio/mpeg" },
  });
}

describe("tour narration text allowlist", () => {
  it("accepts every tour step in every language", () => {
    for (const [locale, dict] of [
      ["en", en],
      ["pt", pt],
      ["es", es],
    ] as const) {
      for (const [title, body] of TOUR_STEP_KEYS) {
        expect(isTourNarrationText(locale, tourStepText(dict[title], dict[body]))).toBe(true);
      }
    }
  });

  it("refuses any other text, or a step in the wrong language", () => {
    expect(isTourNarrationText("en", "Read this arbitrary paragraph aloud.")).toBe(false);
    expect(isTourNarrationText("en", `${step0} extra`)).toBe(false);
    expect(isTourNarrationText("pt", step0)).toBe(false);
  });

  it("covers every step the guided tour shows", () => {
    const tour = readFileSync(
      resolve(__dirname, "../components/pocketmind/GuidedTour.tsx"),
      "utf8",
    );
    const used = [...tour.matchAll(/(titleKey|bodyKey): "([a-z0-9_]+)"/g)].map((m) => m[2]);
    const listed = new Set(TOUR_STEP_KEYS.flat());
    expect(used.length).toBeGreaterThan(0);
    for (const key of used) expect(listed.has(key as never)).toBe(true);
  });
});

describe("server narration provider", () => {
  it("uses ElevenLabs first, with the key only in a header", async () => {
    const fetch = vi.fn().mockResolvedValue(audioResponse([0xff, 0xfb]));
    const result = await synthesiseNarration(
      { locale: "en", text: step0 },
      { env: { ELEVENLABS_API_KEY: "el-secret", MISTRAL_API_KEY: "m-secret" }, fetch },
    );

    expect(result).toEqual({ provider: "elevenlabs", audioBase64: "//s=", mimeType: "audio/mpeg" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toMatch(
      /^https:\/\/api\.elevenlabs\.io\/v1\/text-to-speech\/[A-Za-z0-9]+\?output_format=mp3_44100_128$/,
    );
    expect(String(url)).not.toContain("el-secret");
    expect(init.headers["xi-api-key"]).toBe("el-secret");
    expect(JSON.parse(init.body)).toEqual({ text: step0, model_id: "eleven_multilingual_v2" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("falls back to Mistral when ElevenLabs fails", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("quota", { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ audio_data: "bXAz" }), { status: 200 }));
    const result = await synthesiseNarration(
      { locale: "en", text: step0 },
      { env: { ELEVENLABS_API_KEY: "el", MISTRAL_API_KEY: "m" }, fetch },
    );
    expect(result).toEqual({ provider: "mistral", audioBase64: "bXAz", mimeType: "audio/mpeg" });
  });

  it("returns no audio (browser voice) when no provider is configured or all fail", async () => {
    const none = await synthesiseNarration(
      { locale: "en", text: step0 },
      { env: {}, fetch: vi.fn() },
    );
    expect(none).toEqual({ provider: "none", audioBase64: "", mimeType: "" });

    const failing = vi.fn().mockRejectedValue(new Error("network"));
    const failed = await synthesiseNarration(
      { locale: "en", text: step0 },
      { env: { ELEVENLABS_API_KEY: "el" }, fetch: failing },
    );
    expect(failed.provider).toBe("none");
  });

  it("never calls a provider for text that is not a tour step", async () => {
    const fetch = vi.fn();
    const result = await synthesiseNarration(
      { locale: "en", text: "Read my private contract aloud." },
      { env: { ELEVENLABS_API_KEY: "el", MISTRAL_API_KEY: "m" }, fetch },
    );
    expect(result.provider).toBe("none");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps provider keys out of browser code", () => {
    const client = readFileSync(
      resolve(__dirname, "../lib/services/tourNarration.functions.ts"),
      "utf8",
    );
    expect(client).not.toMatch(/VITE_ELEVENLABS|import\.meta\.env\[?"?ELEVENLABS/);
    expect(client).toMatch(/from "@\/lib\/tourNarrationTts"/);
  });
});
