import * as XLSX from "xlsx";
import { CellData, SheetData, WorkspaceState } from "@/types/datasnipper";
import { evaluateCell, makeCellKey, parseCellKey } from "./formula";

export function buildExportWorkbook(state: WorkspaceState): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  for (const sheet of state.sheets) {
    let maxRow = 1;
    let maxCol = 1;

    for (const key of Object.keys(sheet.cells)) {
      const pos = parseCellKey(key);
      if (pos) {
        maxRow = Math.max(maxRow, pos.row + 1);
        maxCol = Math.max(maxCol, pos.col + 1);
      }
    }

    const ws: XLSX.WorkSheet = {};
    for (const [key, cell] of Object.entries(sheet.cells)) {
      if (!cell || cell.raw === "") continue;
      const evaluated = evaluateCell(key, sheet.cells);

      if (cell.raw.trim().startsWith("=")) {
        const formula = cell.raw.trim().slice(1);
        if (typeof evaluated.value === "number") {
          ws[key] = { t: "n", v: evaluated.value, f: formula };
        } else {
          ws[key] = { t: "s", v: String(evaluated.value), f: formula };
        }
      } else if (typeof evaluated.value === "number") {
        ws[key] = { t: "n", v: evaluated.value };
      } else {
        ws[key] = { t: "s", v: cell.raw };
      }
    }

    ws["!ref"] = `A1:${makeCellKey(maxCol - 1, maxRow - 1)}`;
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }

  // Append dedicated DataSnipper Audit Trail worksheet
  const docNameById = new Map(state.documents.map((d) => [d.id, d.name]));
  const sheetNameById = new Map(state.sheets.map((s) => [s.id, s.name]));

  const auditRows = [
    [
      "Snip ID",
      "Sheet",
      "Cell",
      "Snip Type",
      "Source Method",
      "Document",
      "Page",
      "Extracted Evidence",
      "Auditor Note",
      "Created By",
      "Created At",
    ],
    ...state.snips.map((s) => {
      const firstReg = s.regions[0];
      const docName = firstReg ? docNameById.get(firstReg.documentId) ?? firstReg.documentId : "";
      const extracted = s.regions.map((r) => r.extractedText).join(" + ");
      return [
        s.id,
        sheetNameById.get(s.sheetId) ?? s.sheetId,
        s.cellKey,
        s.type.toUpperCase(),
        s.source,
        docName,
        firstReg ? firstReg.pageIndex + 1 : "",
        extracted,
        s.note ?? "",
        s.createdBy,
        s.createdAt,
      ];
    }),
  ];

  const auditWs = XLSX.utils.aoa_to_sheet(auditRows);
  XLSX.utils.book_append_sheet(wb, auditWs, "Audit_Trail");

  return wb;
}

export function exportWorkbookToBuffer(state: WorkspaceState): Uint8Array {
  const wb = buildExportWorkbook(state);
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(out);
}

export function downloadWorkbookAsXlsx(state: WorkspaceState): void {
  const wb = buildExportWorkbook(state);
  const filename = state.workbookName.endsWith(".xlsx")
    ? state.workbookName
    : `${state.workbookName}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function importXlsxBufferToSheets(
  buffer: ArrayBuffer | Uint8Array
): SheetData[] {
  const wb = XLSX.read(buffer, { type: "array" });
  const sheets: SheetData[] = [];

  wb.SheetNames.forEach((name, idx) => {
    if (name === "Audit_Trail") return;
    const ws = wb.Sheets[name];
    if (!ws) return;
    const range = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]) : { s: { r: 0, c: 0 }, e: { r: 29, c: 11 } };
    const cells: Record<string, CellData> = {};

    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const key = makeCellKey(c, r);
        const rawCell = ws[key] as XLSX.CellObject | undefined;
        if (!rawCell) continue;
        const raw = rawCell.f
          ? `=${rawCell.f}`
          : rawCell.v !== undefined && rawCell.v !== null
          ? String(rawCell.v)
          : "";
        if (raw !== "") {
          cells[key] = {
            raw,
            style: r === 0 ? { bold: true, bgColor: "#E6F4EA", textColor: "#14532D" } : undefined,
          };
        }
      }
    }

    sheets.push({
      id: `sheet-imp-${Date.now()}-${idx}`,
      name,
      rowCount: Math.max(40, range.e.r + 15),
      colCount: Math.max(14, range.e.c + 6),
      colWidths: { 0: 140, 1: 180, 2: 120, 3: 125 },
      cells,
    });
  });

  return sheets;
}
