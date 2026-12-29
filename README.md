# DataSnipper for Excel — Audit & Finance Simulator

Web-based Excel workpaper simulator paired with a side-by-side PDF/Document Viewer and DataSnipper-style audit automation tools.

## Features

- **Excel-Like Workspace & Ribbon**: Home, DataSnipper, and Audit & Review tabs, `fx` formula bar, multi-sheet tabs, resizable columns, and real `.xlsx` import/export (including an auto-generated `Audit_Trail` worksheet).
- **Real Formula Engine**: Evaluates `=SUM`, `=AVERAGE`, `=COUNT`, `=MIN`, `=MAX`, `=ABS`, `=ROUND`, `=IF(...)`, arithmetic expressions, and detects `#CIRC!` / `#DIV/0!`.
- **5 Core Snip Types (Bidirectional Audit Trail)**:
  - **Text Snip (`1`)**: Drag or click to extract text/numbers into a cell with blue source highlight.
  - **Sum Snip (`2`)**: Drag multiple numeric regions into a single cell to build an automatic sum formula (`=24000+13000+5000`).
  - **Validation Snip (`3`)**: Mark verified evidence (`✓`) linked back to source document coordinates.
  - **Exception Snip (`4`)**: Flag discrepancies (`!`) with auditor notes.
  - **Table Snip (`5`)**: Drag across document tables to auto-detect rows/columns and insert linked cells into Excel.
- **Side-by-Side Document Viewer**: Includes 4 sample audit documents (3 Tax Invoices + 2-page Bank Statement) plus client-side upload for real PDF files (`pdfjs-dist` text-layer extraction) and images (`PNG/JPG/WEBP`).
- **AI & Automation**:
  - **Document Matching**: Cross-references Excel sample rows against all loaded documents and flags `Matched`, `Mismatch`, `Partial`, or `Missing` with clickable snips.
  - **DocuMine AI Extraction**: Extracts structured fields across multiple documents into a new Excel sheet (`DocuMine_Extract`) with linked snips.
- **Human-in-the-Loop Audit Trail & Sign-Off**: Filterable audit log and reviewer sign-off workflow (`Draft` / `In Review` / `Signed Off`).

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3050` in your browser.

## Scripts

- `npm run dev` — Start development server on port 3050
- `npm run build` — Build production bundle
- `npm run start` — Start production server on port 3050
- `npm run typecheck` — Run TypeScript type check
- `npm test` — Run Vitest unit tests
