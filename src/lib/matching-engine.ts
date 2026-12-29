import {
  AuditDocument,
  DocuMineFieldDef,
  DocuMineRowResult,
  DocumentMatchColumnInput,
  DocumentMatchRowResult,
  DocumentPage,
  DocumentTextToken,
  SheetData,
  SnipRegion,
} from "@/types/datasnipper";
import { evaluateCell, makeCellKey, parseLocaleNumber } from "./formula";

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()฿$€£¥]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeDateKey(input: string): string | null {
  const trimmed = input.trim();
  // YYYY-MM-DD
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  // DD Mon YYYY (e.g., 15 Mar 2026)
  const months: Record<string, string> = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    oct: "10",
    nov: "11",
    dec: "12",
  };
  const dMonY = /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/.exec(trimmed);
  if (dMonY) {
    const m = months[dMonY[2].slice(0, 3).toLowerCase()];
    if (m) return `${dMonY[3]}-${m}-${dMonY[1].padStart(2, "0")}`;
  }
  return null;
}

function findBestTokenForValue(
  page: DocumentPage,
  expected: string,
  kind: "text" | "number" | "date"
): { token: DocumentTextToken | null; score: number; exact: boolean } {
  const trimmed = expected.trim();
  if (!trimmed) return { token: null, score: 0, exact: false };

  let best: { token: DocumentTextToken | null; score: number; exact: boolean } =
    { token: null, score: 0, exact: false };

  const expectedNum = kind === "number" ? parseLocaleNumber(trimmed) : null;
  const expectedDate = kind === "date" ? normalizeDateKey(trimmed) : null;
  const expectedNorm = normalizeText(trimmed);

  for (const token of page.tokens) {
    if (kind === "number" && expectedNum !== null) {
      const tokNum = parseLocaleNumber(token.text);
      if (tokNum !== null) {
        const diff = Math.abs(tokNum - expectedNum);
        if (diff <= 0.01) {
          // Prefer tokens labeled total or value over random line items
          const bonus = token.role === "total" ? 0.05 : 0;
          if (1 + bonus > best.score) {
            best = { token, score: 1 + bonus, exact: true };
          }
        } else if (
          token.role === "total" &&
          expectedNum !== 0 &&
          diff / Math.abs(expectedNum) <= 0.15
        ) {
          // Potential discrepancy candidate (close total on matched invoice)
          if (0.35 > best.score) {
            best = { token, score: 0.35, exact: false };
          }
        }
      }
      continue;
    }

    if (kind === "date" && expectedDate) {
      const tokDate = normalizeDateKey(token.text);
      if (tokDate && tokDate === expectedDate) {
        return { token, score: 1, exact: true };
      }
      continue;
    }

    const tokNorm = normalizeText(token.text);
    if (!tokNorm) continue;

    if (tokNorm === expectedNorm) {
      return { token, score: 1, exact: true };
    }
    if (
      expectedNorm.length >= 4 &&
      (tokNorm.includes(expectedNorm) || expectedNorm.includes(tokNorm))
    ) {
      const ratio =
        Math.min(tokNorm.length, expectedNorm.length) /
        Math.max(tokNorm.length, expectedNorm.length);
      if (ratio >= 0.55 && ratio > best.score) {
        best = { token, score: ratio, exact: ratio >= 0.8 };
      }
    }
  }

  return best;
}

