// Server-side gate for the internal evaluation rubric. Only
// `src/lib/services/evaluation.functions.ts` imports this module, so the
// criteria it returns never reach the public JavaScript bundle.
import type { EvaluationCriterion } from "./evaluation";
import { EVALUATION_CRITERIA } from "./evaluationCriteria";

export type CriteriaAccess =
  | { ok: true; criteria: readonly EvaluationCriterion[] }
  | { ok: false; reason: "not-configured" | "unauthenticated" | "forbidden" };

/** `EVALUATION_ALLOWED_EMAILS`: comma or newline separated, case-insensitive. */
export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(/[,\n]/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

interface SupabaseUser {
  email?: string | null;
  email_confirmed_at?: string | null;
}

/**
 * Checks the caller's Supabase access token with Supabase itself and returns
 * the rubric only to a confirmed email on the server-side allowlist. Signing
 * up is open, so a valid session alone is not enough.
 */
export async function loadCriteriaForToken(
  accessToken: string,
  deps: {
    url: string | undefined;
    key: string | undefined;
    allowlist: string | undefined;
    fetch: typeof fetch;
  },
): Promise<CriteriaAccess> {
  const allowed = parseAllowlist(deps.allowlist);
  if (!allowed.length || !deps.url || !deps.key) return { ok: false, reason: "not-configured" };

  const response = await deps.fetch(`${deps.url.replace(/\/+$/, "")}/auth/v1/user`, {
    headers: { apikey: deps.key, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return { ok: false, reason: "unauthenticated" };

  const user = (await response.json()) as SupabaseUser;
  const email = user.email?.trim().toLowerCase();
  if (!email || !user.email_confirmed_at || !allowed.includes(email)) {
    return { ok: false, reason: "forbidden" };
  }
  return { ok: true, criteria: EVALUATION_CRITERIA };
}
