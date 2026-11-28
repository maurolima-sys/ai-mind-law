import { fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { ComplianceScreen } from "@/components/pocketmind/PocketMindApp";
import { LocaleProvider, useLocale, type Locale } from "@/lib/i18n";
import type { Analysis, DocumentRecord, Review } from "@/lib/types";

it("keeps evidence verification, assessment, and human review independent", () => {
  const analysis: Analysis = {
    mode: "local",
    engine: "test",
    summary: "",
    requirements: [
      {
        id: "r1",
        description: "Test requirement",
        category: "Legal",
        mandatory: true,
        confidence: 1,
        evidence: { page: 1, excerpt: "source", verified: true },
      },
    ],
    deadlines: [],
    specifications: [],
    risks: [],
    missing: [],
    inconsistencies: [],
    generatedAt: "2026-01-01",
  };
  const document: DocumentRecord = {
    id: "doc",
    name: "test.pdf",
    source: "upload",
    size: 1,
    pages: ["source"],
    addedAt: "2026-01-01",
    analysis,
  };
  function Harness() {
    const [reviews, setReviews] = useState<Record<string, Review>>({});
    return (
      <LocaleProvider>
        <ComplianceScreen
          analysis={analysis}
          document={document}
          reviews={reviews}
          search=""
          selectedRequirement={analysis.requirements[0]}
          selectedRequirementId="r1"
          onSelectRequirement={vi.fn()}
          onUpdateReview={(id, patch) =>
            setReviews((current) => ({
              ...current,
              [id]: { status: "pending", notes: "", ...current[id], ...patch },
            }))
          }
          onExport={vi.fn()}
          onOpenProcessing={vi.fn()}
        />
      </LocaleProvider>
    );
  }
  render(<Harness />);
  const row = screen.getByRole("row", { name: /Test requirement/i });
  expect(within(row).getByText("Verified")).toBeTruthy();
  const assessment = within(row).getByLabelText(
    "Compliance assessment for Test requirement",
  ) as HTMLSelectElement;
  const review = within(row).getByLabelText(
    "Review status for Test requirement",
  ) as HTMLSelectElement;
  expect(assessment.value).toBe("not-assessed");
  expect(review.value).toBe("pending");
  fireEvent.change(assessment, { target: { value: "non-compliant" } });
  expect(review.value).toBe("pending");
  fireEvent.change(review, { target: { value: "approved" } });
  expect(assessment.value).toBe("non-compliant");
  expect(within(row).getByText("Verified")).toBeTruthy();
});

function makeAnalysis(mode: Analysis["mode"] = "local"): Analysis {
  return {
    mode,
    engine: "test",
    summary: "",
    requirements: [
      {
        id: "r1",
        description: "Hold a valid licence",
        category: "Eligibility",
        mandatory: true,
        confidence: 1,
        evidence: { page: 2, excerpt: "source", verified: true },
      },
      {
        id: "r2",
        description: "Joint venture conditions",
        category: "Legal",
        mandatory: false,
        confidence: 1,
        evidence: { page: null, excerpt: null, verified: false },
      },
    ],
    deadlines: [],
    specifications: [],
    risks: [],
    missing: [],
    inconsistencies: [],
    generatedAt: "2026-01-01",
  };
}

function WithLocale({ locale, children }: { locale: Locale; children: ReactNode }) {
  const { setLocale } = useLocale();
  useEffect(() => setLocale(locale), [locale, setLocale]);
  return children;
}

function renderScreen({
  analysis = makeAnalysis(),
  source = "upload" as DocumentRecord["source"],
  onSelectRequirement = vi.fn(),
  locale = "en" as Locale,
} = {}) {
  const document: DocumentRecord = {
    id: "doc",
    name: "test.pdf",
    source,
    size: 1,
    pages: ["source", "source"],
    addedAt: "2026-01-01",
    analysis,
  };
  return render(
    <LocaleProvider>
      <WithLocale locale={locale}>
        <ComplianceScreen
          analysis={analysis}
          document={document}
          reviews={{}}
          search=""
          selectedRequirement={analysis.requirements[0]}
          selectedRequirementId="r1"
          onSelectRequirement={onSelectRequirement}
          onUpdateReview={vi.fn()}
          onExport={vi.fn()}
          onOpenProcessing={vi.fn()}
        />
      </WithLocale>
    </LocaleProvider>,
  );
}

describe("compliance matrix labels", () => {
  it("shows the requirement count once, not duplicated", () => {
    const { container } = renderScreen();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\b2\s+2 requirements/);
    expect(screen.getAllByText(/2 requirements/).length).toBeGreaterThan(0);
  });

  it("uses four columns with the review controls in the last one", () => {
    renderScreen();
    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers).toEqual(["Requirement", "Category", "Evidence", "Assessment · Review"]);
    const row = screen.getByRole("row", { name: /Hold a valid licence/i });
    const cells = within(row).getAllByRole("cell");
    expect(cells).toHaveLength(4);
    const [, categoryCell, , reviewCell] = cells as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(within(categoryCell).getByText("Mandatory")).toBeTruthy();
    expect(within(reviewCell).getByLabelText(/Compliance assessment for/)).toBeTruthy();
    expect(within(reviewCell).getByLabelText(/Review status for/)).toBeTruthy();
  });

  it("shows the source location as a page link that selects the requirement", () => {
    const onSelectRequirement = vi.fn();
    renderScreen({ onSelectRequirement });
    const link = screen.getByRole("button", {
      name: "Show source evidence for Hold a valid licence (Page 2)",
    });
    expect(link.textContent).toBe("Page 2");
    fireEvent.click(link);
    expect(onSelectRequirement).toHaveBeenCalledWith("r1");
    const row = screen.getByRole("row", { name: /Joint venture conditions/i });
    expect(within(row).getByText("No source")).toBeTruthy();
    expect(within(row).getByText("Optional")).toBeTruthy();
  });

  it("translates category chips and labels in Portuguese", async () => {
    renderScreen({ locale: "pt" });
    const row = await screen.findByRole("row", { name: /Hold a valid licence/i });
    expect(within(row).getByText("Elegibilidade")).toBeTruthy();
    expect(within(row).getByText("Obrigatório")).toBeTruthy();
    expect(within(row).getByText("Pág. 2")).toBeTruthy();
    expect(within(row).queryByText("Eligibility")).toBeNull();
    // Evidence text is never translated.
    expect(screen.getByText('"source"')).toBeTruthy();
    expect(screen.getByText("2 requisitos")).toBeTruthy();
  });
});

