// Server-side voice for the guided tour. Imported only by
// `src/lib/services/tourNarration.functions.ts` (a server function), so the
// provider keys stay in the server environment.
//
// Order: ElevenLabs (natural multilingual voice) → Mistral Voxtral → none.
// "none" makes the browser fall back to its own speechSynthesis.
import { isTourNarrationText, type NarrationLocale } from "@/lib/tourNarrationText";

export interface NarrationAudio {
  provider: "elevenlabs" | "mistral" | "none";
  audioBase64: string;
  mimeType: string;
}

const NONE: NarrationAudio = { provider: "none", audioBase64: "", mimeType: "" };

// ElevenLabs premade voices; `eleven_multilingual_v2` speaks pt and es with any of them.
const ELEVENLABS_VOICES: Record<NarrationLocale, string> = {
  en: "JBFqnCBsd6RMkjVDRZzb", // George
  pt: "nPczCjzI2devNBz1zQrb", // Brian
  es: "FGY2WhTYpPnrIDTdsKH5", // Laura
};

function toBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function elevenLabs(
  text: string,
  locale: NarrationLocale,
  key: string,
  voiceOverride: string | undefined,
  fetchFn: typeof fetch,
): Promise<NarrationAudio | null> {
  const voice = voiceOverride?.trim() || ELEVENLABS_VOICES[locale];
  const res = await fetchFn(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
    },
  );
  if (!res.ok) {
    console.warn(`Tour narration: ElevenLabs returned HTTP ${res.status}`);
    return null;
  }
  const audioBase64 = toBase64(await res.arrayBuffer());
  return audioBase64 ? { provider: "elevenlabs", audioBase64, mimeType: "audio/mpeg" } : null;
}

async function mistral(
  text: string,
  key: string,
  fetchFn: typeof fetch,
): Promise<NarrationAudio | null> {
  const res = await fetchFn("https://api.mistral.ai/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "voxtral-mini-tts-latest",
      input: text,
      voice: "en_paul_neutral",
    }),
  });
  if (!res.ok) {
    console.warn(`Tour narration: Mistral returned HTTP ${res.status}`);
    return null;
  }
  const json = (await res.json()) as { audio_data?: string };
  return json.audio_data
    ? { provider: "mistral", audioBase64: json.audio_data, mimeType: "audio/mpeg" }
    : null;
}

export async function synthesiseNarration(
  input: { locale: NarrationLocale; text: string },
  deps: { env: Record<string, string | undefined>; fetch: typeof fetch },
): Promise<NarrationAudio> {
  if (!isTourNarrationText(input.locale, input.text)) return NONE;

  const elevenKey = deps.env["ELEVENLABS_API_KEY"];
  if (elevenKey) {
    try {
      const audio = await elevenLabs(
        input.text,
        input.locale,
        elevenKey,
        deps.env["ELEVENLABS_VOICE_ID"],
        deps.fetch,
      );
      if (audio) return audio;
    } catch {
      console.warn("Tour narration: ElevenLabs request failed");
    }
  }

  const mistralKey = deps.env["MISTRAL_API_KEY"];
  if (mistralKey) {
    try {
      const audio = await mistral(input.text, mistralKey, deps.fetch);
      if (audio) return audio;
    } catch {
      console.warn("Tour narration: Mistral request failed");
    }
  }

  return NONE;
}
