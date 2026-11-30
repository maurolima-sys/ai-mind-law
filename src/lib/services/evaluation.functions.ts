import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { loadCriteriaForToken } from "@/lib/evaluationAccess";

const inputSchema = z.object({ accessToken: z.string().min(20).max(8_000) });

// Returns the internal evaluation rubric only to a confirmed Supabase user whose
// email is listed in the server-only EVALUATION_ALLOWED_EMAILS variable. The
// handler body (and the rubric it imports) is compiled into the server bundle
// only; the browser receives an RPC stub.
export const getEvaluationCriteria = createServerFn({ method: "POST" })
  .validator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    const result = await loadCriteriaForToken(data.accessToken, {
      url: process.env["VITE_SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"],
      key: process.env["VITE_SUPABASE_KEY"] ?? import.meta.env["VITE_SUPABASE_KEY"],
      allowlist: process.env["EVALUATION_ALLOWED_EMAILS"],
      fetch,
    });
    if (!result.ok) console.warn(`Evaluation rubric refused [${result.reason}]`);
    return result;
  });
