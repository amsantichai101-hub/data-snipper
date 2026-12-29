"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  FileUp,
  Search,
  Trash2,
  ZoomIn,
  ZoomOut,
  Check,
  X,
} from "lucide-react";
import {
  AuditDocument,
  NormalizedRect,
  SNIP_META,
  SnipLink,
  SnipType,
} from "@/types/datasnipper";
import {
  extractTableInRect,
  extractTextInRect,
  normalizeRect,
  TableExtractionResult,
} from "@/lib/snip-engine";

interface DocumentViewerProps {
  documents: AuditDocument[];
  activeDocumentId: string;
  activePageIndex: number;
  onSelectDocument: (docId: string, pageIndex?: number) => void;
  onChangePage: (pageIndex: number) => void;
  onImportDocuments: (files: FileList) => void;
  activeSnipTool: SnipType | null;
  selectedCell: string;
  snips: SnipLink[];
  activeSnipId: string | null;
  onCreateSnipFromRect: (
    type: SnipType,
    documentId: string,
    pageIndex: number,
    rect: NormalizedRect,
    extractedText: string,
    numericValue: number | null,
    note?: string
  ) => void;
  onApplyTableSnip: (
    documentId: string,
    pageIndex: number,
    table: TableExtractionResult
  ) => void;
  onSelectSnipFromDocument: (snip: SnipLink) => void;
  onDeleteSnip: (snipId: string) => void;
  onUpdateSnipNote: (snipId: string, note: string) => void;
}

