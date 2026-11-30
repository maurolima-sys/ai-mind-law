import { ArrowUpRight, Save, Trash2 } from "lucide-react";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";

import { useLocalDateFormatter } from "@/components/pocketmind/LocalDate";
import { useT } from "@/lib/i18n";
import { createBidDecision } from "@/lib/services/bidDecision";
import { scanDocumentTerms } from "@/lib/services/termChecks";
import type { BidDecision, BidDecisionStatus } from "@/lib/types";

const DECISION_STATUSES: readonly BidDecisionStatus[] = ["go", "go-with-conditions", "no-go"];
const categoryTranslationKeys = {
  obligation: "term_check_category_obligation",
  threshold: "term_check_category_threshold",
  risk: "term_check_category_risk",
} as const;
const decisionTranslationKeys = {
  undecided: "bid_decision_status_undecided",
  go: "bid_decision_status_go",
  "go-with-conditions": "bid_decision_status_go-with-conditions",
  "no-go": "bid_decision_status_no-go",
} as const;

export function AnalysisChecksPanel({
  documentId,
  pages,
  sourceLocations,
  decision,
  onSelectSource,
  onSaveDecision,
  onClearDecision,
}: {
  documentId: string;
  pages: readonly string[];
  sourceLocations: readonly string[];
  decision: BidDecision | undefined;
  onSelectSource: (sourceIndex: number, excerpt: string) => void;
  onSaveDecision: (decision: BidDecision) => Promise<void>;
  onClearDecision: () => Promise<void>;
}) {
  const t = useT();
  const matches = useMemo(
    () => scanDocumentTerms(pages, sourceLocations),
    [pages, sourceLocations],
  );
  const totalMatches = matches.reduce((total, match) => total + match.count, 0);

  return (
    <div className="pm-analysis-checks" key={documentId}>
      {/* The decision comes first: it is the one thing the reviewer must do here,
          and the term list below can run to dozens of matches. */}
      <BidDecisionForm
        key={`decision:${documentId}`}
        decision={decision}
        onSave={onSaveDecision}
        onClear={onClearDecision}
      />
      <section className="pm-analysis-check-section" aria-labelledby="pm-term-check-title">
        <div className="pm-analysis-check-heading">
          <div>
            <h3 id="pm-term-check-title">{t("term_check_title")}</h3>
            <p>{t("term_check_description")}</p>
          </div>
          <span className="pm-badge pm-badge--blue">
            {t("term_check_total", { count: totalMatches })}
          </span>
        </div>
        {matches.length === 0 ? (
          <p className="pm-check-empty" role="status">
            {t("term_check_none")}
          </p>
        ) : (
          <ul className="pm-term-check-list" aria-label={t("term_check_results_label")}>
            {matches.map((match) => (
              <li className="pm-term-check-item" key={`${match.category}:${match.term}`}>
                <div className="pm-term-check-meta">
                  <strong>{match.term}</strong>
                  <span className="pm-badge pm-badge--neutral">
                    {t(categoryTranslationKeys[match.category])}
                  </span>
                  <span>{t("term_check_occurrences", { count: match.count })}</span>
                </div>
                <ul className="pm-term-check-locations">
                  {match.locations.map((location) => (
                    <li key={`${match.term}:${location.sourceIndex}`}>
                      <p>{location.excerpt}</p>
                      <button
                        className="pm-check-source-link"
                        type="button"
                        onClick={() => onSelectSource(location.sourceIndex, location.excerpt)}
                      >
                        <ArrowUpRight size={13} aria-hidden="true" />
                        {t("term_check_open_source", {
                          location: location.sourceLocation,
                          count: location.count,
                        })}
                      </button>
                    </li>
                  ))}
                </ul>
                {match.sourceCount > match.locations.length && (
                  <p className="pm-term-check-more">
                    {t("term_check_more_locations", {
                      count: match.sourceCount - match.locations.length,
                    })}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function BidDecisionForm({
  decision,
  onSave,
  onClear,
}: {
  decision: BidDecision | undefined;
  onSave: (decision: BidDecision) => Promise<void>;
  onClear: () => Promise<void>;
}) {
  const t = useT();
  const formatDate = useLocalDateFormatter();
  const id = useId();
  const rationaleRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<BidDecisionStatus | "undecided">(
    decision?.status ?? "undecided",
  );
  const [rationale, setRationale] = useState(decision?.rationale ?? "");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const needsRationale = status === "go-with-conditions" || status === "no-go";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    if (status === "undecided") {
      setError(t("bid_decision_choose"));
      return;
    }
    const nextDecision = createBidDecision(status, rationale);
    if (!nextDecision) {
      setError(
        t(rationale.trim() ? "bid_decision_rationale_too_long" : "bid_decision_rationale_required"),
      );
      rationaleRef.current?.focus();
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave(nextDecision);
      setFeedback(t("bid_decision_saved"));
    } catch {
      setError(t("bid_decision_save_failed"));
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    setError("");
    setFeedback("");
    setSaving(true);
    try {
      await onClear();
      setStatus("undecided");
      setRationale("");
      setFeedback(t("bid_decision_cleared"));
    } catch {
      setError(t("bid_decision_save_failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="pm-analysis-check-section" aria-labelledby={`${id}-title`}>
      <div className="pm-analysis-check-heading">
        <div>
          <h3 id={`${id}-title`}>{t("bid_decision_title")}</h3>
          <p>{t("bid_decision_description")}</p>
        </div>
        <span className={`pm-badge pm-badge--${decision ? "blue" : "neutral"}`}>
          {t(decisionTranslationKeys[decision?.status ?? "undecided"])}
        </span>
      </div>
      {decision && (
        <p className="pm-bid-decision-updated">
          {t("bid_decision_updated", {
            date: formatDate(decision.updatedAt, { kind: "datetime" }),
          })}
        </p>
      )}
      <form className="pm-bid-decision-form" onSubmit={(event) => void handleSubmit(event)}>
        <fieldset className="pm-bid-decision-options" disabled={saving}>
          <legend>{t("bid_decision_choose_label")}</legend>
          {DECISION_STATUSES.map((option) => (
            <label className="pm-bid-decision-option" key={option}>
              <input
                type="radio"
                name={`${id}-decision`}
                value={option}
                checked={status === option}
                onChange={() => {
                  setStatus(option);
                  setError("");
                  setFeedback("");
                }}
              />
              <span>{t(`bid_decision_status_${option}`)}</span>
            </label>
          ))}
        </fieldset>
        <div className="pm-bid-decision-rationale">
          <label htmlFor={`${id}-rationale`}>{t("bid_decision_rationale_label")}</label>
          <textarea
            id={`${id}-rationale`}
            ref={rationaleRef}
            value={rationale}
            rows={4}
            maxLength={2_000}
            required={needsRationale}
            aria-invalid={Boolean(error && needsRationale)}
            aria-describedby={`${id}-rationale-hint${error ? ` ${id}-error` : ""}`}
            disabled={saving}
            onChange={(event) => {
              setRationale(event.currentTarget.value);
              setError("");
              setFeedback("");
            }}
          />
          <p id={`${id}-rationale-hint`}>{t("bid_decision_rationale_hint")}</p>
        </div>
        {error && (
          <p className="pm-bid-decision-message is-error" id={`${id}-error`} role="alert">
            {error}
          </p>
        )}
        {feedback && (
          <p className="pm-bid-decision-message" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
        <div className="pm-bid-decision-actions">
          <button className="pm-button pm-button--primary" type="submit" disabled={saving}>
            <Save size={14} aria-hidden="true" /> {t("bid_decision_save")}
          </button>
          {decision && (
            <button
              className="pm-button pm-button--outline"
              type="button"
              disabled={saving}
              onClick={() => void handleClear()}
            >
              <Trash2 size={14} aria-hidden="true" /> {t("bid_decision_clear")}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