export function runDocumentMatching(
  sheet: SheetData,
  documents: AuditDocument[],
  inputs: DocumentMatchColumnInput[],
  startRow: number,
  endRow: number
): DocumentMatchRowResult[] {
  const results: DocumentMatchRowResult[] = [];

  for (let row = startRow; row <= endRow; row++) {
    const rowInputs = inputs.map((inp) => {
      const key = makeCellKey(inp.colIndex, row);
      const ev = evaluateCell(key, sheet.cells);
      return {
        ...inp,
        expected: ev.value === "" ? "" : String(ev.value),
      };
    });

    if (rowInputs.every((r) => !r.expected.trim())) {
      continue;
    }

    let bestDoc: AuditDocument | null = null;
    let bestPageIdx = 0;
    let bestTotalScore = 0;
    let bestFieldMatches: DocumentMatchRowResult["matchedFields"] = [];

    for (const doc of documents) {
      for (const page of doc.pages) {
        let totalScore = 0;
        let anchorMatched = false;
        const fieldMatches: DocumentMatchRowResult["matchedFields"] = [];

        rowInputs.forEach((inp, idx) => {
          const hit = findBestTokenForValue(page, inp.expected, inp.kind);
          const weight = idx === 0 ? 2 : 1;
          totalScore += hit.score * weight;
          if (idx === 0 && hit.exact) {
            anchorMatched = true;
          }

          fieldMatches.push({
            colIndex: inp.colIndex,
            label: inp.label,
            expected: inp.expected,
            found: hit.token ? hit.token.text : "",
            isMatch: hit.exact,
            region: hit.token
              ? {
                  id: `dm-${doc.id}-p${page.pageIndex}-${row}-${inp.colIndex}`,
                  documentId: doc.id,
                  pageIndex: page.pageIndex,
                  rect: hit.token.rect,
                  extractedText: hit.token.text,
                  numericValue: parseLocaleNumber(hit.token.text),
                }
              : null,
          });
        });

        // Require at least one solid hit (or anchor match) to link a document
        const maxPossible = rowInputs.length + 1;
        const normalizedScore = totalScore / Math.max(maxPossible, 1);

        if (
          (anchorMatched || normalizedScore >= 0.45) &&
          normalizedScore > bestTotalScore
        ) {
          bestTotalScore = normalizedScore;
          bestDoc = doc;
          bestPageIdx = page.pageIndex;
          bestFieldMatches = fieldMatches;
        }
      }
    }

    if (!bestDoc) {
      results.push({
        rowIndex: row,
        status: "Missing",
        documentId: null,
        documentName: "No supporting document found",
        pageIndex: 0,
        confidence: 0,
        matchedFields: rowInputs.map((inp) => ({
          colIndex: inp.colIndex,
          label: inp.label,
          expected: inp.expected,
          found: "",
          isMatch: false,
          region: null,
        })),
      });
      continue;
    }

    const nonEmptyFields = bestFieldMatches.filter((f) => f.expected.trim());
    const exactCount = nonEmptyFields.filter((f) => f.isMatch).length;
    const hasDiscrepancy = nonEmptyFields.some((f) => !f.isMatch && f.found);

    let status: DocumentMatchRowResult["status"];
    if (exactCount === nonEmptyFields.length) {
      status = "Matched";
    } else if (hasDiscrepancy) {
      status = "Mismatch";
    } else {
      status = "Partial";
    }

    results.push({
      rowIndex: row,
      status,
      documentId: bestDoc.id,
      documentName: bestDoc.name,
      pageIndex: bestPageIdx,
      confidence: Math.min(1, Math.round(bestTotalScore * 100) / 100),
      matchedFields: bestFieldMatches,
    });
  }

  return results;
}

export const DOCUMINE_PRESETS: Record<string, DocuMineFieldDef[]> = {
  invoice: [
    {
      id: "invoice_no",
      name: "Invoice No",
      keywords: ["invoice no", "invoice #", "inv no", "เลขที่เอกสาร", "เลขที่ใบแจ้งหนี้", "po no"],
      kind: "invoice_no",
    },
    {
      id: "doc_date",
      name: "Document Date",
      keywords: ["invoice date", "date", "วันที่", "statement date"],
      kind: "date",
    },
    {
      id: "vendor",
      name: "Vendor / Issuer",
      keywords: ["vendor", "from", "issued by", "company", "ผู้ขาย"],
      kind: "vendor",
    },
    {
      id: "subtotal",
      name: "Subtotal",
      keywords: ["subtotal", "sub total", "ยอดก่อนภาษี", "มูลค่าสินค้า"],
      kind: "currency",
    },
    {
      id: "vat",
      name: "VAT 7%",
      keywords: ["vat", "tax", "ภาษีมูลค่าเพิ่ม"],
      kind: "currency",
    },
    {
      id: "grand_total",
      name: "Grand Total",
      keywords: ["grand total", "total amount", "total due", "net total", "ยอดรวมสุทธิ", "closing balance"],
      kind: "currency",
    },
  ],
};

