# PocketMind AI — Project Status

> Update this file whenever a PACT phase or a performance item lands on `main`.

## Current baseline

| Field | Value |
|-------|-------|
| Commit | `f53843c` (merge PR #13) |
| Branch | `main` |
| Date | 2026-11-28 |
| Tests | 214 passing across 38 files |
| TypeScript | clean (`tsc --noEmit`) |
| Build | `bun run build` succeeds |
| Deploy | https://ai-mind-law.vercel.app/ |

## Recent work on `main`

| PR | Change |
|----|--------|
| #9 | Hybrid fallback keeps cloud-sized sections across the analysis; monitor totals stay consistent after re-chunking; scroll-to-top fixes |
| #10 | Per-attempt and per-stage timings in the execution report (G5 in `docs/PERFORMANCE_DIAGNOSIS.md`) |
| #11 | Later sections start at the Gemini model that last answered (G2) |
| #12 | Compliance matrix usability: four scannable columns with review always in view, source location as a page link, translated categories, single sample notice, mobile `inert` fix |
| #13 | `gemini-4-hydrogen` replaces `gemini-3.6-flash` in the fallback chain; Firebase MCP server in `.mcp.json`; `.env.example` and repository cleanup |

## In progress

- `docs/fix-doc-drift` — README, PRODUCT.md and STATUS.md aligned with the current code (drift report of 2026-11-28).

## Performance plan

See `docs/PERFORMANCE_DIAGNOSIS.md`. AI inference accounts for more than 95% of processing time; local text extraction takes about 0.6–3.3 s.

| Item | Status |
|------|--------|
| G5 — timing instrumentation | ✅ Merged (#10) |
| G2 — remember the answering model | ✅ Merged (#11) |
| G1 — bounded parallel sections (cloud) | 🔲 Pending |
| G4 — time estimate and warning for large local/hybrid documents | 🔲 Pending |
| G3 — latency per model and chunk size tuning | 🔲 Pending (needs G5 data) |
| G6 — cache repeated section analyses | 🔲 Pending |

## PACT phases

| Phase | Name | Status | Commit/PR |
|-------|------|--------|-----------|
| PACT-00 | Phase 0 Audit | ✅ Done | baseline `5305ca9` |
| PACT-01 | Restore CI Integrity | ✅ Done | PR #2 + PR #3 · `539961a` |
| PACT-02 | Document Identity Contract | 🔲 Pending | — |
| PACT-03 | Routes & Navigation | 🔲 Pending | — |
| PACT-04 | Processing Pipeline | 🔲 Pending | — |
| PACT-05 | Test Coverage | 🔲 Pending | — |
| PACT-06 | UX & Responsiveness | 🔲 Pending | — |
| PACT-07 | Security Gate | 🔲 Pending | — |
| PACT-08 | Acceptance | 🔲 Pending | — |

## Not yet verified

- Branch protection rules on `main`.
- `gemini-4-hydrogen` responses in production (no real request made yet).
- The G2 speed-up in a production multi-section run (check `executionReport.sections[n].attemptLog` in an exported analysis).

## Known gaps

| Gap | Priority | PACT phase |
|-----|----------|------------|
| `Analysis` has no `documentId` field | High | PACT-02 |
| No regression tests for B1/B2/B3 | High | PACT-05 |
| Branch protection rules not verified | Medium | PACT-01 (pending) |
| 4 test files emit `act()` warnings | Low | PACT-05 |
| No automated E2E tests | Low | PACT-05 |
