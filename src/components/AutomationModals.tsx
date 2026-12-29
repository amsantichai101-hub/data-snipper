"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  GitCompareArrows,
  X,
  Play,
  Plus,
  Loader2,
  Settings2,
} from "lucide-react";
import { AIConfig, AI_PROVIDER_PRESETS } from "@/lib/ai-config";
import { parseLocaleNumber } from "@/lib/formula";
import {
  AuditDocument,
  DocuMineFieldDef,
  DocuMineRowResult,
  DocumentMatchColumnInput,
  DocumentMatchRowResult,
  SheetData,
} from "@/types/datasnipper";
import { colIndexToLetter, makeCellKey } from "@/lib/formula";
import {
  DOCUMINE_PRESETS,
  runDocuMineExtraction,
  runDocumentMatching,
} from "@/lib/matching-engine";

interface DocumentMatchingModalProps {
  open: boolean;
  onClose: () => void;
  activeSheet: SheetData;
  documents: AuditDocument[];
  onApplyMatches: (results: DocumentMatchRowResult[]) => void;
}

export function DocumentMatchingModal({
  open,
  onClose,
  activeSheet,
  documents,
  onApplyMatches,
}: DocumentMatchingModalProps) {
  const detectedHeaders = useMemo(() => {
    const cols: Array<{ colIndex: number; label: string; kind: "text" | "number" | "date" }> = [];
    for (let c = 0; c < Math.min(activeSheet.colCount, 8); c++) {
      const val = activeSheet.cells[makeCellKey(c, 0)]?.raw?.trim();
      if (!val) continue;
      const lower = val.toLowerCase();
      const kind: "text" | "number" | "date" =
        lower.includes("amount") || lower.includes("total") || lower.includes("ยอด")
          ? "number"
          : lower.includes("date") || lower.includes("วันที่")
          ? "date"
          : "text";
      cols.push({ colIndex: c, label: val, kind });
    }
    return cols;
  }, [activeSheet]);

  const [selectedCols, setSelectedCols] = useState<number[]>(() => {
    // Default pick Invoice No, Date, Amount if present
    const defaults = detectedHeaders
      .filter(
        (h) =>
          /invoice|ref|date|amount|gl/i.test(h.label) &&
          !/evidence|variance|status|note/i.test(h.label)
      )
      .map((h) => h.colIndex);
    return defaults.length > 0 ? defaults : detectedHeaders.slice(0, 3).map((h) => h.colIndex);
  });

  const [startRow, setStartRow] = useState(2);
  const [endRow, setEndRow] = useState(5);
  const [results, setResults] = useState<DocumentMatchRowResult[] | null>(null);

  if (!open) return null;

  const toggleCol = (colIndex: number) => {
    setSelectedCols((prev) =>
      prev.includes(colIndex)
        ? prev.filter((c) => c !== colIndex)
        : [...prev, colIndex].sort((a, b) => a - b)
    );
  };

  const handleRun = () => {
    const inputs: DocumentMatchColumnInput[] = detectedHeaders.filter((h) =>
      selectedCols.includes(h.colIndex)
    );
    if (inputs.length === 0) return;
    const matched = runDocumentMatching(
      activeSheet,
      documents,
      inputs,
      Math.max(1, startRow - 1),
      Math.max(1, endRow - 1)
    );
    setResults(matched);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between bg-indigo-700 px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-bold">Document Matching</h2>
              <p className="text-[11px] text-indigo-100">
                จับคู่รายการในชีต &quot;{activeSheet.name}&quot; กับเอกสารประกอบทั้งหมด ({documents.length} ไฟล์) อัตโนมัติ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="font-semibold text-slate-800 mb-2">
                1. เลือกคอลัมน์ตั้งต้นที่ใช้จับคู่ (Input Columns)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detectedHeaders.map((h) => {
                  const active = selectedCols.includes(h.colIndex);
                  return (
                    <button
                      key={h.colIndex}
                      type="button"
                      onClick={() => toggleCol(h.colIndex)}
                      className={`rounded-md border px-2.5 py-1 font-medium transition ${
                        active
                          ? "bg-indigo-50 border-indigo-500 text-indigo-800"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {colIndexToLetter(h.colIndex)}: {h.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <div className="font-semibold text-slate-800 mb-2">
                2. ช่วงแถวที่ต้องการตรวจสอบ (Sample Rows)
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5">
                  <span>ตั้งแต่แถว</span>
                  <input
                    type="number"
                    min={2}
                    max={activeSheet.rowCount}
                    value={startRow}
                    onChange={(e) => setStartRow(Number(e.target.value) || 2)}
                    className="w-16 rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>ถึงแถว</span>
                  <input
                    type="number"
                    min={2}
                    max={activeSheet.rowCount}
                    value={endRow}
                    onChange={(e) => setEndRow(Number(e.target.value) || 5)}
                    className="w-16 rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleRun}
                  className="ml-auto inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="w-3.5 h-3.5" />
                  รันจับคู่
                </button>
              </div>
            </div>
          </div>

          {results && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800">
                  ผลลัพธ์การจับคู่ ({results.length} รายการ)
                </h3>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-emerald-700 font-semibold">
                    Matched: {results.filter((r) => r.status === "Matched").length}
                  </span>
                  <span className="text-rose-700 font-semibold">
                    Mismatch: {results.filter((r) => r.status === "Mismatch").length}
                  </span>
                  <span className="text-slate-500 font-semibold">
                    Missing: {results.filter((r) => r.status === "Missing").length}
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2 text-left">Row</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-left">Status</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-left">Matched Document</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-left">Evidence Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.rowIndex} className="border-b border-slate-100 last:border-0">
                        <td className="px-3 py-2 font-mono font-semibold text-slate-700">
                          Row {r.rowIndex + 1}
                        </td>
                        <td className="px-3 py-2">
                          {r.status === "Matched" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                              <CheckCircle2 className="w-3 h-3" /> Matched
                            </span>
                          ) : r.status === "Mismatch" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                              <AlertTriangle className="w-3 h-3" /> Mismatch
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                              <HelpCircle className="w-3 h-3" /> {r.status}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">
                          {r.documentName}
                        </td>
                        <td className="px-3 py-2 space-y-0.5">
                          {r.matchedFields.map((f) => (
                            <div key={f.colIndex} className="flex items-center gap-1.5 text-[11px]">
                              <span className="text-slate-500">{f.label}:</span>
                              <span className="font-mono text-slate-700">{f.expected}</span>
                              <span>→</span>
                              <span
                                className={
                                  f.isMatch
                                    ? "font-mono font-semibold text-emerald-700"
                                    : f.found
                                    ? "font-mono font-semibold text-rose-600"
                                    : "text-slate-400"
                                }
                              >
                                {f.found || "ไม่พบ"}
                              </span>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ปิด
          </button>
          <button
            type="button"
            disabled={!results || results.length === 0}
            onClick={() => {
              if (results) {
                onApplyMatches(results);
                onClose();
              }
            }}
            className="rounded bg-[#217346] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#185C37] disabled:opacity-40"
          >
            วางผลลัพธ์ลง Excel พร้อมสร้าง Validation / Exception Snips
          </button>
        </div>
      </div>
    </div>
  );
}

interface DocuMineModalProps {
  open: boolean;
  onClose: () => void;
  documents: AuditDocument[];
  aiConfig: AIConfig;
  isAdmin: boolean;
  onOpenAiSettings: () => void;
  onApplyExtraction: (
    fields: DocuMineFieldDef[],
    rows: DocuMineRowResult[]
  ) => void;
}

export function DocuMineModal({
  open,
  onClose,
  documents,
  aiConfig,
  isAdmin,
  onOpenAiSettings,
  onApplyExtraction,
}: DocuMineModalProps) {
  const [fields, setFields] = useState<DocuMineFieldDef[]>(
    DOCUMINE_PRESETS.invoice
  );
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(() =>
    documents.map((d) => d.id)
  );
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldKeywords, setNewFieldKeywords] = useState("");
  const [rows, setRows] = useState<DocuMineRowResult[] | null>(null);
  const [runningAi, setRunningAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!open) return null;

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addCustomField = () => {
    if (!newFieldName.trim()) return;
    const id = `custom_${Date.now()}`;
    const kws = newFieldKeywords
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setFields((prev) => [
      ...prev,
      {
        id,
        name: newFieldName.trim(),
        keywords: kws.length > 0 ? kws : [newFieldName.trim().toLowerCase()],
        kind: "text",
      },
    ]);
    setNewFieldName("");
    setNewFieldKeywords("");
  };

  const handleRun = async () => {
    const targetDocs = documents.filter((d) => selectedDocIds.includes(d.id));
    setAiError(null);

    if (aiConfig.provider === "local-heuristic") {
      setRows(runDocuMineExtraction(targetDocs, fields));
      return;
    }

    setRunningAi(true);
    try {
      const localBaseline = runDocuMineExtraction(targetDocs, fields);
      const enriched: DocuMineRowResult[] = [];

      for (let i = 0; i < targetDocs.length; i++) {
        const doc = targetDocs[i];
        const baseRow = localBaseline[i];
        const page = doc.pages[0];
        const fullText = page?.tokens.map((t) => t.text).join(" ") ?? "";

        if (!fullText.trim()) {
          enriched.push(baseRow);
          continue;
        }

        const res = await fetch("/api/ai/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extract",
            config: aiConfig,
            documentName: doc.name,
            documentText: fullText,
            fields: fields.map((f) => ({ id: f.id, name: f.name, kind: f.kind })),
          }),
        });

        const json = (await res.json()) as {
          ok?: boolean;
          extracted?: Record<string, string>;
          error?: string;
        };

        if (!json.ok || !json.extracted) {
          throw new Error(json.error || `AI extraction failed for ${doc.name}`);
        }

        const values: DocuMineRowResult["values"] = { ...baseRow.values };
        for (const f of fields) {
          const aiVal = (json.extracted[f.id] ?? "").trim();
          if (!aiVal) continue;
          // Locate exact bounding box on the page matching the AI-extracted string
          const matchingToken = page?.tokens.find(
            (t) =>
              t.text.toLowerCase().includes(aiVal.toLowerCase()) ||
              aiVal.toLowerCase().includes(t.text.toLowerCase())
          );
          values[f.id] = {
            text: aiVal,
            numericValue: parseLocaleNumber(aiVal),
            confidence: 0.96,
            region: matchingToken
              ? {
                  id: `dmine-ai-${doc.id}-${f.id}`,
                  documentId: doc.id,
                  pageIndex: page.pageIndex,
                  rect: matchingToken.rect,
                  extractedText: aiVal,
                  numericValue: parseLocaleNumber(aiVal),
                }
              : baseRow.values[f.id]?.region ?? null,
          };
        }

        enriched.push({ ...baseRow, values });
      }

      setRows(enriched);
    } catch (err) {
      setAiError(
        `${err instanceof Error ? err.message : "AI call failed"} — แสดงผลจาก Local Heuristic แทน`
      );
      setRows(runDocuMineExtraction(targetDocs, fields));
    } finally {
      setRunningAi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between bg-violet-700 px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-bold">DocuMine AI Extraction</h2>
              <p className="text-[11px] text-violet-100">
                ดึงข้อมูลสำคัญจากชุดเอกสารหลายไฟล์ลงชีต Excel ใหม่ พร้อมสร้าง Snip อ้างอิงทุกเซลล์
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="font-semibold text-slate-800">
                1. เอกสารที่ต้องการให้ DocuMine สแกน
              </div>
              <div className="space-y-1 max-h-32 overflow-auto">
                {documents.map((doc) => (
                  <label
                    key={doc.id}
                    className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDocIds.includes(doc.id)}
                      onChange={() => toggleDoc(doc.id)}
                    />
                    <span className="truncate font-medium text-slate-700">
                      {doc.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="font-semibold text-slate-800">
                2. ฟิลด์ที่ต้องการดึงข้อมูล ({fields.length} ฟิลด์)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {fields.map((f) => (
                  <span
                    key={f.id}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 font-medium text-violet-800"
                  >
                    {f.name}
                    <button
                      type="button"
                      onClick={() =>
                        setFields((prev) => prev.filter((x) => x.id !== f.id))
                      }
                      className="text-violet-400 hover:text-violet-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder="ชื่อฟิลด์ เช่น PO Ref"
                  className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  value={newFieldKeywords}
                  onChange={(e) => setNewFieldKeywords(e.target.value)}
                  placeholder="คำค้น เช่น po ref, tax id"
                  className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomField}
                  className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 font-medium text-white hover:bg-slate-700"
                >
                  <Plus className="w-3 h-3" /> เพิ่ม
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-violet-900">
                {isAdmin
                  ? `AI Engine: ${AI_PROVIDER_PRESETS[aiConfig.provider].label}`
                  : "ระบบดึงข้อมูลอัจฉริยะพร้อมทำงาน"}
              </span>
              {isAdmin && aiConfig.provider !== "local-heuristic" && (
                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-violet-800 border border-violet-200">
                  {aiConfig.model}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  className="inline-flex items-center gap-1 rounded border border-violet-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100"
                >
                  <Settings2 className="w-3 h-3" />
                  <span>ตั้งค่า AI</span>
                </button>
              )}
              <button
                type="button"
                disabled={runningAi}
                onClick={handleRun}
                className="inline-flex items-center gap-1.5 rounded bg-violet-600 px-4 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {runningAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{runningAi ? "กำลังดึงข้อมูล..." : "ดึงข้อมูลจากชุดเอกสาร"}</span>
              </button>
            </div>
          </div>

          {aiError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              {aiError}
            </div>
          )}

          {rows && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-violet-50 text-violet-900">
                  <tr>
                    <th className="border-b border-slate-200 px-2.5 py-2 text-left">
                      Document
                    </th>
                    {fields.map((f) => (
                      <th
                        key={f.id}
                        className="border-b border-slate-200 px-2.5 py-2 text-left whitespace-nowrap"
                      >
                        {f.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.documentId} className="border-b border-slate-100">
                      <td className="px-2.5 py-2 font-medium text-slate-800 whitespace-nowrap">
                        {row.documentName}
                      </td>
                      {fields.map((f) => {
                        const val = row.values[f.id];
                        return (
                          <td
                            key={f.id}
                            className="px-2.5 py-2 font-mono text-slate-700 whitespace-nowrap"
                          >
                            {val?.text ? (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-800">
                                {val.text}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ปิด
          </button>
          <button
            type="button"
            disabled={!rows || rows.length === 0}
            onClick={() => {
              if (rows) {
                onApplyExtraction(fields, rows);
                onClose();
              }
            }}
            className="rounded bg-[#217346] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#185C37] disabled:opacity-40"
          >
            สร้างชีต DocuMine_Extract พร้อมลิงก์ Snip ทุกเซลล์
          </button>
        </div>
      </div>
    </div>
  );
}
