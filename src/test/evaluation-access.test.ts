import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { loadCriteriaForToken, parseAllowlist } from "@/lib/evaluationAccess";
import { EVALUATION_CRITERIA } from "@/lib/evaluationCriteria";

const supabase = { url: "https://example.supabase.co", key: "public-anon-key" };

function fakeFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

const confirmed = { email: "Owner@Example.com", email_confirmed_at: "2026-11-01T00:00:00Z" };

describe("evaluation allowlist", () => {
  it("parses a comma or newline separated list, case-insensitively, ignoring blanks", () => {
    expect(parseAllowlist(" a@x.com, B@Y.com\n\n c@z.com ")).toEqual([
      "a@x.com",
      "b@y.com",
      "c@z.com",
    ]);
    expect(parseAllowlist(undefined)).toEqual([]);
    expect(parseAllowlist("  ")).toEqual([]);
  });
});

describe("loading the rubric on the server", () => {
  it("returns the criteria to a confirmed, allowlisted Supabase user", async () => {
    const fetch = fakeFetch(200, confirmed);
    const result = await loadCriteriaForToken("token", {
      ...supabase,
      allowlist: "owner@example.com",
      fetch,
    });

    expect(result).toEqual({ ok: true, criteria: EVALUATION_CRITERIA });
    expect(fetch).toHaveBeenCalledWith("https://example.supabase.co/auth/v1/user", {
      headers: { apikey: "public-anon-key", Authorization: "Bearer token" },
    });
  });

  it("refuses a signed-in user who is not on the list", async () => {
    const result = await loadCriteriaForToken("token", {
      ...supabase,
      allowlist: "someone-else@example.com",
      fetch: fakeFetch(200, confirmed),
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });

  it("refuses an allowlisted email that is not confirmed", async () => {
    const result = await loadCriteriaForToken("token", {
      ...supabase,
      allowlist: "owner@example.com",
      fetch: fakeFetch(200, { email: "owner@example.com", email_confirmed_at: null }),
    });
    expect(result).toEqual({ ok: false, reason: "forbidden" });
  });

  it("refuses an invalid or expired session", async () => {
    const result = await loadCriteriaForToken("bad", {
      ...supabase,
      allowlist: "owner@example.com",
      fetch: fakeFetch(401, { message: "invalid JWT" }),
    });
    expect(result).toEqual({ ok: false, reason: "unauthenticated" });
  });

  it("refuses everyone, without calling Supabase, when no allowlist is configured", async () => {
    const fetch = fakeFetch(200, confirmed);
    const result = await loadCriteriaForToken("token", {
      ...supabase,
      allowlist: undefined,
      fetch,
    });
    expect(result).toEqual({ ok: false, reason: "not-configured" });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("the rubric never reaches browser code", () => {
  const read = (path: string) => readFileSync(resolve(__dirname, "../..", path), "utf8");
  const clientFiles = [
    "src/routes/evaluation.tsx",
    "src/components/pocketmind/EvaluationPage.tsx",
    "src/components/pocketmind/EvaluationWorkspace.tsx",
    "src/lib/evaluation.ts",
  ];

  it.each(clientFiles)("%s does not import the criteria module", (file) => {
    expect(read(file)).not.toMatch(/evaluationCriteria|EVALUATION_CRITERIA\b/);
  });

  it("only the server function imports the criteria loader", () => {
    expect(read("src/lib/services/evaluation.functions.ts")).toMatch(
      /from "@\/lib\/evaluationAccess"/,
    );
  });
});
