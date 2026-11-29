# Document format support and limits

This page describes the current implementation in the repository. A format being accepted does not mean every feature inside it is extracted or that every citation has been independently verified. AI findings still require human review.

## Supported inputs

| Format | Browser extraction                                                                                                                                                             | Source references                                                                                                    | Current limits and caveats                                                                                                                                                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PDF    | PDF.js extracts selectable text page by page. Sparse pages are identified; users can continue with available text or separately consent to external OCR for selected pages.    | Page numbers are retained. OCR output is normalized and marked so unpaginated evidence can be treated as unverified. | Upload limit: 50 MB. Maximum: 2,000 pages and 2 million extracted characters. Image-only content needs OCR. The OCR server path accepts PDFs up to 20 MB; it requires `LLAMACLOUD_API_KEY`, separate consent, and can time out after 2 minutes. OCR has not been re-verified end to end in production. |
| DOCX   | Mammoth extracts raw text and groups it into analysis segments.                                                                                                                | Paragraph labels are retained as source locations.                                                                   | Upload limit: 50 MB. No claim is made here for faithful extraction of document layout, embedded images, comments, tracked changes, or exact page numbers.                                                                                                                                              |
| XLSX   | ExcelJS reads non-empty cells from each worksheet, including strings, numbers, booleans, dates, rich text, formulas, and error values when present in the cell representation. | Worksheet names and row ranges are retained; cell values include column numbers.                                     | Upload limit: 50 MB and maximum 200 worksheets. This is text extraction, not spreadsheet rendering: charts, images, formatting, and formula recalculation are not described as supported.                                                                                                              |

## Shared safety limits

- Office files must be valid ZIP archives; ZIP64 is not supported.
- Office archives are limited to 5,000 internal entries and 100 MB expanded size.
- Extracted text is limited to 2 million characters; text is grouped into segments of up to 8,000 characters.
- The document is extracted in the browser. Cloud AI and external OCR are separate paths and require the product's consent flow.
- The local browser library uses IndexedDB and is not encrypted or synced. Do not treat local storage as an encrypted vault or as a team backup.

## Evidence and validation

The implementation and limits above are defined in `src/lib/services/documentProcessing.ts` and `src/lib/services/ocr.functions.ts`. Automated coverage for format recognition and the 50 MB upload boundary is in `src/test/document-processing.test.ts`; OCR sparse-page behavior is covered in `src/test/ocr-review.test.ts`.

These tests do not establish extraction accuracy across all tenders, layouts, languages, tables, addenda, or scanned PDFs. Production validation recorded in the evaluator walkthrough should be read as individual observed runs, not a general accuracy guarantee. A public benchmark for requirement coverage, citation validity, human corrections, and time to matrix remains future work.

## Product positioning

PocketMind is a browser-based tender review workspace with explicit local, cloud, and hybrid processing choices, source-linked findings, a literal term check, and a human-reviewed compliance matrix. Reviewers can record a manual bid/no-go decision, but the app does not calculate one. It does not yet provide team assignment, comments, an immutable decision audit log, or a governed shared knowledge library.
