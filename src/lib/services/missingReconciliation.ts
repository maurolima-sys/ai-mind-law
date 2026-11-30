import type { Deadline } from "@/lib/types";

// Each document section is analysed on its own, so a section that cannot see
// the submission deadline reports it as missing even when another section
// found it. This removes only that specific contradiction, and only when the
// found deadline is backed by a date and verified page evidence; every other
// missing item is kept as reported.

const DEADLINE_TERM =
  /\b(deadline|due date|closing date|data[\s-]+limite|prazo|fecha[\s-]+l[ií]mite|plazo)\b/i;
const SUBMISSION_TERM =
  /\b(submi\w*|proposal\w*|propost\w*|bid\w*|offer\w*|ofert\w*|tender\w*|entrega\w*|apresenta\w*|presentaci\w*|due)\b/i;
const OTHER_DEADLINE_TERM =
  /\b(question\w*|clarification\w*|pergunta\w*|esclarecimento\w*|pregunta\w*|aclaraci\w*|visit\w*|visita\w*)\b/i;

function isSubmissionDeadlineText(text: string): boolean {
  return SUBMISSION_TERM.test(text) && !OTHER_DEADLINE_TERM.test(text);
}

function isMissingSubmissionDeadline(item: string): boolean {
  return DEADLINE_TERM.test(item) && isSubmissionDeadlineText(item);
}

function hasEvidencedSubmissionDeadline(deadlines: Deadline[]): boolean {
  return deadlines.some(
    (deadline) =>
      Boolean(deadline.date?.trim()) &&
      deadline.evidence.verified &&
      deadline.evidence.page !== null &&
      isSubmissionDeadlineText(`${deadline.description} ${deadline.relatedRequirement ?? ""}`),
  );
}

export function reconcileMissing(missing: string[], deadlines: Deadline[]): string[] {
  if (!hasEvidencedSubmissionDeadline(deadlines)) return missing;
  return missing.filter((item) => !isMissingSubmissionDeadline(item));
}
