# Evaluator Walkthrough — PocketMind AI

### #BuildHybridAI 2026 · Web (Chrome) · Firebase AI Logic

> This guide is written for hackathon judges. It covers what to look at, in what order, and what to expect at each step. The hosted demo opens without an account or installation; live inference depends on Firebase, App Check, and browser/model availability.

---

## 1. What the judges are scoring

| Criterion                    | Weight | What to look for in PocketMind AI                                                                                                    |
| ---------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Technological Implementation | 25 %   | Firebase AI Logic hybrid inference called at runtime; App Check configured; model fallback chain; on-device vs cloud source reported |
| Design                       | 25 %   | Complete document-review workflow, not a demo prompt box; consent-gated cloud; source-linked findings                                |
| Potential Impact             | 25 %   | Concrete professional problem (tender review); compliance matrix; CSV/JSON export                                                    |
| Quality of the Idea          | 25 %   | Processing mode as a product feature; inference source surfaced to the user; privacy-by-choice architecture                          |

---

## 2. Quick-start

> **Time to expect.** The fastest way to see a full analysis is **Cloud AI on the built-in fictional sample**: usually 1–3 minutes (1 min 31 s in production on 2026-11-28; 2 min 14 s on 2026-11-30, when only the third fallback model answered). **On-device** analysis with Chrome's Gemini Nano keeps the text on your machine but can take several minutes per section, depending on the hardware; it is best judged by starting a run and watching the monitor report `On-device`, rather than waiting for it to finish.

1. Open **https://ai-mind-law.vercel.app/** in **desktop Chrome** (required for on-device inference).
2. The dashboard loads with a fictional sample tender already selected — no upload needed.
3. New visitors start in **Hybrid** mode. Open **Settings**, select **Cloud AI**, and click **Save changes**. Then open **Processing**: the middle card is now **Cloud AI processing**. Read and turn on its consent switch. If you click **Confirm and continue →** without consenting, a warning appears and the page scrolls to the switch. (Hybrid also works: it tries on-device first and falls back to the cloud with the same consent.)
4. If a cloud run reports that **Firebase App Check is blocking cloud requests in this browser**, open a new private (incognito) window and try again, or choose **Local processing** (on-device), which does not use App Check. After one failed security check, the Firebase SDK blocks further cloud attempts in that browser for up to 24 hours.
5. Click **Confirm and continue →** to analyze the selected fictional sample. A full-screen modal overlay opens showing live progress. You can minimise it with the − button; a pill in the bottom-right corner confirms the analysis is still running. Esc is ignored while the analysis runs.
6. When the analysis completes, a short chime plays once (it can be turned off in **Settings → Completion sound**) and a blue **View analysis results** button appears beside the status at the top of the monitor; click it to open the Analysis screen. The modal reports the inference source; the status bar shows **Cloud response received this session · connection not guaranteed**. A configured badge alone does not prove a successful live analysis.
7. Inspect the findings in **Analysis**, then open **Compliance matrix** to see the review workflow.

