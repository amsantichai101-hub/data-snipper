import {
  AuditDocument,
  SheetData,
  SnipLink,
  WorkspaceState,
} from "@/types/datasnipper";
import { evaluateCell, makeCellKey, parseLocaleNumber } from "./formula";

export type AuditFindingSeverity = "high" | "medium" | "info" | "pass";

export interface AuditFinding {
  id: string;
  category:
    | "variance"
    | "vat-math"
    | "three-way-match"
    | "duplicate"
    | "missing-evidence";
  severity: AuditFindingSeverity;
  title: string;
  detail: string;
  sheetId?: string;
  cellKey?: string;
  documentId?: string;
  pageIndex?: number;
  amountImpact?: number;
}

export interface ThreeWayMatchRow {
  invoiceNo: string;
  glAmount: number | null;
  invoiceAmount: number | null;
  bankAmount: number | null;
  status: "3-Way Matched" | "Amount Discrepancy" | "Pending Bank / Doc";
  rowIndex: number;
}

export interface SmartAuditReport {
  generatedAt: string;
  riskScore: number; // 0..100 (lower = cleaner)
  summary: {
    totalFindings: number;
    highCount: number;
    mediumCount: number;
    passCount: number;
    totalVarianceAmount: number;
    evidenceCoveragePct: number;
  };
  findings: AuditFinding[];
  threeWayRows: ThreeWayMatchRow[];
}

function findAmountNearLabel(doc: AuditDocument, keywords: string[]): number | null {
  const page = doc.pages[0];
  if (!page) return null;

  for (const kw of keywords) {
    const lbl = page.tokens.find((t) =>
      t.text.toLowerCase().includes(kw.toLowerCase())
    );
    if (!lbl) continue;
    const midY = lbl.rect.y + lbl.rect.height / 2;
    const right = lbl.rect.x + lbl.rect.width;
    const cand = page.tokens
      .filter(
        (t) =>
          t.id !== lbl.id &&
          Math.abs(t.rect.y + t.rect.height / 2 - midY) <= 0.02 &&
          t.rect.x >= right - 0.02 &&
          parseLocaleNumber(t.text) !== null
      )
      .sort((a, b) => a.rect.x - b.rect.x)[0];
    if (cand) return parseLocaleNumber(cand.text);
  }
  return null;
}

function findTokenByText(doc: AuditDocument, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  return doc.pages.some((p) =>
    p.tokens.some((t) => t.text.toLowerCase().includes(q))
  );
}

/**
 * Automated Smart Audit Intelligence Engine:
 * 1. GL vs Evidence Variance check
 * 2. Invoice VAT 7% + Subtotal mathematical recalculation check
 * 3. Duplicate Invoice No check
 * 4. 3-Way Match (GL <-> Invoice <-> Bank Statement)
 * 5. Evidence coverage & missing validation snips check
 */
