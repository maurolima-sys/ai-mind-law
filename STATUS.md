# STATUS — PocketMind AI

> Last updated: 2026-11-30 · Branch `fix/tour-survives-route-change` · HEAD `2cb0c38`

## Submission deadline

**30 November 2026 · 22:00 GMT** — no extensions.

## Current state

| Item | State |
|---|---|
| Tests | 277 passing · 53 files |
| Quality gate | Clean (`node scripts/pre-push-check.mjs`) |
| Production demo | https://ai-mind-law.vercel.app/ |
| GitHub repo | https://github.com/maurolima-sys/ai-mind-law (public) |
| License | Apache 2.0 · `LICENSE` at root |
| Evaluation workspace | 35/37 verified (95%) in seed v5 — **import pending** (OCR now `verified`) |
| Demo video | Already submitted to Devpost — no action needed |
| CI on `main` | Green — last 3 runs (PR #36 merge `8e86d4d`) |

## Today's plan (30 Nov, 9:00 London)

Work in this order. Stop after step 5.

### 1. LlamaParse OCR test — ✅ PASSED (2026-11-30, ~09:45)
- **File:** `docs/tenders/pocketmind-llamaparse-demo-scanned.pdf` — 3 pages, 3 images, 0 selectable characters (fictional demo).
- **Environment:** local dev server (`localhost:5173`), branch `fix/tour-survives-route-change`, HEAD `2cb0c38`. Not run on production.
- **Detection:** PDF.js flagged pages 1, 2, 3 ("3 pages have little or no selectable text").
- **Consent gate:** "Extract with LlamaParse" stayed disabled until the per-document consent was ticked, then became clickable.
- **OCR:** `extractWithLlamaParse` server function → HTTP 200 in ~5 s, paginated text returned; all 3 pages stored with extraction method `ocr`.
- **Analysis:** Cloud AI (hybrid policy, cloud fallback) → 4/4 sections validated → **66 findings** (18 requirements, 12 deadlines, 23 specifications, 4 risks, 9 missing information). 57 findings `Source verified` with page citations; the 9 missing-information items have no source page.
- **Fallback chain observed:** section 1 failed on `gemini-3.8-flash` and `gemini-4-hydrogen`, succeeded on `gemini-3.5-flash-lite`.
- **Known issue (not fixed, not a blocker):** a first run in on-device-only mode completed OCR, then failed at analysis because Gemini Nano is not available in that browser. The error read "External text extraction could not be completed", which is misleading because OCR itself had succeeded.

### 2. Evaluation workspace (10:30–11:00)
- ✅ `ocr` set to `verified` (evidence + history entry) in `docs/evaluation/evaluation-seed-v5.json` and `scripts/inject-seed-v5.js` → 35/37.
- ⏳ Sign in at `/evaluation` → import the seed via Import snapshot, OR run `scripts/inject-seed-v5.js` in the browser console.
- ⏳ Export a backup snapshot immediately after.

### 3. Final submission checklist (11:00–11:30)
- ✅ Live demo loads without authentication (`https://ai-mind-law.vercel.app/` → HTTP 200, no login screen).
- ✅ CI is green on `main`.
- ✅ GitHub repo public; licence detected by GitHub as Apache License 2.0 (shown in the About section).
- ⏳ Verify on Devpost: demo URL, GitHub URL, video URL, description.

### 4. Devpost review (11:30–12:00) — requirements from the hackathon page
- Description covers: how Firebase AI Logic is used, features/functionality, value proposition.
- Existing-app rule: if the app predates the submission period, include a summary of what was built during it.
- At least one platform selected (Web/Chrome).
- Video: public on YouTube, ≤ 3 minutes, English (or English subtitles), shows the app working on the platform.
- Repo link works; Firebase AI Logic is imported and called at runtime (`src/lib/services/firebaseAi.ts`).
- Hosted demo URL included.
- Confirm all required fields are filled.

### 5. Submit (before 22:00 GMT)
- Click Submit on Devpost.
- No code changes after submission unless a critical blocker is found.

## What NOT to do today

- No new features.
- No refactoring of inference logic, Zod schema, fallback chain, or App Check.
- No `git push --force`.
- No changes to `main` without running the quality gate first.
- Do not attempt to reach 100% evaluation — 95% with honest evidence is the goal.

## Unstaged files (safe to ignore)

- `docs/evaluation/evaluation-seed-v5.json` — import this via the UI
- `scripts/inject-seed-v5.js` — console injection alternative
- `.mcp.json` — local workspace config, never commit

## Key evidence already recorded

| Test | Date | Result |
|---|---|---|
| Cloud AI (production) | 2026-11-20 | `gemini-3.5-flash` HTTP 200 · `IN_CLOUD` |
| On-device (local) | 2026-11-23 | 3/3 sections `ON_DEVICE` · 18 findings · build `eeb6c9c` |
| Hybrid (local) | 2026-11-21 | sections 1+4 ON_DEVICE · 2/3/5 cloud fallback · 45 requirements |
| App Check (production) | 2026-11-20 | `exchangeRecaptchaEnterpriseToken` HTTP 200 |
| LlamaParse OCR (local) | 2026-11-30 | scanned PDF 3/3 pages `ocr` · cloud analysis 66 findings · 57 source-verified · HEAD `2cb0c38` |
