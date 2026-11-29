# Security and privacy: current deployment

Last reviewed against the repository implementation on 2026-11-29. This is a description of the current product, not a security certification, independent audit, or legal advice.

## The useful lesson from security-focused competitors

VisibleThread makes deployment location, operational ownership, and assurance evidence explicit. PocketMind can adopt that clarity now. It cannot claim equivalent controls: the current product is a browser application, not a customer-managed, air-gapped, GovCloud, or independently attested deployment.

## Where document data goes

| Action                     | Current behavior                                                                                                                                                                | User control and boundary                                                                                                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Upload and extract         | PDF, DOCX, and XLSX files are read in the browser. Documents, extracted content, analyses, review data, and human bid decisions are stored in that browser's IndexedDB.         | The browser library is not encrypted by PocketMind and is not synced. Protect the device and browser profile. The app can delete a document and associated local records, but this is not a promise of forensic erasure from device backups or browser storage internals.                      |
| On-device AI               | When Firebase AI Logic reports an on-device inference source, that model operation runs on the device.                                                                          | Processing availability depends on browser and device support. The app shows the reported source; this does not certify the surrounding device or browser.                                                                                                                                     |
| Cloud AI                   | Cloud-only analysis and hybrid cloud fallback send document text for the model request through Firebase AI Logic to Google's Gemini service.                                    | The user must enable the cloud consent control for the run. The app records execution timing and attempt metadata in successful analysis exports; it does not include document text in those timing fields. We do not make a claim here about provider retention, training, or data residency. |
| Scanned-page OCR           | With separate consent, the PDF is sent through the PocketMind server function to LlamaParse. The server function requests deletion of the uploaded provider file after parsing. | This path requires `LLAMACLOUD_API_KEY` on the server and has a 20 MB PDF limit. Provider-side deletion is best-effort in the implementation; no claim is made about provider backups, retention, or training. OCR has not been re-verified end to end in production.                          |
| Optional external research | Research features call Firecrawl from server-side functions with a search query.                                                                                                | This is a separate external service path. Do not include confidential document text in a search query.                                                                                                                                                                                         |

## Controls currently present

- Cloud inference requires a visible, per-run consent choice; OCR has its own consent for the selected document.
- Firebase AI Logic is initialized with Firebase App Check and limited-use App Check tokens for cloud requests. App Check helps protect service access; it is not document encryption or a compliance certification.
- The actual inference source is surfaced in the workflow and execution report when available.
- OCR credentials are read server-side. They must not be placed in browser code or committed to the repository.
- Users can remove documents through the app's library controls; deletion clears the document file and related local workspace records.

## Shared responsibility and current limits

PocketMind currently has no team identity or role-based access control for a shared workspace, no customer-managed or air-gapped deployment, and no independent security attestation. Local IndexedDB data is not encrypted by the application. Cloud AI, OCR, and optional research involve their named external providers. Provider retention, training, residency, and backup behavior are outside what this code review establishes.

For this reason, do not describe the current app as FedRAMP, SOC 2, GDPR/LGPD certified, encrypted at rest, air-gapped, or appropriate for CUI, ITAR, or other regulated data without separate verified controls and approvals. Users should only upload material they are authorized to process with the selected browser and external services.

## Implementation references

- Browser extraction and file limits: `src/lib/services/documentProcessing.ts`
- Local workspace persistence and deletion: `src/lib/services/localWorkspace.ts`
- Firebase AI Logic, App Check, and limited-use tokens: `src/lib/services/firebaseAi.ts`
- Explicit external OCR consent and server-side provider call: `src/lib/services/externalOcr.ts`, `src/lib/services/ocr.functions.ts`
- Optional external research: `src/lib/services/legalResearch.functions.ts`, `src/lib/services/discoverDocuments.functions.ts`
- Format and extraction caveats: [FORMAT_SUPPORT_AND_LIMITS.md](FORMAT_SUPPORT_AND_LIMITS.md)