describe("compliance sample notice", () => {
  it("does not repeat the sample notice when the app-level demo banner is shown", () => {
    renderScreen({ analysis: makeAnalysis("demo"), source: "demo" });
    expect(screen.queryByText(/fictional and illustrative/)).toBeNull();
  });

  it("keeps the notice for demo-mode results on an uploaded document", () => {
    renderScreen({ analysis: makeAnalysis("demo"), source: "upload" });
    expect(screen.getByText(/fictional and illustrative/)).toBeTruthy();
  });
});

describe("compliance evidence on phones", () => {
  it("keeps the screen interactive until a requirement opens the evidence dialog", async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
    const app = document.createElement("div");
    app.className = "pm-app";
    document.body.appendChild(app);
    try {
      const analysis = makeAnalysis();
      const document_: DocumentRecord = {
        id: "doc",
        name: "test.pdf",
        source: "upload",
        size: 1,
        pages: ["source", "source"],
        addedAt: "2026-01-01",
        analysis,
      };
      render(
        <LocaleProvider>
          <ComplianceScreen
            analysis={analysis}
            document={document_}
            reviews={{}}
            search=""
            selectedRequirement={analysis.requirements[0]}
            selectedRequirementId="r1"
            onSelectRequirement={vi.fn()}
            onUpdateReview={vi.fn()}
            onExport={vi.fn()}
            onOpenProcessing={vi.fn()}
          />
        </LocaleProvider>,
        { container: app },
      );
      await vi.waitFor(() =>
        expect(app.querySelector(".pm-compliance-layout.is-evidence-collapsed")).not.toBeNull(),
      );
      expect(app.inert).toBeFalsy();
      expect(screen.queryByRole("dialog")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Hold a valid licence" }));
      const dialog = await screen.findByRole("dialog");
      expect(app.contains(dialog)).toBe(false);
      expect(app.inert).toBe(true);

      fireEvent.keyDown(document, { key: "Escape" });
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(app.inert).toBeFalsy();
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
      app.remove();
    }
  });
});
