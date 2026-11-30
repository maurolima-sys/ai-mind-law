import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AnalysisChecksPanel } from "@/components/pocketmind/AnalysisChecksPanel";
import { LocaleProvider } from "@/lib/i18n";

afterEach(cleanup);

describe("Checks & decision panel", () => {
  it("puts the human bid decision before the long list of term matches", () => {
    render(
      <LocaleProvider>
        <AnalysisChecksPanel
          documentId="doc"
          pages={["The supplier shall attend. Bidders must sign.", "Delivery shall follow."]}
          sourceLocations={["Page 1", "Page 2"]}
          decision={undefined}
          onSelectSource={vi.fn()}
          onSaveDecision={vi.fn().mockResolvedValue(undefined)}
          onClearDecision={vi.fn().mockResolvedValue(undefined)}
        />
      </LocaleProvider>,
    );

    const decision = screen.getByRole("heading", { name: "Human bid decision" });
    const terms = screen.getByRole("heading", { name: "Deterministic term checks" });
    expect(decision.compareDocumentPosition(terms) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
