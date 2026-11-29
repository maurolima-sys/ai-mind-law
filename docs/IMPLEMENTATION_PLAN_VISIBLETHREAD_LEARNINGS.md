# Implementation plan: apply selected VisibleThread patterns

**Status:** Implemented on branch `feat/term-checks-bid-decision` (Checks & decision tab); not deployed.

**Scope:** Strengthen PocketMind's tender review workflow with deterministic term checks and a human-owned bid decision.

**Reference:** [VisibleThread RFP Platform Overview](https://www.visiblethread.com/rfp-platform-overview/)

## Recommendation

Use the product principles that fit PocketMind's current single-user, browser-local stage:

1. Pair generative analysis with deterministic checks that show exact text and location.
2. Connect the existing analysis, compliance review, risk review, and export into a clear human decision step.

Do not reproduce VisibleThread's full capture-to-contract suite. Opportunity sourcing, shared team workspaces, prompt libraries, SharePoint, proposal authoring, contract management, and enterprise deployment require different product and security foundations.

## Self-service evaluation as a product advantage

The supplied VisibleThread free-trial page describes a form-led, personalized demo: after submitting contact details, the visitor is invited to learn the platform with its team. It is a guided evaluation path, not immediate access to the product.

PocketMind's hosted demo is available directly in the browser. Preserve that low-friction path as a deliberate difference: let a new visitor inspect the fictional sample and reach a useful result without an account, sales form, or installation. Cloud analysis must still use the existing explicit consent flow; self-service must not mean silent cloud processing.

### Evaluation-flow acceptance criteria

- A first-time visitor can open the hosted demo and reach the built-in fictional sample without creating an account or submitting contact details.
- The evaluator walkthrough continues to explain the shortest route to a completed analysis and matrix.
- The sample is clearly identified as fictional, and the UI does not imply its result is a real tender assessment.
- Cloud analysis remains opt-in; local processing remains available where the browser supports it.
- No analytics or tracking of document text is added to measure this funnel.

## Current baseline

The repository already provides:

- Browser extraction for PDF, DOCX, and XLSX, with source locations (`src/lib/services/documentProcessing.ts`).
- AI-generated requirements, deadlines, specifications, risks, and missing information (`src/lib/types.ts`, `src/lib/services/tenderAnalysis.ts`).
- Citation verification and distinct human review and compliance-assessment states (`src/lib/services/compliance.ts`).
- Project grouping and document roles, stored in the local IndexedDB workspace (`src/lib/services/projects.ts`, `src/lib/services/localWorkspace.ts`).
- Risk review, compliance CSV export, and analysis JSON export.

The current project is local to one browser profile. It has no team identity, shared workspace permissions, or immutable decision audit log. New features must not imply those controls.

## Increment 1 — deterministic term checks

### Goal

Add a clearly separate, deterministic view of selected words and phrases in the source document. This follows VisibleThread's distinction between deterministic search and generative AI while using PocketMind's existing extraction and source navigation.

### MVP behavior

- Scan extracted text locally in the browser; do not send additional text to an AI provider.
- Start with a small, reviewed, built-in bilingual/multilingual set of literal terms, such as obligation markers and selected risk terms in English, Portuguese, and Spanish.
- Treat terms as literal text, with case-insensitive matching and safe word boundaries where applicable. Do not evaluate user-provided regular expressions.
- Show the matched term, occurrence count, short exact excerpt, and the page, paragraph, or worksheet/row source location already supplied by extraction.
- Let the user open the corresponding source location from each match.
- Label results as **term matches**, not inferred requirements, confirmed risks, compliance findings, or proof of absence.
- Show an explicit empty state that says no configured terms were found; do not imply the document has no obligations or risks.
- Do not change AI findings, severity, confidence, evidence verification, compliance assessment, or review status.

### Data and privacy

Derive matches from the selected document's already-extracted local text. In the first release, do not persist match results or add a new cloud call. If custom dictionaries are added later, scope them to the local browser and document their storage and deletion behavior.

### Acceptance criteria

- Matches retain the original source location for PDF, DOCX, and XLSX inputs.
- Repeated terms are counted predictably, and clicking a match opens the correct source location.
- Case, punctuation, accents, empty pages, and overlapping terms have explicit unit-test coverage.
- An empty result never becomes a "no risk" or "compliant" conclusion.
- The scan handles the existing 2-million-character extraction ceiling without blocking the UI; use a worker or incremental scan if measurements show that is needed.
- EN, PT, and ES labels explain that literal matches need human interpretation.

### Likely implementation areas

- Add a pure scanner under `src/lib/services/` after confirming no equivalent module exists.
- Add focused tests under `src/test/`.
- Integrate the result into the existing document analysis/review surface in `src/components/pocketmind/PocketMindApp.tsx`, following the design tokens in `DESIGN.md`.
- Add translated labels to the active EN/PT/ES locale files and include changed files in the targeted CI lint list where applicable.

## Increment 2 — human bid decision

### Goal

Let the reviewer record a decision after inspecting the analysis, term matches, compliance matrix, and risks. PocketMind records the human's choice; it does not decide whether to bid.

### MVP behavior

- Provide four states: **Undecided**, **Go**, **Go with conditions**, and **No-go**.
- Require a human-entered rationale for Go with conditions and No-go. Keep it optional for Go.
- Show the decision date and the document or project it applies to.
- Allow the reviewer to revise the decision; display the latest decision and updated date. Do not call this an immutable audit trail.
- Persist locally alongside the existing workspace data, scoped to a document or project with clear precedence. Decide the scope before coding: if a project contains multiple opportunities, store the decision per tender document; use project scope only when a project is guaranteed to represent one pursuit.
- Keep the decision out of AI-generated analysis fields. Do not derive or auto-fill it from severity, match counts, confidence, or compliance status.

### Acceptance criteria

- A user can save, edit, clear, and reload a decision without losing other workspace state.
- The decision remains attached to the correct tender after switching documents, reloading a deep link, and deleting a document.
- Go with conditions and No-go cannot be saved without a rationale.
- Export includes the selected decision, rationale, and timestamp only when the user explicitly exports it; do not add the rationale to model prompts or execution telemetry.
- Unit tests cover validation and persistence; a UI test covers save/reload and document isolation.
- EN, PT, and ES translations consistently describe the decision as human-authored.

### Likely implementation areas

- Add a domain type and validation in `src/lib/types.ts` and a focused service module under `src/lib/services/`.
- Extend the existing local workspace state in `src/lib/services/localWorkspace.ts`; use an additive IndexedDB state change, preserving old records and existing data.
- Add a decision panel to the existing project/document workflow and a deliberate export path. Do not add database migrations or a new backend.
- Cover the new path with tests and add it to the engineering smoke-flow table.

## Delivery sequence

1. **Baseline:** confirmed the existing analysis surface, source navigation, local workspace persistence/deletion, and no-signup demo path. The decision is scoped to a tender document.
2. **Term scan:** implemented the local literal scanner, translated labels, and source-linked results in the analysis Checks tab. It does not modify generated findings, compliance, severity, or review state.
3. **Decision record:** implemented human-authored Go / Go with conditions / No-go states, validation, per-document IndexedDB persistence, clearing, deletion cleanup, and explicit JSON export. Undecided is represented by no saved decision.
4. **Review:** updated the README and user guide. TypeScript, targeted ESLint, and production build passed. Tests and browser walkthrough were not run. No deployment or preview verification was performed.

## Implementation notes

- `src/lib/services/termChecks.ts` scans the extracted document text locally with a reviewed built-in EN/PT/ES literal dictionary. Results show counts, short source excerpts, and locations; each match opens the existing source view. The empty state explicitly avoids claiming that no risk exists.
- `src/components/pocketmind/AnalysisChecksPanel.tsx` adds the Checks tab content and human decision form. `PocketMindApp.tsx` connects the panel to current document selection, existing source navigation, persistence, and opt-in JSON export.
- `src/lib/services/bidDecision.ts` validates decision states and rationale; `localWorkspace.ts` stores each document's latest decision additively in the existing workspace record. Existing local workspace records remain readable.
- EN, PT, and ES strings are in `src/lib/i18n/`. The self-service demo and its existing cloud-consent behavior were left in place.
- The MVP does not provide an immutable decision history, automated bid scoring, custom dictionaries, team collaboration, or a guarantee that the built-in term set finds every relevant clause.

Keep the two increments separable: ship term checks without waiting for decision persistence if that second increment creates regression risk.

## Deferred ideas

- **Amendment/version comparison:** valuable for tenders, but requires a trustworthy document-pairing and change-location design. Plan after the two MVP increments.
- **Approved evidence collections and reusable prompt library:** defer until access boundaries, source freshness, and document deletion behavior are designed.
- **Shared team workspaces, assignment, comments, SSO/RBAC, customer-managed hosting, air-gap, or certifications:** out of current scope; these require identity, backend isolation, security review, and operational evidence.
- **Opportunity discovery, proposal drafting, contract lifecycle, and external integrations:** do not build as part of this plan; they would broaden the product beyond its current strength.

## Release guardrails

- Preserve separate cloud AI and OCR consent gates and keep provider keys server-side.
- Keep document extraction and deterministic term matching local.
- Never log document text, matches, or decision rationale.
- Describe on-device, cloud, and local-storage behavior accurately; do not claim encryption, certification, team isolation, or immutable auditability without verified implementation.
- Treat a term match as a pointer for review, not an interpretation or guarantee of completeness.
