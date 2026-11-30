import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { EvaluationWorkspace } from "@/components/pocketmind/EvaluationWorkspace";
import type { EvaluationCriterion } from "@/lib/evaluation";
import { getEvaluationCriteria } from "@/lib/services/evaluation.functions";

type CriteriaState =
  | { status: "loading" }
  | { status: "ready"; criteria: readonly EvaluationCriterion[] }
  | { status: "denied" }
  | { status: "error" };

// Loaded only through the /evaluation route, and only in builds where the
// evaluation dashboard is enabled (see __EVALUATION_BUNDLED__ in vite.config.ts).
export function EvaluationPage() {
  const { user, session, loading, error, signOut } = useAuth();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");
  const [signOutPending, setSignOutPending] = useState(false);

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login", replace: true });
  }, [loading, user, navigate]);

  // The rubric is served by the server only to an allowlisted, confirmed account.
  const accessToken = session?.access_token;
  const [criteriaState, setCriteriaState] = useState<CriteriaState>({ status: "loading" });
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setCriteriaState({ status: "loading" });
    getEvaluationCriteria({ data: { accessToken } })
      .then((result) => {
        if (cancelled) return;
        setCriteriaState(
          result.ok ? { status: "ready", criteria: result.criteria } : { status: "denied" },
        );
      })
      .catch(() => {
        if (!cancelled) setCriteriaState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function handleSignOut() {
    setSignOutPending(true);
    setSignOutError("");
    try {
      const { error } = await signOut();
      if (error) throw error;
    } catch {
      setSignOutError("Could not sign out. Please try again.");
      setSignOutPending(false);
      return;
    }
    try {
      await navigate({ to: "/", hash: "", replace: true });
    } catch {
      setSignOutError("Signed out, but could not navigate home. Open the home page manually.");
      setSignOutPending(false);
    }
  }

  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );

  if (!user)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">{error ?? "Redirecting to sign in…"}</p>
      </div>
    );

  if (criteriaState.status !== "ready")
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p
          className="text-sm text-muted-foreground"
          role={criteriaState.status === "loading" ? "status" : "alert"}
        >
          {criteriaState.status === "loading"
            ? "Loading the evaluation workspace…"
            : criteriaState.status === "denied"
              ? "This account does not have access to the evaluation workspace."
              : "Could not load the evaluation workspace. Reload the page to try again."}
        </p>
        {criteriaState.status !== "loading" && (
          <button
            type="button"
            className="text-sm font-semibold underline"
            disabled={signOutPending}
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
        )}
        {signOutError && <p className="text-sm text-destructive">{signOutError}</p>}
      </div>
    );

  return (
    <EvaluationWorkspace
      criteria={criteriaState.criteria}
      key={user.id}
      userId={user.id}
      email={user.email}
      onSignOut={() => void handleSignOut()}
      signOutError={signOutError}
      signOutPending={signOutPending}
    />
  );
}
