import { z } from "zod";

export type EvaluationCategory = "Frontend" | "Backend" | "Hackathon Readiness";

export interface EvaluationCriterion {
  id: string;
  category: EvaluationCategory;
  section: string;
  title: string;
  description: string;
  critical?: boolean;
}

export const statusSchema = z.enum(["pending", "in_progress", "verified", "blocked"]);
export type EvaluationStatus = z.infer<typeof statusSchema>;
const timestampSchema = z.string().datetime();
const recordSchema = z
  .object({
    status: statusSchema,
    evidence: z.string().max(5000),
    reference: z.string().max(2000),
    notes: z.string().max(5000),
    verifier: z.string().max(200),
    updatedAt: timestampSchema.nullable(),
    verifiedAt: timestampSchema.nullable(),
  })
  .strict()
  .refine(
    (record) =>
      record.status !== "verified" ||
      (record.evidence.trim().length > 0 && record.verifiedAt !== null),
    "Verified criteria require evidence and a verification timestamp.",
  );
export type EvaluationRecord = z.infer<typeof recordSchema>;
const historySchema = z
  .object({
    criterionId: z.string(),
    previousStatus: statusSchema,
    newStatus: statusSchema,
    timestamp: timestampSchema,
    notes: z.string().max(5000),
  })
  .strict();
const stateSchema = z
  .object({
    version: z.literal(1),
    records: z.record(recordSchema),
    history: z.array(historySchema),
  })
  .strict();
export type EvaluationState = z.infer<typeof stateSchema>;

export const EVALUATION_STORAGE_PREFIX = "pocketmind.evaluation.v1";
export const emptyRecord = (): EvaluationRecord => ({
  status: "pending",
  evidence: "",
  reference: "",
  notes: "",
  verifier: "",
  updatedAt: null,
  verifiedAt: null,
});
export const emptyEvaluation = (): EvaluationState => ({ version: 1, records: {}, history: [] });
export const evaluationStorageKey = (userId: string) => `${EVALUATION_STORAGE_PREFIX}.${userId}`;
export { evaluationEnabled } from "./evaluationFlag";

export function parseEvaluation(raw: string | null): EvaluationState {
  if (raw === null) return emptyEvaluation();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(
      "Evaluation data is invalid. Reset it only if you accept losing the stored data.",
    );
  }
  const result = stateSchema.safeParse(value);
  if (!result.success) {
    throw new Error(
      "Evaluation data is invalid or from an unsupported version. It has not been overwritten.",
    );
  }
  return result.data;
}

export function updateEvaluation(
  state: EvaluationState,
  criteria: readonly EvaluationCriterion[],
  criterionId: string,
  values: Pick<EvaluationRecord, "status" | "evidence" | "reference" | "notes" | "verifier">,
  timestamp = new Date().toISOString(),
): EvaluationState {
  if (!criteria.some((criterion) => criterion.id === criterionId)) {
    throw new Error("Unknown evaluation criterion.");
  }
  if (values.status === "verified" && !values.evidence.trim()) {
    throw new Error("Describe the concrete evidence before marking this criterion verified.");
  }
  const previous = state.records[criterionId] ?? emptyRecord();
  const record = recordSchema.parse({
    ...values,
    updatedAt: timestamp,
    verifiedAt:
      values.status === "verified"
        ? previous.status === "verified"
          ? previous.verifiedAt
          : timestamp
        : null,
  });
  return {
    ...state,
    records: { ...state.records, [criterionId]: record },
    history:
      previous.status === record.status
        ? state.history
        : [
            ...state.history,
            {
              criterionId,
              previousStatus: previous.status,
              newStatus: record.status,
              timestamp,
              notes: record.notes,
            },
          ],
  };
}

export function evaluationSummary(
  state: EvaluationState,
  criteria: readonly EvaluationCriterion[],
) {
  const statuses = criteria.map((criterion) => state.records[criterion.id]?.status ?? "pending");
  const count = (status: EvaluationStatus) => statuses.filter((value) => value === status).length;
  const verified = count("verified");
  return {
    total: statuses.length,
    verified,
    inProgress: count("in_progress"),
    blocked: count("blocked"),
    percentage: statuses.length ? Math.round((verified / statuses.length) * 100) : 0,
  };
}
