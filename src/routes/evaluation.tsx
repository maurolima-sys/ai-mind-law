import { createFileRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";
import { evaluationEnabled } from "@/lib/evaluationFlag";

// Build-time constant (vite.config.ts). When false, the dynamic import below is
// removed from the build, so the internal evaluation rubric never reaches the
// public bundle — a runtime guard alone would still ship it to every visitor.
declare const __EVALUATION_BUNDLED__: boolean;

export const Route = createFileRoute("/evaluation")({
  head: () => ({ meta: [{ title: "Evaluation — PocketMind AI" }] }),
  beforeLoad: () => {
    // Only block on the client — server must render the HTML shell.
    if (
      typeof window !== "undefined" &&
      !evaluationEnabled(import.meta.env["VITE_ENABLE_EVALUATION_DASHBOARD"], import.meta.env.DEV)
    )
      throw notFound();
  },
  component: __EVALUATION_BUNDLED__
    ? lazyRouteComponent(() => import("@/components/pocketmind/EvaluationPage"), "EvaluationPage")
    : () => null,
});