export function runSmartAuditAnalysis(
  workspace: WorkspaceState
): SmartAuditReport {
  const findings: AuditFinding[] = [];
  const threeWayRows: ThreeWayMatchRow[] = [];

  const activeSheet: SheetData | undefined =
    workspace.sheets.find((s) => s.id === workspace.activeSheetId) ??
    workspace.sheets[0];

  const snipsBySheetCell = new Map<string, SnipLink[]>();
  for (const s of workspace.snips) {
    const k = `${s.sheetId}:${s.cellKey}`;
    const arr = snipsBySheetCell.get(k) ?? [];
    arr.push(s);
    snipsBySheetCell.set(k, arr);
  }

  let totalVarianceAmount = 0;
  let sampleRowCount = 0;
  let evidencedRowCount = 0;

  // 1. Inspect active sheet rows (detect headers dynamically or default layout)
  if (activeSheet) {
    const seenRefs = new Map<string, number>();
    const bankDocs = workspace.documents.filter(
      (d) =>
        d.category === "bank-statement" ||
        d.name.toLowerCase().includes("bank")
    );
    const invoiceDocs = workspace.documents.filter(
      (d) => d.category === "invoice"
    );

    for (let r = 1; r < activeSheet.rowCount; r++) {
      const refVal = activeSheet.cells[makeCellKey(0, r)]?.raw?.trim() ?? "";
      if (!refVal || /^total/i.test(refVal)) continue;

      const glEv = evaluateCell(makeCellKey(3, r), activeSheet.cells);
      const evidEv = evaluateCell(makeCellKey(4, r), activeSheet.cells);
      const varEv = evaluateCell(makeCellKey(5, r), activeSheet.cells);

      if (glEv.numericValue === null && !/^(INV|PO|REC)/i.test(refVal)) {
        continue;
      }

      sampleRowCount++;

      // Duplicate check
      const prevRow = seenRefs.get(refVal.toLowerCase());
      if (prevRow !== undefined) {
        findings.push({
          id: `dup-${r}`,
          category: "duplicate",
          severity: "high",
          title: `พบเลขที่เอกสารซ้ำ: ${refVal}`,
          detail: `รายการแถวที่ ${r + 1} ซ้ำกับแถวที่ ${prevRow + 1} ควรตรวจสอบการลงบัญชีซ้ำ`,
          sheetId: activeSheet.id,
          cellKey: makeCellKey(0, r),
        });
      } else {
        seenRefs.set(refVal.toLowerCase(), r);
      }

      // Check evidence snip presence on row
      const hasRowSnip =
        snipsBySheetCell.has(`${activeSheet.id}:${makeCellKey(4, r)}`) ||
        snipsBySheetCell.has(`${activeSheet.id}:${makeCellKey(6, r)}`);

      if (hasRowSnip) {
        evidencedRowCount++;
      } else {
        findings.push({
          id: `no-evid-${r}`,
          category: "missing-evidence",
          severity: "medium",
          title: `รายการ ${refVal} ยังไม่มี Snip ยืนยันหลักฐาน`,
          detail: `แถวที่ ${r + 1} (ยอด GL ${glEv.numericValue?.toLocaleString("en-US") ?? "-"}) ยังไม่ได้ผูกหลักฐานจากเอกสาร`,
          sheetId: activeSheet.id,
          cellKey: makeCellKey(4, r),
        });
      }

      // Variance check
      const diff =
        glEv.numericValue !== null && evidEv.numericValue !== null
          ? Math.round((glEv.numericValue - evidEv.numericValue) * 100) / 100
          : varEv.numericValue;

      if (
        diff !== null &&
        Math.abs(diff) > 0.01 &&
        evidEv.numericValue !== null
      ) {
        totalVarianceAmount += Math.abs(diff);
        findings.push({
          id: `var-${r}`,
          category: "variance",
          severity: "high",
          title: `พบผลต่างยอดบัญชี (Variance) ${Math.abs(diff).toLocaleString("en-US", { minimumFractionDigits: 2 })} บาท ใน ${refVal}`,
          detail: `ยอด GL (${glEv.numericValue?.toLocaleString("en-US", { minimumFractionDigits: 2 })}) ไม่ตรงกับเอกสาร (${evidEv.numericValue.toLocaleString("en-US", { minimumFractionDigits: 2 })})`,
          sheetId: activeSheet.id,
          cellKey: makeCellKey(5, r),
          amountImpact: Math.abs(diff),
        });
      }

      // 3-Way Match: GL <-> Invoice Document <-> Bank Statement
      const matchedInvDoc = invoiceDocs.find((d) => findTokenByText(d, refVal));
      const invTotal = matchedInvDoc
        ? findAmountNearLabel(matchedInvDoc, ["grand total", "total due", "รวมสุทธิ"])
        : null;

      let bankAmount: number | null = null;
      for (const bdoc of bankDocs) {
        for (const page of bdoc.pages) {
          const refTok = page.tokens.find((t) =>
            t.text.toLowerCase().includes(refVal.toLowerCase())
          );
          if (!refTok) continue;
          const midY = refTok.rect.y + refTok.rect.height / 2;
          const numsOnLine = page.tokens
            .filter(
              (t) =>
                t.rect.x > refTok.rect.x + refTok.rect.width &&
                Math.abs(t.rect.y + t.rect.height / 2 - midY) <= 0.02 &&
                parseLocaleNumber(t.text) !== null
            )
            .sort((a, b) => a.rect.x - b.rect.x);
          if (numsOnLine[0]) {
            bankAmount = parseLocaleNumber(numsOnLine[0].text);
          }
        }
      }

      let status: ThreeWayMatchRow["status"] = "Pending Bank / Doc";
      if (glEv.numericValue !== null && invTotal !== null && bankAmount !== null) {
        const glInvOk = Math.abs(glEv.numericValue - invTotal) <= 0.01;
        const invBankOk = Math.abs(invTotal - bankAmount) <= 0.01;
        if (glInvOk && invBankOk) {
          status = "3-Way Matched";
        } else {
          status = "Amount Discrepancy";
          findings.push({
            id: `3way-${r}`,
            category: "three-way-match",
            severity: "high",
            title: `3-Way Match ไม่ตรงกัน: ${refVal}`,
            detail: `GL = ${glEv.numericValue.toLocaleString("en-US", { minimumFractionDigits: 2 })} | ใบแจ้งหนี้ = ${invTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} | ธนาคารโอนจริง = ${bankAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
            sheetId: activeSheet.id,
            cellKey: makeCellKey(3, r),
            documentId: matchedInvDoc?.id,
            pageIndex: 0,
            amountImpact: Math.abs(glEv.numericValue - bankAmount),
          });
        }
      }

      threeWayRows.push({
        invoiceNo: refVal,
        glAmount: glEv.numericValue,
        invoiceAmount: invTotal,
        bankAmount,
        status,
        rowIndex: r,
      });
    }
  }

  // 2. Automated VAT 7% + Subtotal Recalculation on every Invoice document
  for (const doc of workspace.documents) {
    if (doc.category !== "invoice") continue;
    const sub = findAmountNearLabel(doc, ["subtotal", "ยอดก่อนภาษี"]);
    const vat = findAmountNearLabel(doc, ["vat 7%", "vat", "ภาษีมูลค่าเพิ่ม"]);
    const total = findAmountNearLabel(doc, ["grand total", "รวมสุทธิ"]);

    if (sub !== null && vat !== null && total !== null) {
      const expectedVat = Math.round(sub * 0.07 * 100) / 100;
      const expectedTotal = Math.round((sub + vat) * 100) / 100;
      const vatOk = Math.abs(vat - expectedVat) <= 0.02;
      const totOk = Math.abs(total - expectedTotal) <= 0.02;

      if (vatOk && totOk) {
        findings.push({
          id: `vat-ok-${doc.id}`,
          category: "vat-math",
          severity: "pass",
          title: `คำนวณ VAT 7% และยอดรวมถูกต้อง: ${doc.name}`,
          detail: `Subtotal ${sub.toLocaleString("en-US", { minimumFractionDigits: 2 })} + VAT 7% (${vat.toLocaleString("en-US", { minimumFractionDigits: 2 })}) = ${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
          documentId: doc.id,
          pageIndex: 0,
        });
      } else {
        findings.push({
          id: `vat-err-${doc.id}`,
          category: "vat-math",
          severity: "high",
          title: `พบความคลาดเคลื่อนการคำนวณ VAT 7%: ${doc.name}`,
          detail: `คำนวณได้ VAT ${expectedVat.toLocaleString("en-US", { minimumFractionDigits: 2 })} แต่เอกสารระบุ ${vat.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
          documentId: doc.id,
          pageIndex: 0,
          amountImpact: Math.abs(vat - expectedVat),
        });
      }
    }
  }

  const highCount = findings.filter((f) => f.severity === "high").length;
  const mediumCount = findings.filter((f) => f.severity === "medium").length;
  const passCount = findings.filter((f) => f.severity === "pass").length;

  const evidenceCoveragePct =
    sampleRowCount === 0
      ? 100
      : Math.round((evidencedRowCount / sampleRowCount) * 100);

  const riskScore = Math.min(100, highCount * 28 + mediumCount * 12);

  return {
    generatedAt: new Date().toISOString(),
    riskScore,
    summary: {
      totalFindings: findings.length,
      highCount,
      mediumCount,
      passCount,
      totalVarianceAmount: Math.round(totalVarianceAmount * 100) / 100,
      evidenceCoveragePct,
    },
    findings,
    threeWayRows,
  };
}
