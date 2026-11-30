// The only texts the narration server function will send to a paid voice
// provider: the guided tour's own steps, built from the i18n dictionaries.
// Anything else is refused, so the endpoint cannot be used as a free
// text-to-speech proxy.
import { en, type Translations } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { pt } from "@/lib/i18n/pt";

export type NarrationLocale = "en" | "pt" | "es";

/** Title/body key pairs of every guided-tour step (see `GuidedTour.tsx`). */
export const TOUR_STEP_KEYS = [
  ["tour_step0_title", "tour_step0_body"],
  ["tour_step1_title", "tour_step1_body"],
  ["tour_library_title", "tour_library_body"],
  ["tour_step2_title", "tour_step2_body"],
  ["tour_step3_title", "tour_step3_body"],
  ["tour_step4_title", "tour_step4_body"],
  ["tour_step5_title", "tour_step5_body"],
  ["tour_step6_title", "tour_step6_body"],
  ["tour_step7_title", "tour_step7_body"],
  ["tour_step8_title", "tour_step8_body"],
] as const satisfies readonly (readonly [keyof Translations, keyof Translations])[];

/** The narration text for a step: "Title. Body". */
export function tourStepText(title: string, body: string): string {
  return `${title}. ${body}`;
}

const dictionaries: Record<NarrationLocale, Translations> = { en, pt, es };
let allowed: Record<NarrationLocale, Set<string>> | null = null;

export function isTourNarrationText(locale: NarrationLocale, text: string): boolean {
  allowed ??= Object.fromEntries(
    (Object.keys(dictionaries) as NarrationLocale[]).map((code) => [
      code,
      new Set(
        TOUR_STEP_KEYS.map(([title, body]) =>
          tourStepText(dictionaries[code][title], dictionaries[code][body]),
        ),
      ),
    ]),
  ) as Record<NarrationLocale, Set<string>>;
  return allowed[locale]?.has(text) ?? false;
}
