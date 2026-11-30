import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

// The evaluation rubric (EVALUATION_CRITERIA) is internal. When the dashboard is
// disabled — production by default — no code path in the public bundle may reach it.
describe("evaluation rubric stays out of the public bundle", () => {
  const route = read("src/routes/evaluation.tsx");

  it("the route does not statically import the rubric or the workspace", () => {
    expect(route).not.toMatch(/^import .* from "@\/lib\/evaluation";/m);
    expect(route).not.toMatch(/^import .*EvaluationWorkspace/m);
    expect(route).not.toMatch(/^import .*EvaluationPage/m);
  });

  it("the route loads the page only behind the build-time flag", () => {
    expect(route).toMatch(/__EVALUATION_BUNDLED__\s*\?/);
    expect(route).toMatch(/import\("@\/components\/pocketmind\/EvaluationPage"\)/);
  });

  it("the build defines the flag from the same rule as the route guard", () => {
    const config = read("vite.config.ts");
    expect(config).toMatch(/__EVALUATION_BUNDLED__:\s*JSON\.stringify\(\s*evaluationBundled\s*\)/);
    expect(config).toMatch(/evaluationEnabled\(/);
  });
});
