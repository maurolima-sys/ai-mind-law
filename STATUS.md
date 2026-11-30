# PocketMind AI — Project Status

> Update this file whenever a PACT phase or a performance item lands on `main`.

## Current baseline

| Field | Value |
|-------|-------|
| Commit | `1d10474` (merge PR #29) |
| Branch | `main` |
| Date | 2026-11-29 |
| Tests | 258 unit tests passing across 49 files, plus the Playwright E2E suite (`bun run test:e2e`) |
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
| #14 | README, PRODUCT.md and STATUS.md aligned with the code (drift report of 2026-11-28) |
| #15 | Vitest timeout raised so full-app UI tests stop flaking |
| #16 | User guide, slide deck and evaluator walkthrough aligned with the code |
| #17 | OCR setup message points at `LLAMACLOUD_API_KEY`, not Lovable |
| #18 | Monitor engine label, failure reason and back button corrected |
| #19 | On-device error messages use the configured timeout |
| #20 | A timed-out on-device section is retried locally as two smaller ones |
| #21 | Tiny sections are merged so each model call gets real text |
| #22 | Monitor opens the analysis after a finished run; App Check lockout guidance |
| #23, #24 | Playwright E2E tests for the critical flows, run in CI; App Check errors real visitors hit are recognised |
| #25 | Processing screen says how long on-device analysis takes and points to the faster cloud path |
| #26 | STATUS.md, test counts and the evaluator walkthrough updated with the 2026-11-28 production tests |
| #27 | Hybrid recovery is bounded: the first hybrid Cloud retry has 90 s across the three models, and each on-device recovery part one 90 s attempt with no smaller retries after a timeout |
| #28 | "View analysis results" shows the live result of the built-in sample instead of the prepared demo; a first visit by deep link is no longer sent to the dashboard by the tour; `/monitor` without a run returns to Processing |
| #29 | Empty commit only (preview rebuild trigger); no code change |

## In progress

- PDF reading and analysis modes — Reading + Analysis has independent scrolling, source-page synchronization, adjustable divider and mobile tabs; Fullscreen PDF is available for files with an original PDF binary. The fictional `demo-tender` has six extracted-text sections but no original PDF attached, so the UI discloses this and disables Fullscreen PDF for that sample. Provenance tests pass (9/9), TypeScript and production build pass; targeted ESLint has no errors (one existing Fast Refresh warning). Checked with a real 3-page PDF at 1920x1080 and 390 px on 2026-11-30, and covered by `e2e/reading-analysis.spec.ts`.
- `fix/docs-production-2026-11-29` — STATUS.md and the evaluator walkthrough record the 2026-11-29 production tests.

## Performance plan

See `docs/PERFORMANCE_DIAGNOSIS.md`. AI inference accounts for more than 95% of processing time; local text extraction takes about 0.6–3.3 s.

| Item | Status |
|------|--------|
| G5 — timing instrumentation | ✅ Merged (#10) |
| G2 — remember the answering model | ✅ Merged (#11) |
| G1 — bounded parallel sections (cloud) | 🔲 Pending |
| G4 — time estimate and warning for large local/hybrid documents | 🟡 Partly: a fixed on-device time notice (#25); no per-document estimate yet |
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
- The 90 s hybrid Cloud retry and the on-device recovery parts (#27) with a real model: they run only when Gemini Nano is ready and then fails. Runs on 2026-11-29 had Gemini Nano unavailable, so the regular Cloud path was used.
- The G2 speed-up in a production multi-section run (check `executionReport.sections[n].attemptLog` in an exported analysis).

## Known gaps

| Gap | Priority | PACT phase |
|-----|----------|------------|
| `Analysis` has no `documentId` field | High | PACT-02 |
| No regression tests for B1/B2/B3 | High | PACT-05 |
| Branch protection rules not verified | Medium | PACT-01 (pending) |
| 4 test files emit `act()` warnings | Low | PACT-05 |
