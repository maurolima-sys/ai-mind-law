/**
 * Tour narration — server voice (ElevenLabs, then Mistral Voxtral; see
 * `src/lib/tourNarrationTts.ts`) with browser speechSynthesis as automatic
 * fallback. The server only voices the tour's own step texts.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { synthesiseNarration, type NarrationAudio } from "@/lib/tourNarrationTts";

// ─── availability ─────────────────────────────────────────────────────────────

/** Returns true when a server voice or browser speechSynthesis is usable. */
export async function checkTourNarrationAvailability(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  return true; // server voice is tried first; speechSynthesis is the fallback
}

// ─── locale → BCP-47 lang hint (fallback only) ────────────────────────────────

const LANG: Record<string, string> = { en: "en-US", pt: "pt-PT", es: "es-ES" };

// ─── active handles ───────────────────────────────────────────────────────────

let _audio: HTMLAudioElement | null = null;
let _utterance: SpeechSynthesisUtterance | null = null;

export function stopTourNarration(): void {
  if (_audio) {
    _audio.pause();
    _audio.src = "";
    _audio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  _utterance = null;
}

// ─── server function ──────────────────────────────────────────────────────────

const inputSchema = z.object({
  locale: z.enum(["en", "pt", "es"]),
  text: z.string().min(1).max(2_000),
});

// Per-instance cache: replaying the tour does not pay for the same step twice.
const audioCache = new Map<string, NarrationAudio>();

const _synthesiseOnServer = createServerFn({ method: "POST" })
  .validator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<NarrationAudio> => {
    const cacheKey = `${data.locale}:${data.text}`;
    const cached = audioCache.get(cacheKey);
    if (cached) return cached;
    const audio = await synthesiseNarration(data, { env: process.env, fetch });
    if (audio.provider !== "none") audioCache.set(cacheKey, audio);
    return audio;
  });

// ─── synthesise ───────────────────────────────────────────────────────────────

export interface SynthesiseResult {
  audioBase64: string;
}

/**
 * Speak `text` using the server voice or browser speechSynthesis (fallback).
 * Resolves when audio ends or immediately if both paths are unavailable.
 */
export async function synthesiseTourStep({
  data,
}: {
  data: { text: string; locale: string };
}): Promise<SynthesiseResult> {
  if (typeof window === "undefined") return { audioBase64: "" };

  stopTourNarration();

  // ── server voice (ElevenLabs → Mistral) ────────────────────────────────────
  try {
    const locale = data.locale === "pt" || data.locale === "es" ? data.locale : "en";
    const result = await _synthesiseOnServer({ data: { text: data.text, locale } });
    if (result.audioBase64) {
      return new Promise((resolve, reject) => {
        const src = `data:${result.mimeType || "audio/mpeg"};base64,${result.audioBase64}`;
        const audio = new Audio(src);
        _audio = audio;
        audio.onended = () => {
          _audio = null;
          resolve({ audioBase64: result.audioBase64 });
        };
        audio.onerror = () => {
          _audio = null;
          reject(new Error("Audio playback error"));
        };
        audio.play().catch(reject);
      });
    }
  } catch {
    // fall through to speechSynthesis
  }

  // ── speechSynthesis fallback ────────────────────────────────────────────────
  if (!("speechSynthesis" in window)) return { audioBase64: "" };

  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(data.text);
    utterance.lang = LANG[data.locale] ?? "en-US";
    utterance.rate = 0.95;
    _utterance = utterance;
    utterance.onend = () => {
      _utterance = null;
      resolve({ audioBase64: "" });
    };
    utterance.onerror = (event) => {
      _utterance = null;
      if (event.error === "interrupted" || event.error === "canceled") {
        resolve({ audioBase64: "" });
      } else {
        reject(new Error(`Speech synthesis error: ${event.error}`));
      }
    };
    window.speechSynthesis.speak(utterance);
  });
}
