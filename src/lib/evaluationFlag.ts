// Kept apart from `evaluation.ts` so the route guard and the build config can read
// the flag without pulling the internal rubric (EVALUATION_CRITERIA) into a bundle.
export const evaluationEnabled = (flag: string | undefined, development: boolean) =>
  flag === "true" || (flag === undefined && development);