function findValueNearLabel(
  page: DocumentPage,
  labelToken: DocumentTextToken,
  kind: DocuMineFieldDef["kind"]
): DocumentTextToken | null {
  const labelMidY = labelToken.rect.y + labelToken.rect.height / 2;
  const labelRight = labelToken.rect.x + labelToken.rect.width;

  // Prefer tokens to the right on the same visual line
  const rightCandidates = page.tokens
    .filter((t) => {
      if (t.id === labelToken.id) return false;
      const midY = t.rect.y + t.rect.height / 2;
      return Math.abs(midY - labelMidY) <= 0.018 && t.rect.x >= labelRight - 0.01;
    })
    .sort((a, b) => a.rect.x - b.rect.x);

  for (const cand of rightCandidates) {
    if (kind === "currency" && parseLocaleNumber(cand.text) !== null) return cand;
    if (kind === "date" && normalizeDateKey(cand.text) !== null) return cand;
    if (kind !== "currency" && kind !== "date") return cand;
  }

  // Fallback: token directly below within X proximity
  const belowCandidates = page.tokens
    .filter((t) => {
      if (t.id === labelToken.id) return false;
      const dy = t.rect.y - (labelToken.rect.y + labelToken.rect.height);
      const dx = Math.abs(t.rect.x - labelToken.rect.x);
      return dy >= -0.005 && dy <= 0.045 && dx <= 0.12;
    })
    .sort((a, b) => a.rect.y - b.rect.y);

  for (const cand of belowCandidates) {
    if (kind === "currency" && parseLocaleNumber(cand.text) !== null) return cand;
    if (kind === "date" && normalizeDateKey(cand.text) !== null) return cand;
    if (kind !== "currency" && kind !== "date") return cand;
  }

  return rightCandidates[0] ?? belowCandidates[0] ?? null;
}

export function runDocuMineExtraction(
  documents: AuditDocument[],
  fields: DocuMineFieldDef[]
): DocuMineRowResult[] {
  const rows: DocuMineRowResult[] = [];

  for (const doc of documents) {
    const page = doc.pages[0];
    if (!page) continue;

    const values: DocuMineRowResult["values"] = {};

    for (const field of fields) {
      let chosen: DocumentTextToken | null = null;
      let confidence = 0;

      // 1. Vendor / Title heuristic
      if (field.kind === "vendor") {
        const titleTok = page.tokens.find((t) => t.role === "title");
        if (titleTok) {
          chosen = titleTok;
          confidence = 0.94;
        }
      }

      // 2. Keyword label -> neighbor value lookup
      if (!chosen) {
        for (const kw of field.keywords) {
          const kwNorm = kw.toLowerCase();
          const labelTok = page.tokens.find((t) =>
            t.text.toLowerCase().includes(kwNorm)
          );
          if (labelTok) {
            const valTok = findValueNearLabel(page, labelTok, field.kind);
            if (valTok) {
              chosen = valTok;
              confidence = 0.95;
              break;
            }
          }
        }
      }

      // 3. Pattern fallback
      if (!chosen && field.kind === "invoice_no") {
        chosen =
          page.tokens.find((t) => /\b(INV|PO|REC|STMT|TXN)[-#]?\d{3,}/i.test(t.text)) ??
          null;
        if (chosen) confidence = 0.82;
      }

      if (!chosen && field.kind === "date") {
        chosen = page.tokens.find((t) => normalizeDateKey(t.text) !== null) ?? null;
        if (chosen) confidence = 0.78;
      }

      if (!chosen && field.kind === "currency" && field.id === "grand_total") {
        const totalTok = page.tokens.find(
          (t) => t.role === "total" && parseLocaleNumber(t.text) !== null
        );
        if (totalTok) {
          chosen = totalTok;
          confidence = 0.88;
        }
      }

      values[field.id] = chosen
        ? {
            text: chosen.text,
            numericValue: parseLocaleNumber(chosen.text),
            confidence,
            region: {
              id: `dmine-${doc.id}-${field.id}`,
              documentId: doc.id,
              pageIndex: page.pageIndex,
              rect: chosen.rect,
              extractedText: chosen.text,
              numericValue: parseLocaleNumber(chosen.text),
            },
          }
        : {
            text: "",
            numericValue: null,
            confidence: 0,
            region: null,
          };
    }

    rows.push({
      documentId: doc.id,
      documentName: doc.name,
      pageIndex: page.pageIndex,
      values,
    });
  }

  return rows;
}