> **Production test, 2026-11-28 (build `721089d`):** in a fresh private Chrome window, Cloud AI analysis of the fictional sample completed in 1 min 31 s with 54 findings. `gemini-3.8-flash` failed and the fallback `gemini-4-hydrogen` answered; the monitor reported a cloud inference response and validated the section. Earlier the same day, a browser that had already failed an App Check exchange kept failing (the SDK's 24-hour lockout), while the new window worked.

> **Production test, 2026-11-29 (build `1d10474`):** Hybrid mode on the fictional sample, in a browser without Gemini Nano, so the analysis went straight to the cloud. It completed in 1 min 37 s with 57 findings: `gemini-3.8-flash` timed out at 56 s and `gemini-4-hydrogen` answered in 37.6 s. **View analysis results** opened the live result ("Cloud AI (hybrid fallback)", no demo notice), and **Export JSON** included that run's execution report. Before PR #28, this screen showed the prepared demo analysis after a live run of the sample.

> **Production test, 2026-11-30 (build `1c4599a`):** the same Hybrid run in a browser without Gemini Nano. **Confirm and continue →** without consent moved the page to the consent switch and focused it. With consent, the analysis completed in 2 min 14 s with 19 findings: `gemini-3.8-flash` and `gemini-4-hydrogen` did not answer, `gemini-3.5-flash-lite` did. The results screen showed "Cloud AI (hybrid fallback)" with no demo notice and 17 source-verified findings; the Compliance matrix listed 8 requirements, each with verified evidence and a page link.

> **Production hybrid tests, 2026-11-28 (uploaded 3-page `request_for_proposal.pdf`):** both runs completed, with every section answered by the cloud fallback.
>
> - **15:17 UTC:** 3 sections in 6 min 12 s, 31 findings; the last model to answer was `gemini-3.5-flash-lite`. This export has no per-request attempt log.
> - **23:55 UTC:** 2 sections in 3 min 2 s, 26 findings. In section 1 the on-device pass timed out at 45.7 s, `gemini-3.8-flash` and `gemini-4-hydrogen` each timed out at about 56 s, and `gemini-3.5-flash-lite` answered in 6 s. Section 2 started at `gemini-3.5-flash-lite` and answered in 7 s.
>
> The same day, a production on-device-only run of a 4-section document stopped at section 2 after 5 min 32 s, when one section passed the 180 s on-device limit. PR #20 now retries such a section on the device as two halves; that fix has not been re-run in production.

> **Production test, 2026-11-20:** the hosted page identified build `v0.4.0 · ed19ed4` (2026-11-19 23:54 UTC), matching remote `main` at the time. For the fictional sample in Cloud AI mode, `exchangeRecaptchaEnterpriseToken` returned HTTP 200; `gemini-3.8-flash` returned HTTP 500 and the `gemini-3.5-flash` fallback returned HTTP 200. The analysis completed and the UI reported `Cloud (IN_CLOUD)`, its normalized SDK source; the raw SDK value was not captured. This single run does not guarantee future availability.

> **Historical report (2026-11-19).** A prior run reported `processingSource: cloud-fallback` and `gemini-3.5-flash-lite` for fictional sample text; a later attempt returned HTTP 401. The 2026-11-20 test above is a separate, more recent observation, not a guarantee of continued availability.

---

## 3. Verifying Firebase AI Logic is called at runtime

The requirement is that Firebase AI Logic is **imported and actually called**, not just named in the README.

| Where to look                        | What you will find                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `src/lib/services/firebaseAi.ts`     | `getGenerativeModel` called with `InferenceMode.PREFER_ON_DEVICE` / `ONLY_IN_CLOUD` / `ONLY_ON_DEVICE` |
| `src/lib/services/tenderAnalysis.ts` | `generateWithModelFallback` orchestrates chunked analysis; calls `model.generateContent`               |
| `src/lib/services/documentQa.ts`     | Same hybrid path for follow-up questions                                                               |
| Browser DevTools → Network           | App Check token exchange and requests to `firebasevertexai.googleapis.com` during cloud analysis       |
| UI after analysis                    | Inference source badge: **on-device**, **cloud**, or **cloud-fallback**                                |

`initializeAppCheck` runs before model calls, using the debug provider only in local development and `ReCaptchaEnterpriseProvider` in production. The 2026-11-20 production test observed a successful reCAPTCHA Enterprise exchange and completed cloud analysis; Firebase Console settings were not independently inspected.

---

## 4. Exploring hybrid inference modes

Select the default mode in **Settings**, then navigate to **Processing**:

### Cloud AI

- Sends extracted text to Gemini via Firebase AI Logic.
- Requires explicit consent checkbox — cloud processing is never silent.
- Badge after analysis: **cloud** or **cloud-fallback**.
- Model fallback chain: `gemini-3.8-flash` → `gemini-4-hydrogen` → `gemini-3.5-flash-lite`, after retryable errors or timeouts, with one bounded attempt per model. Cloud attempts are limited to 60 seconds each and a 180-second total budget per section, and later sections start at the model that last answered. On-device-only generation has a 180-second per-section timeout; in hybrid mode the on-device first pass has 45 seconds before cloud fallback. The first hybrid Cloud retry has 90 seconds across the three models; if it fails, each on-device recovery part gets one 90-second attempt with no smaller retries after a timeout. A hybrid section can therefore take longer than 90 seconds in total. Oversized local inputs are split and retried before cloud fallback. The 2026-11-20 production test observed `gemini-3.8-flash` HTTP 500 followed by `gemini-3.5-flash` HTTP 200 (current primary remains `gemini-3.8-flash`). When a model returns a daily-quota 429, the app marks it exhausted for the session and skips it on subsequent sections without delay.

### On-device only

- Uses Chrome's Prompt API; the exact on-device model depends on Chrome and the device.
- Requires a supported desktop Chrome version and an available on-device model. First-time setup reports model-download progress when Firebase provides it.
- The app analyzes shorter text sections locally. If a section times out, it explains that no text was sent to the cloud and offers a separate Cloud AI choice; cloud processing still requires explicit consent.
- Badge: **on-device**.
- **Verified 2026-11-23, build `eeb6c9c`:** `SEDA-Vinyl-Siding-Facia-RFP.pdf` (4 pages, 3 sections) completed with all 3 sections reporting `ON_DEVICE` — zero cloud fallback. 18 findings returned. The full pipeline (chunking → on-device generation → Zod validation → evidence verification) completed end-to-end on a real uploaded PDF.

### Hybrid (on-device first)

- Tries on-device first; falls back to cloud if the model is unavailable or times out.
- The application derives **on-device**, **cloud-fallback**, or **hybrid** from the sources reported for its sections; the label does not capture every attempted or failed request.
- This is the non-obvious product feature: the inference source is surfaced to the user because it matters for document privacy.

### Sample data (Demo)

- The **Sample data** card does not call Firebase. It loads the pre-written fictional Northbridge analysis.
- The badge in the interface is **Demo data** (`inference_demo_label`). The sample record itself carries `DEMO_LABEL`: “DEMO DATA — Illustrative analysis, not extracted from a real procurement document.”
- **Confirm and continue →** on the Processing screen runs a live analysis of the selected fictional sample in the chosen mode. A live result can still be fictional sample content; the displayed file name is not proof that a real procurement PDF was analysed.
- Dashboard metrics keep uploaded documents and the demonstration sample apart. The library lists uploaded documents only.

### Scanned PDFs (optional OCR)

- Upload any image-only PDF (the scanned test file is not in the repository). After **Confirm and continue →**, the app detects pages without selectable text and opens the OCR panel, scrolled into view.
- While OCR is needed, the main button becomes **Extract the text first ↓**. The panel lists the two steps: tick the LlamaParse consent and click **Extract text with LlamaParse**; the analysis then starts automatically in the chosen mode. In Hybrid or Cloud mode the Firebase cloud consent is also required, and the panel says so when it is missing.
- Findings from OCR pages cite their page like any other finding.

---

## 5. Document analysis screen

After running analysis, open **Analysis**:

- **Source panel** (left): the original PDF for an uploaded PDF, or the extracted text for the fictional sample, which has no original file attached (the viewer says so).
- **Analysis panel** (right), with five tabs: **Analysis**, **Summary**, **Q&A**, **Compare** and **Checks & decision**.
  - **Analysis:** findings filtered by Requirements, Deadlines, Specifications, Risks, Missing & inconsistencies. Every finding card shows a **Source verified** or **Verify source** badge (the app checks each AI-cited excerpt against the extracted text) and a link that opens its page in the source panel.
  - **Checks & decision:** **Deterministic term checks** lists literal obligation, threshold and risk wording (for example _must_, _shall_, _no later than_, _liquidated damages_) found in the extracted text, without AI; each match links to its page. **Human bid decision** records **Go**, **Go with conditions** or **No-go**; a rationale is required for the last two. AI does not make this decision, and it is stored only in this browser.
- **Reading + Analysis:** switches to a split workspace (the source on one side, the analysis on the other, scrolling independently) without the page heading above it. **Standard analysis** switches back; **Fullscreen PDF** opens the original file of an uploaded PDF.
- **Confidence score**: shown per requirement (0–100 %).
- **Export JSON**: in the document header — downloads the full analysis object.

> **Where this was checked (2026-11-30).** Production build `v0.6.2 · 43a87fb`: the five tabs, with **Checks & decision** whole on one row at 1440 px. The term checks, the bid decision form and Reading + Analysis were exercised in the local development server and in a Vercel Preview, not in production. A labelled **Reading + Analysis** button beside **Export JSON**, with the decision placed above the term list, is in [PR #49](https://github.com/maurolima-sys/ai-mind-law/pull/49), not yet merged at the time of writing.

---

## 6. Compliance matrix screen

Open **Compliance matrix**:

- Lists every extracted requirement in four columns: requirement, category (with an _Optional_ marker when not mandatory), evidence with its source location as a link (_Page 2_, or the sheet or section label), and the assessment and review selectors, which stay visible without horizontal scrolling.
- Three states are independent. A verified quotation does not mean the requirement is met or approved.
  - **Evidence verification:** Verified, Unverified, or Not found.
  - **Compliance assessment:** Not assessed, Compliant, Partially compliant, or Non-compliant.
  - **Review status:** Pending, Reviewed, or Approved.
- Older rows saved as “unclear” stay visible as **Previous status: unclear**. They are not a current review-status option.
- Add review notes per requirement.
- **Export CSV**: downloads evidence verification, assessment, review status, and notes.
- Those fields are stored locally in this browser (IndexedDB), not in a cloud document store.

---

## 7. Document Q&A

In **Analysis**, the Q&A panel is available after text extraction:

- Ask a follow-up question about the document in any language (EN, PT, ES).
- The answer separates **stated facts**, **working hypotheses**, and **unresolved questions**.
- Each citation is checked against extracted page text and labelled **Verified** or **Verify against the PDF**.
- Uses the same hybrid inference path as the main analysis.
- Optional: enable **Include external research (Firecrawl)** for legal source search (requires server-side `FIRECRAWL_API_KEY` — not configured in the public demo).

---

## 8. Privacy and consent model

See [Security and privacy: current deployment](../SECURITY_AND_PRIVACY.md) for the current data-flow and shared-responsibility summary. PocketMind does not claim an independent security certification, encrypted IndexedDB storage, or an air-gapped deployment.

This is the core product differentiator:

- PDF text is extracted **locally in the browser** with PDF.js — the file never leaves the device unless the user explicitly consents.
- Cloud inference requires a **visible consent checkbox** on the Processing screen. The checkbox cannot be bypassed.
- Scanned PDFs are the one exception to local extraction: the app can send the whole PDF to LlamaParse for OCR, only after a **separate per-document consent**. That consent does not authorise cloud inference, and the Firebase cloud consent does not authorise OCR.
- The inference source reported by Firebase AI Logic (`on-device`, `cloud`, `cloud-fallback`) is shown in the UI after every analysis — users know where their document was processed.
- `FIRECRAWL_API_KEY` is server-side only — never in a `VITE_*` variable.

---

## 9. Repository structure (for code review)

```
src/lib/services/
  firebaseAi.ts          ← Firebase init, App Check, model creation, retry/fallback
  tenderAnalysis.ts      ← chunking, prompts, analysis orchestration
  tenderAnalysisSchema.ts ← Zod schemas + Firebase responseSchema for cloud
  documentQa.ts          ← Q&A prompt building and response parsing
  evidence.ts            ← excerpt verification against extracted pages
```

Key implementation details:

- `generateWithModelFallback()` — one bounded attempt per model, with a fixed wait before each fallback model (3 s, then 6 s, plus random jitter); timeouts and retryable HTTP errors advance the chain, and an optional `firstModel` lets later sections start at the model that last answered.
- `TENDER_ANALYSIS_RESPONSE_SCHEMA` — Firebase `Schema` object passed as `responseSchema` for cloud calls, constraining the model output before it reaches Zod validation.
- `parseTenderResponse()` — Zod `.safeParse()` with field-path error reporting (e.g. `requirements[0].excerpt`).
- On-device path: no `responseConstraint` (Chrome Prompt API does not support it); Zod coerces numeric `quantity`/`unit` fields to string.

---

## 10. What is not yet verified

The submission is honest about its current state. Each row says where its evidence comes from: the **local development server**, a **Vercel Preview** of a pull request, or the **production deployment** at ai-mind-law.vercel.app. Only the last is what a judge opens.

| Item                                                                   | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloud AI analysis with structured-output validation passing end-to-end | Successful fictional-sample analyses on 2026-11-20 (build `ed19ed4`, `gemini-3.5-flash`, UI source `Cloud (IN_CLOUD)`) and 2026-11-28 (build `721089d`, fresh private window: 54 findings in 1 min 31 s, answered by `gemini-4-hydrogen` after `gemini-3.8-flash` failed), and 2026-11-29 in Hybrid mode without Gemini Nano (build `1d10474`: 57 findings in 1 min 37 s, `gemini-3.8-flash` timeout at 56 s, `gemini-4-hydrogen` answered in 37.6 s; the results screen and the JSON export showed the live run). Individual citations were not independently reviewed; availability can change.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Hybrid analysis                                                        | On 2026-11-21, a local desktop Chrome run on a real 17-page PDF completed and exported `hybrid`: 45 requirements, 17 deadlines, 18 specifications and 13 risks. Of 93 evidence references, 84 were marked verified and 9 unverified. The monitor reported locally validated sections 1 and 4 and Cloud fallback for sections 2, 3 and 5. Raw SDK source values, complete section history, timings and consent state were not captured. This was not an on-device-only run or a production deployment test. On 2026-11-28, two production hybrid runs of an uploaded 3-page PDF completed, with every section answered by the cloud fallback (6 min 12 s and 3 min 2 s; see the Quick-start notes). In the recorded production hybrid runs, no section was answered on the device.                                                                                                                                                                                                                                                                     |
| On-device inference (Chrome Prompt API)                                | **Verified 2026-11-23, build `eeb6c9c`.** `SEDA-Vinyl-Siding-Facia-RFP.pdf` (4 pages, 851 KB, 3 analysis sections) completed with all 3 sections reporting `ON_DEVICE` — zero cloud fallback. 18 findings returned (12 requirements, 3 deadlines, 1 specification, 2 inconsistencies). The monitor showed `Structured response validated` for each section; the Analysis screen reported `Firebase AI Logic · on-device`. The exported JSON is preserved as `SEDA-Vinyl-Siding-Facia-RFP-analysis.json`. This confirms the Chrome Prompt API is operational and the full pipeline (chunking → on-device generation → Zod validation → evidence verification) completes end-to-end on a real uploaded PDF. A complete on-device analysis of a larger document (10+ pages) remains unverified. A production on-device-only run on 2026-11-28 stopped at section 2 of 4 after one section passed the 180 s limit; the split-and-retry fix (PR #20) has not been re-run in production, so a complete on-device run in production also remains unverified. |
| LlamaParse OCR with a real scanned PDF                                 | **Verified end-to-end on 2026-11-30, local development server, not the production deployment.** A 3-page image-only PDF (0 selectable characters) was flagged for OCR on all 3 pages. **Extract with LlamaParse** stayed disabled until the per-document consent was ticked; the server function then returned paginated text in about 5 s and all 3 pages were stored as OCR text. In Hybrid mode without Gemini Nano, the cloud fallback analysed the OCR text: 66 findings, 57 of them source-verified with a page citation (build `2cb0c38`); a second OCR and Hybrid run with the code of PR #38 returned 79 findings. An on-device-only run completed the OCR but its analysis failed because Gemini Nano was unavailable in that browser. Two interface problems found in these tests were fixed the same day: the OCR panel opened below the fold, so **Confirm and continue** looked stuck (PR #37), and the screen showed two competing primary actions (PR #38). An OCR failure returned by LlamaParse has not been tested.                |
| App Check in production                                                | On 2026-11-20, `exchangeRecaptchaEnterpriseToken` and the successful fallback `generateContent` both returned HTTP 200. Console enforcement and configuration were not independently inspected.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Responsive layout with PT/ES longer strings on small screens           | Partly validated. On 2026-11-30, a 755 px window scrolled sideways because the top bar and the Processing and Compliance layouts did not wrap; that is fixed and covered by `e2e/narrow-layout.spec.ts` at 760, 900 and 1000 px (English text). Phone widths were not checked; Portuguese text was viewed only on Processing at 1000 px, and Spanish not at all.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

The **Cloud response received this session · connection not guaranteed** status confirms that a cloud response arrived in that session. A successful structured-output analysis (findings displayed) confirms validation passed. Successful exports created after commit `5cac563` may include an `executionReport`. Since PR #10, each section's `attemptLog` lists every model request (model, outcome, HTTP status, duration), and `stages` records extraction, OCR, model-initialization and evidence-verification timings. It is still not a complete audit trail: attempts made before an oversized on-device input is split are dropped, the report is not returned when analysis fails, and consent is not recorded. The 2026-11-21 hybrid JSON predates that instrumentation.

---

## 11. Running locally (optional)

```sh
git clone https://github.com/maurolima-sys/ai-mind-law
cd ai-mind-law
cp .env.example .env.local
# Fill in Firebase web config and App Check debug token
npm install
npm run dev
```

Open in desktop Chrome. Register the App Check debug token (printed in the browser console) in Firebase Console → App Check → Debug tokens.

```sh
npm test       # 315 tests (59 files), all passing, at main 5999afd (2026-11-30)
npm run lint
npm run build
```

CI runs automatically on every push via `.github/workflows/ci.yml`.

---

## 12. Submission checklist

| Requirement                                            | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firebase AI Logic imported and called at runtime       | ✅ `firebaseAi.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| App Check initialized                                  | ✅ `initializeAppCheck` before model calls; production token exchange and fallback generation returned HTTP 200 on 2026-11-20. Console settings were not independently inspected.                                                                                                                                                                                                                                                                                                                                                                                |
| Web (Chrome) platform                                  | ✅                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Public GitHub repository                               | ✅ https://github.com/maurolima-sys/ai-mind-law                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Open source license                                    | ✅ Apache 2.0 (`LICENSE`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Hosted demo                                            | ✅ https://ai-mind-law.vercel.app/                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Demo video (YouTube, ≤ 3 min, English)                 | ✅ [Main demo video](https://www.youtube.com/watch?v=SOgNUPxAylk) (first-day submission); a [later video](https://www.youtube.com/watch?v=jvkWvaVhzYI) is also linked from the [Devpost project page](https://devpost.com/software/pocketmind-ai).                                                                                                                                                                                                                                                                                                               |
| Built / significantly updated during submission period | ✅ See commit history from `ab25e1a` onward                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| No production secrets in repository                    | ✅ Only the public Firebase web config (API key, project/app IDs, reCAPTCHA site key) is committed in `.env`; server keys, OAuth secrets and App Check debug tokens are not                                                                                                                                                                                                                                                                                                                                                                                      |
| Version shown in the app                               | ✅ The sidebar footer reads `v0.6.2 · <commit> · <build time>`; the version comes from `package.json` (PR #45, #46). Checked in production on 2026-11-30 (`v0.6.2 · 43a87fb`).                                                                                                                                                                                                                                                                                                                                                                                   |
| Internal evaluation rubric                             | ⚠️ Builds without `VITE_ENABLE_EVALUATION_DASHBOARD=true` no longer bundle the `/evaluation` workspace or its criteria (PR #48; a production build without the flag contained the rubric text in 0 files). The production deployment checked on 2026-11-30 (`5999afd`) still had the flag set, so `/evaluation` loads and its criteria are readable in a public JavaScript file. The criteria are verification notes about this project; they contain no secret values or tender content. The Supabase session hides the page; it does not protect the criteria. |

---