export function DocumentViewer({
  documents,
  activeDocumentId,
  activePageIndex,
  onSelectDocument,
  onChangePage,
  onImportDocuments,
  activeSnipTool,
  selectedCell,
  snips,
  activeSnipId,
  onCreateSnipFromRect,
  onApplyTableSnip,
  onSelectSnipFromDocument,
  onDeleteSnip,
  onUpdateSnipNote,
}: DocumentViewerProps) {
  const [zoom, setZoom] = useState(0.68);
  const [showOcrBoxes, setShowOcrBoxes] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dragState, setDragState] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);

  const [pendingManualText, setPendingManualText] = useState<{
    type: SnipType;
    rect: NormalizedRect;
    text: string;
    note: string;
  } | null>(null);

  const [pendingTable, setPendingTable] = useState<{
    rect: NormalizedRect;
    result: TableExtractionResult;
  } | null>(null);

  const pageStageRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) ?? documents[0],
    [documents, activeDocumentId]
  );

  const activePage =
    activeDoc?.pages[activePageIndex] ?? activeDoc?.pages[0] ?? null;

  const pageSnipRegions = useMemo(() => {
    if (!activeDoc) return [];
    const list: Array<{
      snip: SnipLink;
      regionIndex: number;
      rect: NormalizedRect;
    }> = [];
    for (const snip of snips) {
      snip.regions.forEach((reg, idx) => {
        if (
          reg.documentId === activeDoc.id &&
          reg.pageIndex === activePageIndex
        ) {
          list.push({ snip, regionIndex: idx, rect: reg.rect });
        }
      });
    }
    return list;
  }, [snips, activeDoc, activePageIndex]);

  const docSnipCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const snip of snips) {
      const seen = new Set<string>();
      for (const r of snip.regions) {
        seen.add(r.documentId);
      }
      seen.forEach((id) => map.set(id, (map.get(id) ?? 0) + 1));
    }
    return map;
  }, [snips]);

  const focusedSnip = useMemo(
    () => snips.find((s) => s.id === activeSnipId) ?? null,
    [snips, activeSnipId]
  );

  // Auto-scroll to focused snip region when activeSnipId changes
  useEffect(() => {
    if (!activeSnipId || !scrollWrapRef.current) return;
    const el = scrollWrapRef.current.querySelector(
      `[data-snip-id="${activeSnipId}"]`
    ) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    }
  }, [activeSnipId, activeDocumentId, activePageIndex]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activePage) return new Set<string>();
    return new Set(
      activePage.tokens
        .filter((t) => t.text.toLowerCase().includes(q))
        .map((t) => t.id)
    );
  }, [searchQuery, activePage]);

  const getRelativePoint = (clientX: number, clientY: number) => {
    const el = pageStageRef.current;
    if (!el) return { x: 0, y: 0 };
    const box = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (clientY - box.top) / box.height)),
    };
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeSnipTool || e.button !== 0 || !activePage) return;
    e.preventDefault();
    const pt = getRelativePoint(e.clientX, e.clientY);
    setDragState({ startX: pt.x, startY: pt.y, currX: pt.x, currY: pt.y });
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const pt = getRelativePoint(e.clientX, e.clientY);
    setDragState((prev) => (prev ? { ...prev, currX: pt.x, currY: pt.y } : null));
  };

  const finalizeSelectionRect = (rect: NormalizedRect) => {
    if (!activeSnipTool || !activeDoc || !activePage) return;

    if (activeSnipTool === "table") {
      const result = extractTableInRect(activePage, rect);
      if (result.rows.length > 0) {
        setPendingTable({ rect, result });
      }
      return;
    }

    const extracted = extractTextInRect(activePage, rect, 0.2);

    // If image/scanned doc has no embedded text tokens, or user chose Exception Snip, let user review/enter value or note cleanly
    if (!extracted.text) {
      setPendingManualText({
        type: activeSnipTool,
        rect,
        text: "",
        note: activeSnipTool === "exception" ? "Discrepancy noted on source document" : "",
      });
      return;
    }

    if (activeSnipTool === "exception") {
      setPendingManualText({
        type: "exception",
        rect: extracted.tightRect,
        text: extracted.text,
        note: "Amount/detail differs from workpaper",
      });
      return;
    }

    onCreateSnipFromRect(
      activeSnipTool,
      activeDoc.id,
      activePage.pageIndex,
      extracted.tightRect,
      extracted.text,
      extracted.numericValue
    );
  };

  const handleStageMouseUp = () => {
    if (!dragState || !activeSnipTool || !activePage) {
      setDragState(null);
      return;
    }

    const rect = normalizeRect(
      dragState.startX,
      dragState.startY,
      dragState.currX,
      dragState.currY
    );
    setDragState(null);

    // Tiny click (< 0.008) -> click-to-snip nearest token under cursor!
    if (rect.width < 0.008 && rect.height < 0.008) {
      const hitToken = activePage.tokens.find(
        (t) =>
          dragState.currX >= t.rect.x - 0.006 &&
          dragState.currX <= t.rect.x + t.rect.width + 0.006 &&
          dragState.currY >= t.rect.y - 0.006 &&
          dragState.currY <= t.rect.y + t.rect.height + 0.006
      );
      if (hitToken && activeSnipTool !== "table") {
        finalizeSelectionRect(hitToken.rect);
      }
      return;
    }

    finalizeSelectionRect(rect);
  };

  const activeDragRect = dragState
    ? normalizeRect(
        dragState.startX,
        dragState.startY,
        dragState.currX,
        dragState.currY
      )
    : null;

  const pageWidthPx = activePage ? Math.round(activePage.width * zoom) : 730;
  const pageHeightPx = activePage ? Math.round(activePage.height * zoom) : 1030;

  return (
    <div className="flex h-full flex-col bg-[#E9ECEF] min-w-0">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        accept=".pdf,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportDocuments(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* Document Tabs Strip */}
      <div className="flex items-center gap-1 border-b border-[#D4D4D4] bg-[#F8F9FA] px-2 py-1 overflow-x-auto">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc?.id;
          const count = docSnipCountMap.get(doc.id) ?? 0;
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => onSelectDocument(doc.id, 0)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition border ${
                isActive
                  ? "bg-white border-slate-300 text-slate-900 shadow-sm"
                  : "border-transparent text-slate-600 hover:bg-white/70"
              }`}
            >
              <FileText
                className={`w-3.5 h-3.5 ${
                  isActive ? "text-[#217346]" : "text-slate-400"
                }`}
              />
              <span className="max-w-[165px] truncate">{doc.name}</span>
              {count > 0 && (
                <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] font-bold text-emerald-800">
                  {count}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          className="ml-auto shrink-0 inline-flex items-center gap-1 rounded border border-dashed border-slate-400 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-[#217346] hover:text-[#217346]"
          title="อัปโหลดไฟล์ PDF หรือรูปภาพใบเสร็จ/ใบแจ้งหนี้"
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>+ PDF / Image</span>
        </button>
      </div>

      {/* Viewer Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D4D4] bg-white px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          {/* Pagination */}
          <button
            type="button"
            disabled={!activeDoc || activePageIndex <= 0}
            onClick={() => onChangePage(activePageIndex - 1)}
            className="rounded border border-slate-200 p-1 hover:bg-slate-100 disabled:opacity-40"
            title="หน้าก่อนหน้า"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] text-slate-700 px-1">
            Page {activePageIndex + 1} / {activeDoc?.pages.length ?? 1}
          </span>
          <button
            type="button"
            disabled={
              !activeDoc || activePageIndex >= activeDoc.pages.length - 1
            }
            onClick={() => onChangePage(activePageIndex + 1)}
            className="rounded border border-slate-200 p-1 hover:bg-slate-100 disabled:opacity-40"
            title="หน้าถัดไป"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <div className="mx-1 h-4 w-[1px] bg-slate-200" />

          {/* Zoom */}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Math.round((z - 0.1) * 100) / 100))}
            className="rounded border border-slate-200 p-1 hover:bg-slate-100"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 100) / 100))}
            className="rounded border border-slate-200 p-1 hover:bg-slate-100"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Search in document */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาในเอกสาร..."
              className="h-6 w-36 rounded border border-slate-200 pl-6 pr-2 text-[11px] focus:border-[#217346] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowOcrBoxes((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
              showOcrBoxes
                ? "bg-blue-50 border-blue-400 text-blue-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
            title="แสดงกรอบข้อความ OCR ที่สามารถคลิกหรือลาก Snip ได้"
          >
            <Eye className="w-3 h-3" />
            <span>OCR Layer</span>
          </button>
        </div>
      </div>

      {/* Scrollable Page Stage */}
      <div
        ref={scrollWrapRef}
        className="relative flex-1 overflow-auto p-4"
      >
        {activePage && activeDoc ? (
          <div
            ref={pageStageRef}
            onMouseDown={handleStageMouseDown}
            onMouseMove={handleStageMouseMove}
            onMouseUp={handleStageMouseUp}
            style={{
              width: pageWidthPx,
              height: pageHeightPx,
              cursor: activeSnipTool ? "crosshair" : "default",
            }}
            className="relative mx-auto shrink-0 bg-white shadow-lg border border-slate-300 select-none overflow-hidden"
          >
            {/* Case A: Uploaded PDF or Image rendered backdrop */}
            {activePage.imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activePage.imageDataUrl}
                alt={activeDoc.name}
                draggable={false}
                className="pointer-events-none h-full w-full object-contain"
              />
            ) : (
              /* Case B: Built-in Crisp Vector Audit Document */
              <div className="pointer-events-none absolute inset-0">
                {/* Top accent ribbon */}
                <div
                  style={{ backgroundColor: activePage.accentColor ?? "#1D4ED8" }}
                  className="absolute left-0 top-0 h-2.5 w-full"
                />

                {/* Structural boxes */}
                {activePage.boxes?.map((box, idx) => (
                  <div
                    key={idx}
                    style={{
                      left: `${box.rect.x * 100}%`,
                      top: `${box.rect.y * 100}%`,
                      width: `${box.rect.width * 100}%`,
                      height: `${box.rect.height * 100}%`,
                      backgroundColor: box.fill,
                      border: box.stroke ? `1px solid ${box.stroke}` : undefined,
                      borderRadius: box.radius ?? 0,
                    }}
                    className="absolute"
                  />
                ))}

                {/* Divider lines */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  {activePage.lines?.map((ln, idx) => (
                    <line
                      key={idx}
                      x1={ln.x1 * 100}
                      y1={ln.y1 * 100}
                      x2={ln.x2 * 100}
                      y2={ln.y2 * 100}
                      stroke={ln.color ?? "#CBD5E1"}
                      strokeWidth={(ln.strokeWidth ?? 1) * 0.14}
                    />
                  ))}
                </svg>

                {/* Positioned vector text tokens */}
                {activePage.tokens.map((tok) => {
                  const fontSize =
                    tok.role === "title"
                      ? 16.5 * zoom
                      : tok.role === "total"
                      ? 14 * zoom
                      : tok.role === "header"
                      ? 11.5 * zoom
                      : tok.role === "note"
                      ? 10.5 * zoom
                      : 11.5 * zoom;

                  const fontWeight =
                    tok.role === "title" ||
                    tok.role === "header" ||
                    tok.role === "total"
                      ? 700
                      : tok.role === "label"
                      ? 600
                      : 400;

                  const color =
                    tok.role === "title"
                      ? activePage.accentColor ?? "#0F172A"
                      : tok.role === "total"
                      ? "#0F172A"
                      : tok.role === "label"
                      ? "#475569"
                      : tok.role === "note"
                      ? "#64748B"
                      : "#1E293B";

                  const isSearchHit = searchMatches.has(tok.id);

                  return (
                    <div
                      key={tok.id}
                      style={{
                        left: `${tok.rect.x * 100}%`,
                        top: `${tok.rect.y * 100}%`,
                        width: `${tok.rect.width * 100}%`,
                        height: `${tok.rect.height * 100}%`,
                        fontSize,
                        fontWeight,
                        color,
                        backgroundColor: isSearchHit
                          ? "rgba(250, 204, 21, 0.55)"
                          : undefined,
                      }}
                      className="absolute flex items-center leading-tight whitespace-nowrap overflow-visible"
                    >
                      {tok.text}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Optional OCR Layer Overlay (works on both sample docs & real uploaded PDFs) */}
            {(showOcrBoxes || (activePage.imageDataUrl && searchMatches.size > 0)) &&
              activePage.tokens.map((tok) => {
                const isHit = searchMatches.has(tok.id);
                if (!showOcrBoxes && !isHit) return null;
                return (
                  <div
                    key={`ocr-${tok.id}`}
                    style={{
                      left: `${tok.rect.x * 100}%`,
                      top: `${tok.rect.y * 100}%`,
                      width: `${tok.rect.width * 100}%`,
                      height: `${tok.rect.height * 100}%`,
                      backgroundColor: isHit
                        ? "rgba(250, 204, 21, 0.45)"
                        : "rgba(59, 130, 246, 0.08)",
                      border: isHit
                        ? "1.5px solid #CA8A04"
                        : "1px dashed rgba(59, 130, 246, 0.45)",
                    }}
                    className="pointer-events-none absolute rounded-[2px]"
                  />
                );
              })}

            {/* Existing Snip Highlights on this page */}
            {pageSnipRegions.map(({ snip, regionIndex, rect }) => {
              const meta = SNIP_META[snip.type];
              const isFocused = snip.id === activeSnipId;
              return (
                <button
                  key={`${snip.id}-${regionIndex}`}
                  type="button"
                  data-snip-id={snip.id}
                  onMouseDown={(e) => {
                    if (!activeSnipTool) e.stopPropagation();
                  }}
                  onClick={(e) => {
                    if (activeSnipTool) return;
                    e.stopPropagation();
                    onSelectSnipFromDocument(snip);
                  }}
                  style={{
                    left: `calc(${rect.x * 100}% - 3px)`,
                    top: `calc(${rect.y * 100}% - 2px)`,
                    width: `calc(${rect.width * 100}% + 6px)`,
                    height: `calc(${rect.height * 100}% + 4px)`,
                    backgroundColor: meta.bgSoft,
                    border: `${isFocused ? 2.5 : 1.5}px solid ${meta.color}`,
                  }}
                  className={`group absolute rounded-[3px] transition ${
                    isFocused ? "z-20 snip-pulse" : "z-10 hover:z-20"
                  }`}
                  title={`${meta.label} → ${snip.cellKey}: ${snip.regions[regionIndex]?.extractedText}`}
                >
                  <span
                    style={{ backgroundColor: meta.color }}
                    className="absolute -top-4 -left-[1px] inline-flex items-center gap-0.5 rounded-t px-1 py-[1px] font-mono text-[9px] font-bold text-white shadow-sm whitespace-nowrap"
                  >
                    <span>{meta.badgeText}</span>
                    <span>{snip.cellKey}</span>
                    {snip.regions.length > 1 && (
                      <span>#{regionIndex + 1}</span>
                    )}
                  </span>
                </button>
              );
            })}

            {/* Active Rubber-band Drag Rectangle */}
            {activeDragRect && activeSnipTool && (
              <div
                style={{
                  left: `${activeDragRect.x * 100}%`,
                  top: `${activeDragRect.y * 100}%`,
                  width: `${activeDragRect.width * 100}%`,
                  height: `${activeDragRect.height * 100}%`,
                  backgroundColor: SNIP_META[activeSnipTool].bgSoft,
                  border: `2px dashed ${SNIP_META[activeSnipTool].color}`,
                }}
                className="pointer-events-none absolute z-30 rounded-[2px]"
              />
            )}
          </div>
        ) : (
          <div className="my-auto text-center text-sm text-slate-500">
            ยังไม่มีเอกสาร กรุณาอัปโหลด PDF หรือรูปภาพ
          </div>
        )}

        {/* Table Snip Preview Popover */}
        {pendingTable && activeDoc && activePage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between bg-teal-700 px-4 py-2.5 text-white">
                <div className="text-sm font-semibold">
                  Table Snip Preview → วางลงตั้งแต่เซลล์ {selectedCell} (
                  {pendingTable.result.rows.length} แถว ×{" "}
                  {pendingTable.result.rows[0]?.length ?? 0} คอลัมน์)
                </div>
                <button
                  type="button"
                  onClick={() => setPendingTable(null)}
                  className="rounded p-1 hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-72 overflow-auto p-3">
                <table className="w-full border-collapse text-xs">
                  <tbody>
                    {pendingTable.result.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === 0 ? "bg-teal-50 font-semibold" : "even:bg-slate-50"}
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border border-slate-200 px-2 py-1.5 text-slate-800"
                          >
                            {cell.text || <span className="text-slate-300">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setPendingTable(null)}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyTableSnip(
                      activeDoc.id,
                      activePage.pageIndex,
                      pendingTable.result
                    );
                    setPendingTable(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Check className="w-3.5 h-3.5" />
                  วางตารางลง Excel พร้อมลิงก์ Snip ทุกเซลล์
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Manual / Exception Snip Confirmation Popover */}
        {pendingManualText && activeDoc && activePage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div
                style={{ backgroundColor: SNIP_META[pendingManualText.type].color }}
                className="flex items-center justify-between px-4 py-2.5 text-white"
              >
                <span className="text-sm font-semibold">
                  {SNIP_META[pendingManualText.type].label} → เซลล์ {selectedCell}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingManualText(null)}
                  className="rounded p-1 hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ข้อความ / ตัวเลขที่ดึงได้ (แก้ไขได้สำหรับรูปสแกน)
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={pendingManualText.text}
                    onChange={(e) =>
                      setPendingManualText((prev) =>
                        prev ? { ...prev, text: e.target.value } : null
                      )
                    }
                    placeholder="กรอกค่าที่ต้องการวางลง Excel..."
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-[#217346] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Auditor Note / เหตุผลประกอบ
                  </label>
                  <input
                    type="text"
                    value={pendingManualText.note}
                    onChange={(e) =>
                      setPendingManualText((prev) =>
                        prev ? { ...prev, note: e.target.value } : null
                      )
                    }
                    placeholder="หมายเหตุสำหรับผู้สอบทาน..."
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#217346] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setPendingManualText(null)}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const numVal = Number(
                      pendingManualText.text.replace(/[,฿$\s]/g, "")
                    );
                    onCreateSnipFromRect(
                      pendingManualText.type,
                      activeDoc.id,
                      activePage.pageIndex,
                      pendingManualText.rect,
                      pendingManualText.text ||
                        (pendingManualText.type === "exception"
                          ? "Exception"
                          : "Verified"),
                      !Number.isNaN(numVal) && pendingManualText.text.trim() !== ""
                        ? numVal
                        : null,
                      pendingManualText.note
                    );
                    setPendingManualText(null);
                  }}
                  style={{ backgroundColor: SNIP_META[pendingManualText.type].color }}
                  className="rounded px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  บันทึก Snip
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Active Snip Inspector */}
      {focusedSnip && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4D4D4] bg-white px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              style={{ backgroundColor: SNIP_META[focusedSnip.type].color }}
              className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
            >
              {SNIP_META[focusedSnip.type].label} · {focusedSnip.cellKey}
            </span>
            <span className="truncate font-mono text-slate-700">
              {focusedSnip.regions.map((r) => r.extractedText).join(" + ")}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={focusedSnip.note ?? ""}
              onChange={(e) => onUpdateSnipNote(focusedSnip.id, e.target.value)}
              placeholder="เพิ่ม Auditor Note..."
              className="h-6 w-48 rounded border border-slate-200 px-2 text-[11px] focus:border-[#217346] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onDeleteSnip(focusedSnip.id)}
              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
              title="ลบ Snip นี้"
            >
              <Trash2 className="w-3 h-3" />
              <span>ลบ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
