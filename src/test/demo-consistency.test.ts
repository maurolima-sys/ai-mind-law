import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDemoDocument } from "@/data/sampleTender";

const root = resolve(__dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("published version", () => {
  it("package.json carries the latest release from the in-app changelog", () => {
    const pkg = JSON.parse(read("package.json")) as { version?: string };
    const changelog = read("src/components/pocketmind/ChangelogPage.tsx");
    const latest = /const RELEASES[^=]*=\s*\[\s*\{\s*version:\s*"([^"]+)"/.exec(changelog)?.[1];
    expect(latest).toBeTruthy();
    expect(pkg.version).toBe(latest);
  });

  it("the build label reads the version from package.json, not a literal", () => {
    const config = read("vite.config.ts");
    expect(config).not.toMatch(/__APP_VERSION__:\s*JSON\.stringify\(\s*"/);
    expect(config).toMatch(/__APP_VERSION__:\s*JSON\.stringify\(\s*packageVersion\s*\)/);
  });
});

describe("illustrative sample document", () => {
  const doc = buildDemoDocument();

  it("is named after the tender its pages contain", () => {
    expect(doc.pages[0]).toContain("CITY OF NORTHBRIDGE");
    expect(doc.name).toMatch(/Northbridge/);
    expect(doc.project).toMatch(/Northbridge/);
  });

  it("was analysed on the day it was added", () => {
    const added = new Date(doc.addedAt);
    const day = added.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    expect(doc.analysedOn?.startsWith(day)).toBe(true);
  });
});
