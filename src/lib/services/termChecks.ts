export type TermCheckCategory = "obligation" | "threshold" | "risk";

export interface TermRule {
  term: string;
  category: TermCheckCategory;
}

export interface TermLocationMatch {
  sourceIndex: number;
  sourceLocation: string;
  count: number;
  excerpt: string;
}

export interface TermCheckResult extends TermRule {
  count: number;
  sourceCount: number;
  locations: TermLocationMatch[];
}

export const DEFAULT_TERM_RULES: readonly TermRule[] = [
  { term: "must", category: "obligation" },
  { term: "shall", category: "obligation" },
  { term: "required", category: "obligation" },
  { term: "mandatory", category: "obligation" },
  { term: "deve", category: "obligation" },
  { term: "deverá", category: "obligation" },
  { term: "obrigatório", category: "obligation" },
  { term: "debe", category: "obligation" },
  { term: "deberá", category: "obligation" },
  { term: "obligatorio", category: "obligation" },
  { term: "at least", category: "threshold" },
  { term: "not less than", category: "threshold" },
  { term: "no later than", category: "threshold" },
  { term: "no mínimo", category: "threshold" },
  { term: "não inferior a", category: "threshold" },
  { term: "como mínimo", category: "threshold" },
  { term: "no inferior a", category: "threshold" },
  { term: "liquidated damages", category: "risk" },
  { term: "termination", category: "risk" },
  { term: "rescisão", category: "risk" },
  { term: "indemnización", category: "risk" },
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const EXCERPT_CONTEXT = 72;

// ~72 characters either side of the match, widened or narrowed to the nearest
// whitespace so the excerpt never starts or ends in the middle of a word.
function excerptAround(text: string, index: number, matchLength: number): string {
  let start = Math.max(0, index - EXCERPT_CONTEXT);
  let end = Math.min(text.length, index + matchLength + EXCERPT_CONTEXT);
  if (start > 0 && !/\s/.test(text[start - 1] ?? "")) {
    const space = text.slice(start, index).search(/\s/);
    start = space === -1 ? start : start + space + 1;
  }
  if (end < text.length && !/\s/.test(text[end] ?? "")) {
    const space = text.slice(index + matchLength, end).search(/\s\S*$/);
    end = space === -1 ? end : index + matchLength + space;
  }
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/** Counts literal term matches in already-extracted local text; it never interprets meaning. */
export function scanDocumentTerms(
  pages: readonly string[],
  sourceLocations: readonly string[] = [],
  rules: readonly TermRule[] = DEFAULT_TERM_RULES,
): TermCheckResult[] {
  if (pages.length === 0 || rules.length === 0) return [];

  const ruleByTerm = new Map(rules.map((rule) => [rule.term.normalize("NFC").toLowerCase(), rule]));
  const alternatives = [...ruleByTerm.keys()]
    .sort((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");
  const expression = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:${alternatives})(?![\\p{L}\\p{N}_])`,
    "giu",
  );
  const resultsByTerm = new Map<string, TermCheckResult>(
    [...ruleByTerm].map(([term, rule]) => [
      term,
      { ...rule, count: 0, sourceCount: 0, locations: [] },
    ]),
  );

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    // PDF extraction can return decomposed accents (o + U+0301); compare in NFC
    // so "obrigatório" matches either form.
    const text = (pages[pageIndex] ?? "").normalize("NFC");
    if (!text) continue;
    const pageCounts = new Map<
      string,
      { count: number; firstIndex: number; matchLength: number }
    >();
    let match: RegExpExecArray | null;
    while ((match = expression.exec(text)) !== null) {
      const term = match[0].toLowerCase();
      const current = pageCounts.get(term);
      if (current) current.count += 1;
      else
        pageCounts.set(term, { count: 1, firstIndex: match.index, matchLength: match[0].length });
    }

    for (const [term, pageMatch] of pageCounts) {
      const result = resultsByTerm.get(term);
      if (!result) continue;
      result.count += pageMatch.count;
      result.sourceCount += 1;
      if (result.locations.length < 5) {
        result.locations.push({
          sourceIndex: pageIndex + 1,
          sourceLocation: sourceLocations[pageIndex] ?? `Source section ${pageIndex + 1}`,
          count: pageMatch.count,
          excerpt: excerptAround(text, pageMatch.firstIndex, pageMatch.matchLength),
        });
      }
    }
  }

  return rules
    .map((rule) => resultsByTerm.get(rule.term.normalize("NFC").toLowerCase()))
    .filter((result): result is TermCheckResult => Boolean(result?.count));
}
