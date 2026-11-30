# Changelog

All notable changes to PocketMind AI are documented here.  
Format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Docs — evaluator walkthrough records the final rubric and Q&A state

- `docs/guides/EVALUATOR_WALKTHROUGH.md` §12: the evaluation rubric row is now ✅ — served only to allowlisted accounts by the server (PR #51), checked in production at `67f8794` (owner sees the 37 criteria; no criterion text in the 13 public JavaScript files), with the public Git history noted. §7: the Q&A shows its processing source under each answer, and cloud consent now carries from Processing to Analysis (PR #52). §11: 342 tests in 63 files, all passing, at main `67f8794`.

### Security — the evaluation rubric is served only to allowlisted accounts

- Production keeps the evaluation dashboard on, and PR #48 only removed the rubric from builds where it is off, so the criteria were still readable in the public `EvaluationPage-*.js` chunk. Signing up is open (email or Google), so a Supabase session alone did not restrict who could open the page either.
- The criteria moved to `src/lib/evaluationCriteria.ts`, which only the new `getEvaluationCriteria` server function uses (through `src/lib/evaluationAccess.ts`). The server checks the caller's access token with Supabase (`/auth/v1/user`) and returns the criteria only to a confirmed email in the server-only `EVALUATION_ALLOWED_EMAILS` variable. Other accounts see "This account does not have access"; with the variable empty, nobody gets the rubric. The workspace receives the criteria as a prop; the stored progress format is unchanged.
- The evaluation seed exports (`docs/evaluation/*.json`) are removed from the tree and the folder is ignored. They, and earlier versions of the rubric, remain in Git history: the repository is public and published history is not rewritten.
- Verification: new `src/test/evaluation-access.test.ts` (11: allowlist parsing, allowed, not listed, unconfirmed, invalid token, not configured, client files never import the criteria) failed before the change; a logout-test case checks the token is sent and a refused account sees no criteria. Production build **with** the dashboard flag on: rubric text in 0 public files, 1 server file.

### Improved — tour narration can use ElevenLabs, and only for the tour's own texts

- The narration server function now tries ElevenLabs (`eleven_multilingual_v2`, a voice per language: en George, pt Brian, es Laura; override with `ELEVENLABS_VOICE_ID`), then Mistral Voxtral, then lets the browser speak with `speechSynthesis`. Audio is cached per server instance, so replaying the tour does not pay twice.
- Security: the endpoint used to accept any text, which made it a free text-to-speech proxy on the project's keys. It now voices only the exact guided-tour step texts in en, pt or es, built from the i18n dictionaries (`src/lib/tourNarrationText.ts`); any other text gets no audio and no provider call. Provider keys stay server-only.
- Status on 2026-11-30: both provider accounts were out of budget (ElevenLabs free tier 10 000/10 000 credits used, `quota_exceeded`; Mistral `402` no API budget), so production keeps the browser voice until credits are available; no redeploy is needed then. `ELEVENLABS_API_KEY` and `MISTRAL_API_KEY` already exist in Vercel Production and Preview.
- Verification: new `src/test/tour-narration-tts.test.ts` (8) failed before the change: allowlist covers every step in every language and refuses anything else; ElevenLabs first with the key only in a header; Mistral fallback; no audio when nothing is configured or every provider fails; no provider call for non-tour text. A live call with the local key returned ElevenLabs `quota_exceeded` and the code fell back as designed.

### Fixed — cloud consent survives Processing → Analysis for the same document

- With Cloud AI selected, the Q&A panel's "Review cloud consent" link opened Processing. Turning the consent switch on there and choosing **Ask about this document** led back to an Analysis screen that still refused with "Enable cloud consent in Processing & privacy, or choose on-device only.", and Processing showed the switch off again (reproduced in production, build `9bcc67c`). The documented flow lost consent the same way: Processing → consent on → **Confirm and continue** → monitor → **View analysis results** opened an analysis completed in Cloud whose Q&A still asked for consent. Cause: every screen route mounts its own `PocketMindApp`, and consent was only component state, so the route change discarded it.
- New `src/lib/sessionProcessing.ts` keeps the document id, mode and consent in module memory for the life of the page. Nothing is written to localStorage, sessionStorage or IndexedDB, so a reload still clears consent ("Consent is never saved"). A new mount restores consent only for the same document. Switching document, switching to on-device or the sample, unticking the switch and saving new preferences all still revoke consent, now through one `revokeCloudConsent()` helper that also clears the in-memory record.
- Verification: new `src/test/cloud-consent-round-trip.test.tsx` mounts one app per route as production does. It gives consent on Processing, clicks the real **Ask about this document** button and asks that the Q&A no longer shows "Review cloud consent". A second case runs **Confirm and continue** with a mocked Cloud analysis, goes through the real `/monitor` page and **View analysis results**, and asks the same. Both cases failed against `main`'s `PocketMindApp.tsx` and pass with the fix. Two guard cases check that consent is not carried over to another document and is never written to browser storage. Commit `3e2726a`.

### Docs — evaluator walkthrough matches v0.6.2

- `docs/guides/EVALUATOR_WALKTHROUGH.md`: §5 now describes the panels as they are (source left, analysis right), the five analysis tabs, Checks & decision (deterministic term checks and the human bid decision) and Reading + Analysis, and says which of these were checked in production (build `4c30d02`, after PR #49) versus locally and in a Vercel Preview. §10 states that each row names its environment (local, Preview, production). §11 gives the current test count: 318 tests in 60 files, all passing, at main `4c30d02`. §12 adds the version label (`v0.6.2`, checked in production) and the status of the evaluation rubric: excluded from builds without the dashboard flag since PR #48, but still readable in production while the flag remains set there.

### Improved — the v0.6.2 workspace is reachable from the first screen

- Reading + Analysis was entered only through an unlabelled 15 px icon in the reader toolbar, so the side-by-side workspace started below the fold under the document card and summary. It is now a labelled button beside Export JSON in the document header (the icon is removed, leaving one entry point). The header wraps on narrow screens instead of pushing Export JSON off a 375 px viewport.
- The human bid decision now comes first in Checks & decision; before, it sat below every term match (23 on the sample).
- Term-check excerpts are cut at word boundaries ("…ctor licence" became "…contractor licence").
- Verification: three new tests failed before the change and pass after (`term-checks.test.ts` word boundaries, `analysis-checks-panel.test.tsx` decision order, a `processing-provenance` case for the labelled button). Full suite 312/312, tsc, lint. Checked in the browser at 1440x900 (button opens the split on the first screen; decision above the term list; excerpts start on a word) and 375x812 (no horizontal scroll).

### Security — the internal evaluation rubric is no longer shipped to every visitor

- The `/evaluation` route returned 404 in production, but it statically imported the evaluation workspace, so the full rubric (`EVALUATION_CRITERIA`) and its storage key were compiled into the public entry bundle (`assets/index-*.js`) that every visitor downloads. A security scan flagged it as readable without signing in.
- The flag check now also runs at build time (`__EVALUATION_BUNDLED__` in `vite.config.ts`, same rule as the route guard, moved to `src/lib/evaluationFlag.ts`). The route loads `EvaluationPage` through a dynamic import behind that constant, so production builds without `VITE_ENABLE_EVALUATION_DASHBOARD=true` contain no evaluation code at all.
- Verification: new `src/test/evaluation-bundle.test.ts` (3) failed before the fix. Production build without the flag: rubric text found in 0 output files; control build with the flag on: found in 2 (1 public), so the check does detect it. Existing evaluation route and logout tests (14) still pass.

### Fixed — React hydration error #418 on page load

- Production logged `Minified React error #418` (text mismatch) on `/analysis/demo-tender`. Root cause: the analysis summary printed the sample's date with `toLocaleDateString()` and no locale, so the Vercel server sent `11/10/2026` (en-US) while a browser in en-GB rendered `10/11/2026`, and React discarded the server HTML. The dashboard's "today" label had the same flaw across time zones and around midnight, as did the saved-result and bid-decision timestamps.
- New `src/components/pocketmind/LocalDate.tsx` (`LocalDate`, `useLocalDateFormatter`, `useHydrated`): during server rendering and hydration a stored date shows as its UTC ISO form (`2026-11-10`) and "today" stays empty; right after hydration both switch to the viewer's locale and time zone. Used by the dashboard date, the analysis summary date, the saved-result notice and the bid decision timestamp.
- Tests: `src/test/local-date-hydration.test.tsx` renders on the server under one locale (or day) and hydrates under another; all three cases failed with React's hydration mismatch before the fix. Commit `4558dd4`.

### Fixed — the published build and the sample now agree with themselves

- The build label said `v0.4.0` while the in-app changelog announced 0.6.2: the version was a literal in `vite.config.ts`. `package.json` now carries `"version": "0.6.2"` and the build reads it from there.
- The illustrative sample was named "Riverside Civic Centre - Construction Tender.pdf" (project "Riverside City Council") while its pages are the City of Northbridge LED street-lighting tender NB-2026-114, and it was "analysed" on 12 May 2025 though added on 10 Nov 2026. It is now "Northbridge Smart LED Street Lighting - Tender NB-2026-114.pdf", project "City of Northbridge", analysed 10 Nov 2026.
- The analysis screen stated twice that the prepared sample analysis is illustrative (the workspace banner and an inline warning). The inline warning now shows only for an AI analysis of the sample, which the banner does not cover.
- In the Reading + Analysis split, the analysis tab bar scrolled sideways and clipped "Checks & decision" (term checks and the human bid decision). The tabs now fit on one row at 1440 px and wrap to a second row in narrower panels instead of clipping.
- Verification: new `src/test/demo-consistency.test.ts` (version source, sample name and date) and a new case in `src/test/processing-provenance.test.tsx` (one illustrative notice) failed before the fix and pass after. Tab layout checked in the browser at 1440x900 (5 tabs on one row, label `v0.6.2`) and 1024x768 (wraps, nothing clipped); jsdom cannot measure layout, so no unit test for it.

### Improved — immersive PDF reading mode

- Added Reading + Analysis alongside Standard Analysis and Fullscreen PDF. The split mode reuses the existing findings panel, supports independent PDF/analysis scrolling, page/source synchronization, a keyboard and pointer adjustable divider, and PDF/analysis tabs on mobile. Fullscreen reading retains PDF.js rendering, navigation, zoom, fit-to-width/page and original-file download. The viewer hides its duplicate filename/page caption while immersive.
- Root cause at `/analysis/demo-tender`: the fictional six-section sample contains extracted text only and has no attached original PDF binary. The UI now clearly labels this limitation and disables Fullscreen PDF for the text-only sample; it never presents extracted text as the original PDF. Uploaded PDFs continue to render from their original file.
- Fixed before merge: on a document that already had an analysis, Reading + Analysis kept the whole page (title, document card, summary) above an 8,000 px tall split, because the mode class was set only on the "no analysis yet" branch of the analysis screen; the page heading is now hidden too. The analysis column now scrolls as one block with its tabs pinned (a generic flex rule had squeezed the tabs and filters to a few pixels), and returning from Fullscreen PDF restores the analysis scroll position and the active PDF page.
- Verification: `src/test/processing-provenance.test.tsx` (9) asserts the mode on the analysis screen; new `e2e/reading-analysis.spec.ts` uploads a PDF, runs a mocked Cloud AI analysis and checks at 1920x1080 that the PDF and the analysis sit side by side under the toolbar with no page scroll, that a finding's source button keeps the PDF on its page, and that Fullscreen PDF returns to the split (it fails without the fix: panels started at 544 px). Checked in the browser with a real 3-page PDF at 1920x1080 (58/42 split, independent scrolling, source-page sync, keyboard divider, restored context) and at 390 px (PDF and analysis tabs, no sideways scroll).

### Improved — one completion cue on the Processing monitor

- When an analysis finishes (status "completed" is set only after evidence verification and saving), the monitor plays one short, quiet two-note chime generated in the browser, and shows a primary **View analysis results** button beside the status at the top, visible without scrolling; it opens the analysis of that run. It is now the only results button on the monitor: the duplicate in the page header and the one in the results card are removed (the header still links back to Processing while a run is running, waiting, failed or cancelled). The previous beep after every validated section is removed. No chime when the monitor opens on a finished run, on a failure, on re-render, or when audio is unavailable or blocked. The existing Settings switch now reads "Completion sound" (same stored preference). English, Portuguese and Spanish copy.
- Tests: `src/test/monitor-completion-cue.test.tsx`; `src/test/processing-monitor.test.tsx` and `src/test/monitor-back-link.test.tsx` now expect a single results button. The evaluator walkthrough describes the new completion state.

### Fixed — horizontal page scroll in narrower windows

- Between about 760 and 1000 px of window width, with the sidebar open, Processing and Compliance scrolled sideways. Causes: grids without `minmax(0, 1fr)` grew to their content's minimum width (processing, analysis, compliance and risk screens); the three processing cards used `repeat(3, 1fr)`; the confirmation bar, the flow footer and the compliance toolbar could not wrap; and the 860 px rule hiding the workspace label lost to a later rule of equal specificity, so the top bar pushed the workspace menu out of view. The cards now wrap by available width, those bars wrap only when needed, and below 860 px the top bar hides the workspace label and the Firebase status text (the status dot and the button's accessible name remain). Wide desktop layouts are unchanged.
- Tests: `e2e/narrow-layout.spec.ts` (no horizontal scroll and a reachable workspace menu on `/`, `/processing` and `/compliance` at 760, 900 and 1000 px). README and the evaluator walkthrough now describe the gap as fixed for those widths.

### Docs — evaluator walkthrough: LlamaParse OCR verified locally

- `docs/guides/EVALUATOR_WALKTHROUGH.md`: section 10 now records the 2026-11-30 end-to-end OCR test of a 3-page scanned PDF (local development server, not production: consent gate, OCR of 3/3 pages, Hybrid cloud-fallback analysis with 66 and then 79 findings, the two interface fixes in PRs #37 and #38, OCR failure not tested). Adds a "Scanned PDFs (optional OCR)" walkthrough, states in the privacy section that the LlamaParse consent is separate from the Firebase cloud consent, and updates the local test count to 288 tests in 54 files at `063f425`.
- `README.md` and the walkthrough: the scanned-PDF OCR test is no longer described as pending or unverified; both now say it passed locally and is still unverified in production. Both record the 2026-11-30 production test of build `1c4599a` (Hybrid on the fictional sample: 2 min 14 s, 19 findings, answered by `gemini-3.5-flash-lite`; consent redirect and Compliance matrix checked), the walkthrough's expected time becomes 1–3 minutes, and the top bar's horizontal overflow below about 970 px is recorded as a known layout gap.

### Fixed — missing items that the pages answer are now shown with their evidence

- A scanned RFP listed the delivery address, the scored evaluation criteria, the clarification contact and the bond requirement as missing although each was on its pages. The merge now checks four topics (address, evaluation criteria with point values, contact e-mail, bonds) against the extracted page text. A matching missing item is kept, not removed, and is shown with the page and excerpt that appear to answer it, so a reviewer can confirm or dismiss it. Items asking for a detail the text cannot prove (bond amount, contact name, website) are never flagged (`src/lib/services/missingReconciliation.ts`, optional `Analysis.missingEvidence`).
- Tests: `src/test/missing-reconciliation.test.ts`, `src/test/missing-evidence-findings.test.ts`. Commit `f22c840`, PR #39.

### Fixed — "Confirm and continue" looked stuck on scanned PDFs

- On a fully scanned PDF the app correctly returned to Processing with the LlamaParse OCR panel as the next step, but the panel rendered far below the fold with no scroll or focus change, so the click appeared to do nothing. The panel is now scrolled into view and focused when it appears.
- Tests: `src/test/processing-extraction-stall.test.tsx`. Commit `6d4164a`, PR #37.

### Improved — one next action on Processing when a PDF needs OCR

- While a scanned PDF still needs text extraction, "Confirm and continue" is replaced by "Extract the text first ↓", which moves to the OCR panel, so the screen no longer shows two competing primary actions. The panel now numbers the two steps (extract with LlamaParse, then the analysis in the chosen mode) and states that the Firebase AI Logic cloud consent is separate. In Hybrid or Cloud mode without that consent, a line under the disabled "Extract text with LlamaParse" button says what is missing. English, Portuguese and Spanish copy.
- Tests: `src/test/processing-extraction-stall.test.tsx`. Commit `97e689f`, PR #38.

### Fixed — a submission deadline found in one section was still listed as missing

- Each section is analysed on its own and the merge only concatenated the "missing" lists, so a submission deadline found with page evidence in one section could still appear under "Missing" because another section did not contain it. The merge now drops that one contradiction, only when a found submission deadline has a date and verified page evidence; every other missing item is kept as reported (`src/lib/services/missingReconciliation.ts`).
- Tests: `src/test/missing-reconciliation.test.ts`. Commit `78f6cfe`, PR #38.

### Fixed — dark theme contrast and access

- Replaced fixed white UI surfaces and fixed dark text with the existing theme tokens, added dark semantic surfaces for status panels, and made the guided-analysis card adapt to dark mode. Added a persistent light/dark control in the top bar so either appearance can be selected from any screen.
- Tests: `src/test/workspace-search.test.tsx`.

### Improved — workspace header controls

- The workspace search now opens with Ctrl+K / ⌘K, searches across documents, extracted text, project names, requirements and risks, and opens a selected result. Escape clears a focused search; Firebase status closes with Escape or a click outside, and its control exposes dialog state to assistive technology.
- Tests: `src/test/workspace-search.test.tsx`.

### Added — selectable dark theme

- Settings now offers light, dark and device-driven appearance. The choice is saved with browser preferences and applied across shared interface colour tokens; device changes are followed while the system option is active. Added English, Portuguese and Spanish labels.
- Tests: `src/test/preferences.test.ts`, `src/test/settings-screen.test.tsx`.

### Fixed — the guided tour vanished after its first step

- Each route mounts its own app instance, and the tour kept its step only in memory. On step 2 it moves to `/documents`, so the new instance started with the tour off (and, before PR #28, would have restarted at Welcome). The current step is now kept in this tab's `sessionStorage` (`pocketmind.tour.step`): the next page resumes at that step, and a tour in progress continues on any page. Finishing, skipping or closing the tour clears it. A first visit by deep link still keeps its page.
- Checked locally: all 9 steps across `/`, `/documents`, `/processing`, `/analysis/demo-tender` and `/compliance`, ending with the tour marked completed.
- Tests: `src/test/tour-route-change.test.tsx`.

### Added — local term checks and a human bid decision

- **Checks & decision** tab on the Analysis screen. It scans the already-extracted text in the browser for a built-in list of literal obligation, threshold and risk terms (EN/PT/ES), shows each match with a short excerpt and a link to its source location, and sends nothing to an AI provider. Matches are labelled as literal term matches, not requirements, risks or compliance findings, and an empty result does not mean the document has none. Text is compared in Unicode NFC, so accented terms also match decomposed text from PDF extraction.
- A human **Go / Go with conditions / No-go** decision per document, stored only in this browser's workspace. Go with conditions and No-go need a rationale; the decision can be revised or cleared, is removed with its document, and is included in **Export JSON** only when one has been saved. It is never derived from AI findings and is not sent to any model.
- Docs: README, user guide, `docs/IMPLEMENTATION_PLAN_VISIBLETHREAD_LEARNINGS.md`, and new `docs/SECURITY_AND_PRIVACY.md` and `docs/FORMAT_SUPPORT_AND_LIMITS.md` (linked from the README and the walkthrough).
- Tests: `src/test/term-checks.test.ts`, `src/test/bid-decision.test.ts`.

### Docs — record the 2026-11-29 production tests

- `docs/guides/EVALUATOR_WALKTHROUGH.md`: adds the 2026-11-29 production test of build `1d10474` (Hybrid on the fictional sample without Gemini Nano: 57 findings in 1 min 37 s, `gemini-3.8-flash` timeout at 56 s, `gemini-4-hydrogen` answered in 37.6 s; the results screen and JSON export showed the live run) to the quick start and the "not yet verified" table; test count is 258 tests in 49 files.
- `README.md`: the banner cites the latest production verification (2026-11-29) instead of 2026-11-20.
- Demo video: the README header and the walkthrough submission checklist link the main demo video (`SOgNUPxAylk`); the walkthrough also links the later video and the Devpost page.
- `.gitignore`: local tool folders (`.claude/`, `.codex/`), `_worktrees/`, internal working notes in `docs/governance/`, and every `*-analysis*.json` export at the root stay out of the repository.
- `STATUS.md`: baseline moved to `1d10474` (PR #29) with 258 unit tests in 49 files; recent work lists PRs #26–#29; `gemini-4-hydrogen` is no longer listed as unverified in production, and the 90 s hybrid recovery with a real model is; the outdated "No automated E2E tests" gap is removed (Playwright runs in CI since PRs #23–#24).

### Fixed — reloading the monitor went to the dashboard

- The run shown on `/monitor` lives only in memory. Reloading the monitor, or opening it in another tab, found no run and redirected to `/`, away from the processing flow. It now returns to **Processing** (`/processing`, replacing the history entry), where runs start and the latest result is listed. A finished analysis is still opened from **View analysis results**.
- Tests: `src/test/monitor-without-run.test.tsx`.

### Fixed — a first visit by deep link landed on the dashboard

- The guided tour starts by itself on a first visit and opens its first step on the dashboard. A first visit to a deep link (`/processing?doc=…`, `/analysis/demo-tender`, `/compliance`) therefore ended on `/` instead of the page that was opened. The tour now starts by itself only on the dashboard (`shouldAutoStartTour`); elsewhere it can still be started from the tour button.
- Tests: `src/test/tour-deep-link.test.ts`.

### Fixed — "View analysis results" showed the prepared demo instead of the live result

- After a live analysis of the built-in fictional sample, **View analysis results** opened `/analysis/demo-tender`, which reloads the workspace. The sample was never saved, so that screen showed the prepared demo analysis and **Export JSON** exported the demo, not the run the person had just waited for. A live analysis of the sample is now saved in this browser and restored on load (`restoreDemoDocument`); the prepared demo is still used when no live run exists, and **Clear workspace** removes the saved run.
- Checked locally: a hybrid run of the sample (54 findings) now opens as "Cloud AI (hybrid fallback)" with its execution report in the export.
- Tests: `src/test/sample-live-analysis.test.ts`.

### Fixed — bound hybrid inference retries

- When the on-device pass fails in hybrid mode, the Cloud AI retry for that section now has 90 seconds in total instead of 180, still across all three models (`gemini-3.8-flash` → `gemini-4-hydrogen` → `gemini-3.5-flash-lite`, or starting from the model that last answered), so each gets about 26 seconds. A two-model limit was tried and dropped: in a production hybrid run on 2026-11-28, the first two models each timed out at about 56 s and `gemini-3.5-flash-lite` answered in 6 s, so dropping the third model would have failed that section.
- This limit covers only the section where hybrid first falls back. Later sections in the same run go straight to Cloud AI with the full 180-second budget. Cloud-only mode is unchanged.
- If that Cloud AI retry fails, each on-device recovery part (up to 4 000 characters) gets one 90-second attempt. A timed-out part ends the run instead of being retried at smaller sizes; an oversized-input error can still use smaller parts. A 16 000-character section can still take up to about 8 minutes in the worst case: 45 s on device, 90 s in the cloud, then four 90-second on-device parts in sequence.
- Docs: `README.md`, `CLAUDE.md`, `docs/guides/EVALUATOR_WALKTHROUGH.md` and `docs/guides/POCKETMIND_USER_GUIDE.md` describe these hybrid limits separately from the cloud-only budget.
- Test count in `STATUS.md` and the walkthrough: 249 tests in 46 files.
- Tests: `src/test/model-fallback.test.ts` (shorter total budget) and `src/test/processing-events.test.ts` (the third model is still reached when the first two time out, and a cloud failure followed by a timed-out on-device recovery).

### Docs — bring status and test counts up to date

- Rechecked the 2026-11-28 drift report against `main`: PRs #14 and #16 had already fixed its README, PRODUCT.md and guide items.
- `STATUS.md`: baseline moved to `fc57091` (PR #25) with 246 unit tests in 46 files; recent work now lists PRs #14–#25; the finished drift-fix branch is no longer "in progress"; G4 is marked partly done (fixed on-device time notice, no per-document estimate).
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: test count is 246 tests in 46 files.
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: adds the 2026-11-28 production tests: the Cloud AI sample run (54 findings in 1 min 31 s), two hybrid runs of an uploaded 3-page PDF that the cloud fallback completed (6 min 12 s and 3 min 2 s, with the second run's per-model timings), and the on-device-only run that stopped at section 2 of 4.
- `CLAUDE.md`: the server-only keys are `FIRECRAWL_API_KEY`, `MISTRAL_API_KEY` and `LLAMACLOUD_API_KEY`; `ELEVENLABS_API_KEY` is no longer used by the app.

### Changed — set expectations for on-device analysis time

- Production runs showed Gemini Nano taking minutes per section, while a Cloud AI analysis of the sample finished in 1 min 31 s. The inference-policy text shown just above **Confirm and continue** now says so (en/pt/es): on-device-only analysis "can take several minutes per section… Cloud AI usually finishes a short tender in 1–2 minutes", and hybrid on-device steps "can take several minutes per section before the cloud fallback is used".
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: the quick start opens with the time to expect and the fastest path for judges.
- Tests: `src/test/on-device-time-notice.test.ts`.

### Added — end-to-end tests with Playwright

- `@playwright/test` 1.65.1, `playwright.config.ts`, and `bun run test:e2e`, which runs Chromium against a local dev server. Firebase App Check, reCAPTCHA Enterprise and Gemini calls are answered by network doubles in `e2e/fixtures.ts`, so runs are deterministic, spend no quota and send nothing to Google.
- Flows covered: cloud consent blocks a run; Cloud AI analysis of the sample falls back from `gemini-3.8-flash` (500) to `gemini-4-hydrogen`, completes, and the monitor's header link opens the analysis; an App Check 403 shows the lockout guidance and goes back to Processing; a PDF upload stays in the local library after a reload.
- CI runs the suite in a new `e2e` job after `validate`, and uploads the Playwright report on failure.

### Fixed — found by the new E2E tests

- App Check failures showed the raw SDK error with a Google URL. The ones real visitors hit are `appCheck/initial-throttle` ("AppCheck: 403 error. Attempts allowed again after 01d…") and `appCheck/recaptcha-error` (reCAPTCHA blocked or failing, for example by an ad blocker); `appCheck/fetch-status-error` was also not recognised. All are now classified as the App Check lockout and show the guidance (private window, another browser, or on-device mode). Test: `src/test/app-check-rejection.test.ts`.
- The E2E dev server runs without the local App Check debug token, so tests use the reCAPTCHA provider like CI and real visitors. The upload test generates a fictional PDF instead of using a git-ignored sample.
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: the previous change wrongly said Cloud AI could be picked on the Processing screen without visiting Settings. New visitors start in Hybrid, so the middle card is the Hybrid card. The quick start again selects Cloud AI in Settings, and notes that Hybrid also works.

### Fixed — monitor "back" after a finished run, and App Check lockout guidance

- After a completed analysis, the monitor's header link said "← Back to Processing" and went to `/processing`. It now reads "← View analysis results" and opens the finished analysis (`MonitorBackLink`). While a run is in progress, failed or cancelled, it still goes back to Processing, now with `?doc=<id>`.
- The App Check lockout message (en/pt/es) now says what a person can do: try a new private window or another browser, or switch to on-device mode, which does not need App Check. In production, a browser that had failed one App Check exchange kept failing, while a fresh private window completed a Cloud AI analysis (54 findings in 1 min 31 s, answered by `gemini-4-hydrogen`).
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: the quick start selects Cloud AI directly on the Processing screen (the Settings step was unnecessary), explains the lockout and its workarounds, and records the 2026-11-28 production cloud run.
- Tests: `src/test/monitor-back-link.test.tsx`.

### Fixed — tiny sections cost a model call each, and stalled on-device analysis

- Heading detection split documents into many tiny sections, such as a cover-letter title alone (31 characters in `request_for_proposal.pdf`). Each section is one model call. The on-device model was seen stalling for the full 180 s on such near-empty input, and a section that small is below the split-and-retry minimum.
- `chunkTenderText` now merges sections shorter than `MIN_SECTION_CHARACTERS` (500) into the next section, or the previous one at the end, without exceeding the section size limit or changing any source text. Merged headings are joined and capped at 240 characters.
- Section counts on the sample tenders (on-device / cloud): `request_for_proposal.pdf` 4→3 / 3→2; `utility-office-rfp.pdf` 80→39 / 78→37; `MUTD-CMAR-RFP-24-04.pdf` 706→89 / 679→61; `SEDA-Vinyl-Siding-Facia-RFP.pdf` 18→5 / 18→5.
- Tests: `src/test/chunk-tiny-sections.test.ts`. The heading-separation test in `tender-analysis.test.ts` now uses sections longer than the minimum.

### Fixed — on-device-only analysis stopped at the first slow section

- In on-device-only mode, one section that passed the 180 s on-device generation timeout ended the whole analysis. A production run stopped requesting section 2 of 4 after 05:32. Now a timed-out section is split in half and retried **on this device**, at most once per section (`MAX_ON_DEVICE_TIMEOUT_SPLITS`). Nothing is sent to the cloud. If a half also times out, the analysis stops with the timeout message as before.
- The monitor shows a new `local-split` event ("Section N took too long on this device; retrying it as two smaller sections…", en/pt/es).
- Hybrid mode is unchanged: there, an on-device timeout still goes to the consented cloud fallback.
- Tests: `src/test/on-device-timeout-recovery.test.ts`.

### Fixed — on-device timeout message stated the wrong limit

- When on-device generation timed out, the message said the model gave no result "within 120 seconds" (en/pt/es), but the enforced limit is 180 s (`ON_DEVICE_GENERATION_TIMEOUT_MS`). The message now takes the number from that constant, so it stays correct if the limit changes.
- Tests: `src/test/on-device-timeout-message.test.ts`.

### Fixed — processing monitor and Processing screen issues found in a judge walkthrough

- The monitor's "Inference engine" said **On-device** during a Cloud AI run before any response arrived, because cloud runs also emit `model-ready`. The `initializing` event now carries the selected mode, and the label shows Cloud / On-device / Hybrid policy until a response reports the real source. The label is translated (en/pt/es).
- A failed run showed "Processing failed" with no reason. The monitor now shows the same message as the app (for example the App Check errors), passed through the run's `errorMessage`.
- "Back to Processing" after a failure opened the analysis page. It now goes to `/processing?doc=…`.
- The Processing screen's sample output showed invoice fields (invoice number, vendor) in a tender app; it now shows tender fields. The local-processing card no longer claims "Works offline".
- Tests: `src/test/monitor-ui-bugs.test.tsx`.

### Fixed — OCR setup message pointed to a Lovable connector

- When external OCR is not configured, the app told users to "link the LlamaParse Platform connector … in Lovable". The OCR server function reads `LLAMACLOUD_API_KEY` from the server environment and uses no connector. The message now says to set `LLAMACLOUD_API_KEY` (en/pt/es), and the user guide quotes it. STATUS.md and the evaluator walkthrough now give the new test count (217 tests, 39 files).
- `AGENTS.md` and `CLAUDE.md`: the OCR rule now matches the code (server function reading `LLAMACLOUD_API_KEY`, per-document consent) instead of requiring a Lovable connector, and keeps the ban on calling LlamaParse from browser code.
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: the secrets row now states that `.env` holds the public Firebase web config (it said `.env` was gitignored, which is false); hybrid on-device pass of 45 s; fixed fallback waits (3 s, 6 s plus jitter) instead of "exponential backoff"; execution-report limits updated for `attemptLog` and `stages`.
- Tests: `src/test/ocr-setup-message.test.ts`.

### Changed — guides aligned with the code (drift report)

- `docs/guides/POCKETMIND_USER_GUIDE.md`: the hybrid on-device pass is 45 s (180 s only in on-device-only mode), the cloud chain is Gemini 3.8 Flash → Gemini 4 Hydrogen → Gemini 3.5 Flash-Lite with 60 s attempts and a 180 s section budget, and later sections start at the model that answered. The compliance matrix is described with its four columns, the separate assessment and review (Pending / Reviewed / Approved), how old Satisfied/Unclear rows carry over, local IndexedDB persistence (not "session only"), and the current CSV columns and subtitle.
- `docs/guides/POCKETMIND_POWERPOINT.md`: same review states and persistence note on the compliance slide.
- `docs/guides/EVALUATOR_WALKTHROUGH.md`: four-column matrix with source links; test count 214 (38 files).

### Fixed — flaky UI test timeouts

- `vitest.config.ts` sets `testTimeout: 20_000`. Full-app render tests take about 1 s alone but reached 4.7–5 s (and once timed out in `src/test/evaluation.test.tsx`) under full-suite load, against Vitest's 5 s default. Some tests in `processing-provenance.test.tsx` already worked around this with per-test 15–25 s timeouts; `evaluation`, `evaluation-logout` and `compliance-screen` had none.

### Changed — documentation aligned with the code (drift report)

- README: the build label now comes from the deployed commit instead of a hard-coded hash. Narration is documented as Mistral Voxtral TTS (not ElevenLabs), and LlamaParse OCR as a server function using `LLAMACLOUD_API_KEY` (not the Lovable connector). The execution report section now covers `stages` and `attemptLog`. The hybrid on-device pass has a 45 s budget, and the 2026-11-23 on-device-only run is no longer contradicted elsewhere.
- PRODUCT.md: review states now match the app (compliance assessment plus pending / reviewed / approved human review), and the confidence claim is limited to analysis findings.
- STATUS.md: baseline `f53843c`, 214 tests, PRs #12 and #13 listed.

### Changed — repository hygiene and Firebase MCP server

- `.mcp.json` adds the Firebase MCP server, pinned to `firebase-tools@15.37.0` and limited to the `core`, `remoteconfig`, `apphosting` and `developerknowledge` tool groups.
- `.env.example` now lists the variables the code reads (`MISTRAL_API_KEY`, `LLAMACLOUD_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_ENABLE_EVALUATION_DASHBOARD`) and drops the unused `ELEVENLABS_API_KEY`. All values are empty.
- `mistral-openapi.yaml` (a 1.5 MB third-party API specification the app does not use) is no longer tracked and is now in `.gitignore`.
- `STATUS.md` is rewritten in English with the current baseline, recent PRs and the performance plan.

### Changed — Gemini 4 Hydrogen replaces Gemini 3.6 Flash in the fallback chain

- The cloud fallback chain is now `gemini-3.8-flash` → `gemini-4-hydrogen` → `gemini-3.5-flash-lite`. The Firebase AI Logic model catalog lists `gemini-3.8-flash` as the replacement for `gemini-3.6-flash` (shut down on the Agent Platform API on 2026-11-19), and production hybrid runs saw `gemini-3.6-flash` return HTTP 500 in every section. `gemini-4-hydrogen` is stable (released 2026-11-12) and does not require billing.
- Monitor and retry messages now show "Gemini 4 Hydrogen". Chain order, timeouts and budgets are unchanged.

### Changed — compliance matrix usability

- The matrix now has four columns: Requirement · Category (with a Mandatory/Optional marker) · Evidence (verification plus source location) · Assessment · Review. The table no longer forces a 940 px minimum width, so both review selects are visible without horizontal scrolling at 1280 px and 1440 px, and rows are about 86 px tall instead of 110–165 px.
- The source location reads as a link ("Page 2" / "Pág. 2", or the sheet/section label) that selects the requirement and shows its evidence; rows without a location say "No source" instead of "—".
- Category chips, the category filter and the app-level sample banner text are translated (en/pt/es). Filters, CSV export, requirement text and evidence excerpts keep their original values.
- A demo document shows one sample notice (the app banner) instead of two stacked notices.
- The guided "Click here next" hint sits to the left of a target near the top edge instead of under it, so it no longer covers "Add document" or the banner below.
- The topbar workspace label stays on one line and truncates, with the full name in its tooltip.
- Below 1180 px the evidence panel moves under the table.

### Fixed — compliance matrix

- The requirement count in the sub-header and summary read "11 11 requirements"; it now reads "11 requirements".
- On phones the compliance screen set `.pm-app` to `inert` on load while the evidence dialog it was meant for was never rendered, so nothing on the screen responded to taps. The evidence dialog now opens when a requirement or source link is tapped, closes with Escape or the close button, and returns focus to the row.
- Tests: `src/test/compliance-screen.test.tsx`, `src/test/upload-modal.test.tsx` (GuidePointer hint placement).

### Changed — remember the cloud model that answered (G2 in `docs/PERFORMANCE_DIAGNOSIS.md`)

- In a multi-section analysis, later sections now start the Gemini fallback chain at the model that last answered, instead of retrying a model that already failed. In production a hybrid run spent about 60–70 s per section on Gemini 3.8 Flash (timeout) and 3.6 Flash (HTTP 500) before 3.5 Flash-Lite answered.
- `generateWithModelFallback` accepts `firstModel`. Earlier models move to the end of the chain as a last resort, so a remembered model that starts failing can still fall back. Per-attempt timeouts, the 180 s section budget and the daily-quota circuit breaker are unchanged.
- Tests: `src/test/sticky-fallback-model.test.ts`.

### Added — pipeline timing instrumentation (G5 in `docs/PERFORMANCE_DIAGNOSIS.md`, `947f22e`)

- `generateWithModelFallback` accepts `onAttempt` and reports each request as `{ model, outcome, status?, durationMs }` (outcomes: `success`, `timeout`, `http-error`, `quota-exhausted`, `quota-skipped`, `error`; on-device attempts use model `on-device`).
- `SectionTrace` gains `attemptLog`, `promptChars` and `responseChars` (character counts only); `ExecutionReport` gains `stages` with `extractMs`, `ocrMs`, `deviceInitMs` and `evidenceMs`. All fields are optional, so stored analyses stay valid.
- No prompt, response, error or document text is recorded — only models, outcomes, HTTP statuses, durations and counts.
- Tests: `src/test/pipeline-timing.test.ts`.

### Fixed

- Processing navigation now resets scroll after the new screen has completed layout and disables native history scroll restoration, preventing old `/processing?doc=…` positions from returning on revisit.
- Guided tour no longer steals focus on mount: the focus-restore effect fired on every route change (each route mounts a fresh app instance), focusing the sidebar "Take the tour" button at the bottom of the page and scrolling the window down after the route's scroll-to-top reset.

### Fixed — frozen Bun CI install (`09bfffb`)

- Regenerated `bun.lock` to include the declared `dotenv` dependency and the `vitest` range from `package.json`; pinned GitHub Actions to Bun 1.4.5.

The application identifies itself as `v0.4.0`. Current `main` HEAD is `a7d27bb`; last verified-stable commit is `1d99a29` (tag `hackathon-stable`). Commits `8d56b4f`, `b500ae3`, `21f4e6c`, and `a7d27bb` fix document-identity, OCR-decision routing, and workspace hydration after that tag.

### Fixed — workspace hydration race (`a7d27bb`)

- `selectedDocument` fell back to `documents[0]` (Riverside demo) before IndexedDB finished loading, so `/processing?doc=<upload-id>` silently showed the demo instead of the real upload. Fixed by deferring the `?? documents[0]` fallback until `workspaceReady` is `true`; before that point `selectedDocument` is `undefined`, which is already handled by all downstream consumers.

### Fixed — document identity and OCR routing (`8d56b4f`, `b500ae3`, `21f4e6c`)

- `8d56b4f` — sync `selectedDocumentIdRef` before `setScreen` in `addDocument` and `addDocumentFromUrl`; prevents the Riverside demo from being silently substituted when a real document is added.
- `b500ae3` — pass `?doc=<id>` search param to `/processing` and sync the ref in all document-select handlers (`OverviewScreen`, `LocalWorkspaceLibrary`, `ProjectsScreen`, `RiskScreen`); fixes document identity when navigating to Processing from any screen.
- `21f4e6c` — stay on `/processing` when a scanned PDF is detected; navigate to `/monitor` only after the OCR decision is made, so the user can consent or decline before analysis starts.

The upload and OCR flow has not been re-verified in production after these fixes.

— Company Profile data model: `CompanyIdentity` (name, primaryCountry), `CompanyRegistration` (country), `BusinessActivities` (activityCodes with kind `registered | capability | interest` and label). `loadCompanyProfile()` / `saveCompanyProfile()` backed by `localStorage`.

- `src/components/pocketmind/SmartDiscoveryPanel.tsx` — Smart Document Discovery panel: Firecrawl-powered tender search with country and jurisdiction filters. On mount, pre-fills country and jurisdiction from Company Profile and derives up to 10 activity codes (kind `registered` or `capability`) to enrich the search query. Shows a profile-missing notice when no profile is saved.
- `src/lib/services/discoverDocuments.functions.ts` — server function for Firecrawl document discovery. Accepts optional `activityCodes` (system / code / description, max 10) and appends their descriptions to the search query. SSRF protection, PDF validation, and Firecrawl pipeline preserved. Only `{ system, code, description }` sent — no registration numbers, addresses, or partner data.
- `discovery_profile_missing` i18n key added in EN, PT, and ES.
- `.pm-discovery-profile-notice` CSS rule in `src/styles.css` (amber-toned notice).

### Changed

- `src/components/pocketmind/PocketMindApp.tsx` — `onLoadDiscoveredDocument` added to `OverviewScreen` destructuring (was declared in the interface but missing from destructuring, causing a `ReferenceError` in production at `1d99a29`).
- `.github/workflows/ci.yml` — `bunx tsc --noEmit` added as mandatory gate before tests; `discoverDocuments.functions.ts` and `SmartDiscoveryPanel.tsx` added to ESLint scope (`9d2910c`).

### Verification — 2026-11-21 (post-hackathon-stable)

- Production build `1d99a29` verified: zero runtime errors, Overview renders, Smart Discovery panel present, build label `v0.4.0 · 1d99a29` confirmed. Tag `hackathon-stable` created at this commit.
- `9d2910c` pushed to `main`; CI pipeline updated with TypeScript gate.

### Verification — 2026-11-21

- A local desktop Chrome hybrid run on a real 17-page PDF produced a `hybrid` JSON analysis with 45 requirements, 17 deadlines, 18 specifications and 13 risks. Of 93 evidence references, 84 were marked verified and 9 unverified.
- The monitor reported locally validated sections 1 and 4 and Cloud fallback for sections 2, 3 and 5. The raw SDK source values, complete section history, durations, attempt counts and consent state were not independently captured. This run preceded the execution-report instrumentation and does not prove a complete on-device-only run or production deployment.

### Verification — 2026-11-20

- Production build `ed19ed4` completed a fictional-sample Cloud AI analysis: reCAPTCHA Enterprise token exchange HTTP 200, primary `gemini-3.8-flash` HTTP 500, fallback `gemini-3.5-flash` HTTP 200, UI source `Cloud (IN_CLOUD)`. The raw SDK value was not captured.
- An on-device-only attempt initialized the model but failed with “The input is too large”; no Firebase AI generation request was observed. At that date, successful complete on-device-only and hybrid analyses were unverified. LlamaParse OCR with a real scanned PDF remains unverified.

## [0.4.0] — 2026-11-19 · commit `ed19ed4`

### Fixed

- Firebase runtime indicators now distinguish a cloud response received in the session from configuration and on-device inference. Analysis, Q&A and evidence comparisons show the source reported by the SDK; legacy analyses without a recorded source remain unknown.
- `f715a2a` — repaired corrupted UTF-8 literals in the interface and English translations.
- `c65bee6` — separated uploaded and demonstration document metrics and activity; risk filters, counts and CSV identify each origin. The local library continues to show uploaded documents only.

### Changed

- Compliance now separates source verification, human compliance assessment and review state in the matrix and CSV. Existing reviews and notes remain available; old “unclear” statuses are identified explicitly.
- The sidebar build label, `vite.config.ts`, and this changelog use the same version: 0.4.0, commit `ed19ed4`.

### Limitations

- A production Cloud AI analysis of the fictional sample completed on 2026-11-19 (`processingSource: cloud-fallback`, model `gemini-3.5-flash-lite`). A later attempt returned HTTP 401; see the dated 2026-11-20 verification above for the more recent result. Selecting a processing mode does not guarantee cloud availability.
- On-device-only inference still needs a successful live test on supported desktop Chrome. An earlier sample timed out; the 2026-11-20 attempt failed because the input was too large. Neither attempt demonstrated cloud fallback.
- LlamaParse OCR with a real scanned PDF has not been tested end to end.
- This is a local browser workspace, not a multiuser service; AI output requires human review.

### Earlier changes in this release — i18n EN / PT / ES

### Added

- `src/lib/i18n/` — translation system with `en.ts` (200+ keys, source of truth), `pt.ts`, `es.ts`, and `index.tsx` (`LocaleProvider`, `useLocale()`, `useT()`, `interpolate()`).
- `src/components/pocketmind/LanguageSelector.tsx` — flag + `<select>` dropdown in the topbar; locale persisted to `localStorage` under key `pocketmind.locale`.
- `.pm-lang-selector` CSS appended to `src/styles.css`.

- **Changelog page** — `src/routes/changelog.tsx` + `src/components/pocketmind/ChangelogPage.tsx`. Full timeline at `/changelog` with kind pills (Added/Changed/Fixed/Note), status badges (Unreleased/Latest/Stable), commit links, and responsive layout. `routeTree.gen.ts` updated to register the route. Accessible via a **What's new** link in the sidebar of the main app.

### Changed

- `src/routes/__root.tsx` — `<Outlet />` wrapped with `<LocaleProvider>`.
- `src/components/pocketmind/PocketMindApp.tsx` — all ~180 hardcoded strings replaced with `t()` calls across `PocketMindApp`, `OverviewScreen`, `AnalysisScreen`, `EmptyAnalysis`, `ComplianceScreen`, `ProcessingScreen`, and `EvidenceStatus`.
- `src/components/pocketmind/DocumentQaPanel.tsx` — all UI strings localised; browser API error messages kept in English.
- `src/components/pocketmind/GuidedTour.tsx` — tour steps refactored to `titleKey`/`bodyKey` string keys; all badge and button labels localised.
- `src/lib/services/csv.ts` — accepts `t: TFn` third argument; column headers and cell values (`Mandatory`/`Optional`, `Yes`/`No`, `Evidence not available`) now localised.
- `.amazonq/rules/memory-bank/localization.md` — confirmed policy (EN default, AI response follows question language, v1 = EN + PT + ES), full text audit, implementation rules.
- `README.md` — updated for hackathon submission.

### Not changed by design

- AI prompts in `tenderAnalysis.ts` and `documentQa.ts` remain in English (technical model instructions, not UI copy).
- `documentQa.ts` already instructs the model to reply in the question's language — Layer 3 handled automatically.
- `src/data/sampleTender.ts` fictional content stays in English for v1.

---

## [0.3.0] — 2026-11-16 · commit `7657c0a`

### Added

- `src/components/pocketmind/GuidedTour.tsx` — 9-step interactive onboarding tour (344 lines) covering Dashboard, Document analysis, Compliance matrix, and Processing & privacy screens.
- Tour CSS styles added to `src/styles.css` (236 lines).

---

## [0.2.0] — 2026-11-16 · commit `0b6945d`

### Added

- `src/components/pocketmind/DocumentQaPanel.tsx` — document Q&A panel (588 lines): follow-up questions over extracted PDF text using Firebase AI Logic hybrid inference; answers structured into document facts, working hypotheses, and unresolved questions; citations verified against extracted page text; browser speech input (Web Speech API) and optional text-to-speech.
- `src/lib/services/documentQa.ts` — `buildQuestionPrompt` (compact + full variants); instructs model to reply in the question's language; page-citation verification against extracted text.
- `src/lib/services/legalResearch.ts` + `legalResearch.functions.ts` — optional Firecrawl external legal research path (server-side only); sends only question + jurisdiction, never the PDF; requires separate per-session consent.
- `src/test/document-qa.test.ts` — 94-line test suite for Q&A service.
- `src/test/tender-analysis.test.ts` — additional tender analysis tests.
- `docs/POCKETMIND_POWERPOINT.md`, `docs/POCKETMIND_USER_GUIDE.md`, `docs/POCKETMIND_VIDEO_STORYBOARD.md` — submission documentation.
- `.amazonq/rules/memory-bank/localization.md` — initial localization memory bank.

### Changed

- `src/components/pocketmind/PocketMindApp.tsx` — integrated Q&A panel; UI updates (+227 lines).
- `src/lib/services/firebaseAi.ts` — minor adjustments for Q&A inference path.
- `src/lib/services/tenderAnalysis.ts` — minor updates.
- `src/styles.css` — Q&A panel styles (+371 lines).
- `.env.example` — added `FIRECRAWL_API_KEY` server-side variable.

---

## [0.1.1] — 2026-11-16 · commit `dbfeaa5`

### Added

- `src/lib/services/ocrEvidence.ts` — evidence normalization for LlamaParse OCR output; marks citations as unverified when page mapping is absent.
- `src/test/ocr-review.test.ts` — 80-line OCR review test suite.

### Changed

- `src/components/pocketmind/PocketMindApp.tsx` — LlamaParse OCR consent flow, scanned-PDF detection, per-document OCR consent gate, fallback to browser-extracted text (+403 lines net).
- `src/lib/services/externalOcr.ts` + `ocr.functions.ts` + `ocrNormalize.ts` — OCR pipeline refinements.
- `src/styles.css` — OCR panel styles (+46 lines).

---

## [0.1.0] — 2026-11-15 · commits `ab25e1a` + `1d460c7` + `cef81c9`

Core product — all four screens, Firebase AI Logic hybrid inference, compliance matrix, CSV export.

### Added

- `src/components/pocketmind/PocketMindApp.tsx` — full four-screen application (1 674 lines): Dashboard (OverviewScreen), Document analysis (AnalysisScreen), Compliance matrix (ComplianceScreen), Processing & privacy (ProcessingScreen).
- `src/lib/services/firebaseAi.ts` — Firebase AI Logic integration (112 lines):
  - `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE` (hybrid on-device-first).
  - `InferenceMode.ONLY_ON_DEVICE` and `InferenceMode.ONLY_IN_CLOUD` for explicit mode selection.
  - App Check integration for calls; debug provider for development. Enforcement depends on Firebase configuration.
  - Actual inference source (`on-device`, `cloud`, `cloud-fallback`) surfaced to the user after every analysis.
- `src/lib/services/tenderAnalysis.ts` — `buildPrompt` and analysis pipeline (297 lines): chunked text processing, evidence verification against extracted page text, progress reporting.
- `src/lib/services/csv.ts` — compliance matrix CSV export.
- `src/lib/types.ts` — full domain type system: `Analysis`, `Requirement`, `Evidence`, `ProcessingMode`, `InferenceSource`, `ReviewStatus`, etc.
- `src/routes/index.tsx` — `/` route renders `PocketMindApp`.
- `src/styles.css` — complete design system (2 137 lines): Tailwind CSS v4 variables, all screen layouts, finding cards, compliance table, processing mode cards.
- `src/test/csv.test.ts` + `src/test/tender-analysis.test.ts` — initial test suites.
- `src/data/sampleTender.ts` — fictional Northbridge tender with pre-written illustrative analysis (explicitly labeled `DEMO_LABEL`; not generated from a real document).
- `src/lib/services/evidence.ts` — evidence extraction helpers.
- `.env.example` — Firebase web configuration and App Check site key template.
- `PRODUCT.md` — product brief.

### Changed

- `README.md` — full Firebase setup guide, App Check instructions, development commands.

---

## [0.0.1] — 2026-11-15 · commit `2842fbf`

### Added

- TanStack Start + TanStack Router scaffold (`tanstack_start_ts_current-4293eb87cdb8`).
- Vite 8 + Nitro + Tailwind CSS v4 + shadcn/ui baseline.
- `src/test/setup.ts` — Vitest + `@testing-library/jest-dom` setup.
- `src/routes/__root.tsx`, `src/router.tsx`, `src/server.ts`, `src/start.ts` — framework entry points.

---

[Unreleased]: https://github.com/maurolima-sys/ai-mind-law/compare/a7d27bb...HEAD
[0.4.0]: https://github.com/maurolima-sys/ai-mind-law/commit/ed19ed4b694d3efeb7934ded026ad3b37540e882
[0.3.0]: https://github.com/maurofranklima/ai-mind-law/commit/7657c0a
[0.2.0]: https://github.com/maurofranklima/ai-mind-law/commit/0b6945d
[0.1.1]: https://github.com/maurofranklima/ai-mind-law/commit/dbfeaa5
[0.1.0]: https://github.com/maurofranklima/ai-mind-law/commit/ab25e1a
[0.0.1]: https://github.com/maurofranklima/ai-mind-law/commit/2842fbf
