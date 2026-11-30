import type { Deadline, MissingEvidenceHint } from "@/lib/types";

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

// A missing item whose topic the pages visibly answer is kept, but paired
// with the page and excerpt so a reviewer can confirm or dismiss it. Each rule
// pairs a topic matcher for the item with a pattern that must appear in the
// page text; items asking for a detail the pattern cannot prove are excluded.
interface EvidenceRule {
  topic: MissingEvidenceHint["topic"];
  item: RegExp;
  excludeItem: RegExp;
  page: RegExp;
}

const ADDRESS_LINE =
  /\b\d{1,6}\s+(?:[A-Z][\w.'-]*\s+){1,4}(?:Rd|Road|St|Street|Ave|Avenue|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Hwy|Highway|Pl|Place|Ct|Court)\b\.?[\s,]+[\s\S]{0,60}?\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/;

const RULES: EvidenceRule[] = [
  {
    topic: "address",
    item: /\b(address|endere[çc]o|direcci[óo]n|morada)\b/i,
    excludeItem: /\b(e-?mail|website|web|url|site|correo)\b/i,
    page: ADDRESS_LINE,
  },
  {
    topic: "evaluation",
    item: /\b(evaluation|scoring|selection|award|weight\w*|crit[ée]ri\w*|pesos?|pontua\w*|ponderaci\w*|puntuaci\w*|avalia\w*|evaluaci\w*)\b/i,
    excludeItem: /\b(price form|formul[áa]rio|formulario)\b/i,
    page: /\b\d{1,3}\s*(?:points|pts|pontos|puntos)\b[\s\S]{0,2000}?\b\d{1,3}\s*(?:points|pts|pontos|puntos)\b/i,
  },
  {
    topic: "contact",
    item: /\b(contact\w*|clarification\w*|questions?|inquir\w*|esclarecimento\w*|perguntas?|contacto|contato|consultas?|aclaraci\w*|preguntas?)\b/i,
    excludeItem: /\b(name|nome|nombre|phone|telephone|telefone|tel[ée]fono)\b/i,
    page: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/,
  },
  {
    topic: "bonding",
    item: /\b(bond\w*|cau[çc][ãa]o|fian[çz]a|garant[ií]a de (?:cumplimiento|execu[çc][ãa]o)|seguro[- ]garantia)\b/i,
    excludeItem: /\b(amount|percent\w*|value|valor|montante|monto|porcentaje|percentagem)\b|%/i,
    page: /\b(?:performance|payment|bid|surety)?\s*bonds?\b/i,
  },
];

function excerptAround(text: string, index: number, length: number): string {
  const start = Math.max(0, text.lastIndexOf("\n", Math.max(0, index - 1)) + 1);
  const lineEnd = text.indexOf("\n", index + length);
  const end = lineEnd === -1 ? text.length : lineEnd;
  return text
    .slice(start, Math.max(end, index + length))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function findMissingEvidence(
  missing: string[],
  pages: string[],
  sourceLocations: string[],
  paginationVerified: boolean,
): MissingEvidenceHint[] {
  const hints: MissingEvidenceHint[] = [];
  for (const item of missing) {
    const rule = RULES.find((candidate) => candidate.item.test(item));
    if (!rule || rule.excludeItem.test(item)) continue;
    for (let index = 0; index < pages.length; index += 1) {
      const text = pages[index] ?? "";
      const match = rule.page.exec(text);
      if (!match) continue;
      hints.push({
        item,
        topic: rule.topic,
        page: paginationVerified ? index + 1 : null,
        sourceLocation: sourceLocations[index] ?? null,
        excerpt: excerptAround(text, match.index, match[0].length),
      });
      break;
    }
  }
  return hints;
}
