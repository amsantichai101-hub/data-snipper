"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  Eye,
  FileScan,
  FileText,
  FileUp,
  Loader2,
  Search,
  Settings2,
  Trash2,
  ZoomIn,
  ZoomOut,
  Check,
  X,
} from "lucide-react";
import {
  AuditDocument,
  DocumentTextToken,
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
import {
  cropRegionFromDataUrl,
  parseDelimitedTextToTable,
} from "@/lib/image-crop";
import {
  runBrowserOcrOnImage,
  scanFullPageTokensWithBrowserOcr,
} from "@/lib/browser-ocr";
import { OpenThaiOcrConfig } from "@/lib/ai-config";
import { parseLocaleNumber } from "@/lib/formula";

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
  ocrConfig: OpenThaiOcrConfig;
  isAdmin: boolean;
  onOpenOcrSettings: () => void;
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
  onUpdatePageTokens: (
    documentId: string,
    pageIndex: number,
    tokens: DocumentTextToken[]
  ) => void;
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
  ocrConfig,
  isAdmin,
  onOpenOcrSettings,
  onCreateSnipFromRect,
  onApplyTableSnip,
  onSelectSnipFromDocument,
  onDeleteSnip,
  onUpdateSnipNote,
  onUpdatePageTokens,
}: DocumentViewerProps) {
  const [zoom, setZoom] = useState(0.68);
  const [showOcrBoxes, setShowOcrBoxes] = useState(false);
  const [forceManualCrop, setForceManualCrop] = useState(false);
  const [hoveredTokenId, setHoveredTokenId] = useState<string | null>(null);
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
    cropImageUrl?: string;
    noTextLayer: boolean;
  } | null>(null);

  const [pendingTable, setPendingTable] = useState<{
    rect: NormalizedRect;
    result: TableExtractionResult;
    cropImageUrl?: string;
    manualRawText?: string;
    noTextLayer: boolean;
  } | null>(null);

  const [runningOcr, setRunningOcr] = useState(false);
  const [ocrProgressText, setOcrProgressText] = useState<string>("");
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [scanningFullPage, setScanningFullPage] = useState(false);

  const pageStageRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) ?? documents[0],
    [documents, activeDocumentId]
  );

  const activePage =
    activeDoc?.pages[activePageIndex] ?? activeDoc?.pages[0] ?? null;

  const pageHasNoTextLayer = (activePage?.tokens.length ?? 0) === 0;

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

  const runOpenThaiOcrOnCrop = async (
    cropUrl: string,
    task: "text" | "table",
    preferVision = false
  ): Promise<string | null> => {
    setRunningOcr(true);
    setOcrError(null);
    setOcrProgressText("กำลังอ่านข้อความ...");
    try {
      // 1. Try external OpenThai OCR / Vision server first if configured
      if (ocrConfig.enabled && ocrConfig.endpointUrl?.trim()) {
        try {
          const effectiveConfig = preferVision
            ? { ...ocrConfig, mode: "openai-vision" as const }
            : ocrConfig;
          const res = await fetch("/api/ocr", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "ocr",
              config: effectiveConfig,
              imageDataUrl: cropUrl,
              task,
            }),
          });
          const json = (await res.json()) as {
            ok?: boolean;
            text?: string;
            error?: string;
          };
          if (json.ok && json.text && json.text.trim()) {
            return json.text.trim();
          }
        } catch {
          // External server unreachable — seamlessly fall back to built-in browser OCR below
        }
      }

      // 2. Built-in Real Browser OCR fallback (Thai + English) — works 100% out of the box!
      setOcrProgressText("กำลังวิเคราะห์ภาพ (ไทย/อังกฤษ)...");
      const localRes = await runBrowserOcrOnImage(cropUrl, "tha+eng", (p) => {
        setOcrProgressText(`กำลังอ่านข้อความ... ${p.progress}%`);
      });

      if (!localRes.text) {
        setOcrError("ไม่พบข้อความที่ชัดเจนในกรอบที่เลือก สามารถพิมพ์แก้ไขเองได้ทันที");
        return "";
      }
      return localRes.text;
    } catch (err) {
      setOcrError(
        isAdmin
          ? err instanceof Error
            ? err.message
            : "อ่านข้อความไม่สำเร็จ"
          : "ไม่สามารถอ่านภาพอัตโนมัติได้ กรุณาพิมพ์ค่าเอง"
      );
      return null;
    } finally {
      setRunningOcr(false);
      setOcrProgressText("");
    }
  };

  const handleScanFullPage = async () => {
    if (!activeDoc || !activePage || !activePage.imageDataUrl) return;
    setScanningFullPage(true);
    setOcrProgressText("กำลังสแกนข้อความทั้งหน้า...");
    try {
      const tokens = await scanFullPageTokensWithBrowserOcr(
        activePage.imageDataUrl,
        activeDoc.id,
        activePage.pageIndex,
        (p) => setOcrProgressText(`กำลังสแกนทั้งหน้า... ${p.progress}%`)
      );
      if (tokens.length > 0) {
        onUpdatePageTokens(activeDoc.id, activePage.pageIndex, tokens);
      }
    } finally {
      setScanningFullPage(false);
      setOcrProgressText("");
    }
  };

  const dragRef = useRef<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeSnipTool || e.button !== 0 || !activePage) return;
    e.preventDefault();
    const pt = getRelativePoint(e.clientX, e.clientY);
    const next = { startX: pt.x, startY: pt.y, currX: pt.x, currY: pt.y };
    dragRef.current = next;
    setDragState(next);

    const onWindowMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const p = getRelativePoint(ev.clientX, ev.clientY);
      const updated = { ...dragRef.current, currX: p.x, currY: p.y };
      dragRef.current = updated;
      setDragState(updated);
    };

    const onWindowUp = () => {
      window.removeEventListener("mousemove", onWindowMove);
      window.removeEventListener("mouseup", onWindowUp);
      const finalDrag = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (!finalDrag || !activeSnipTool || !activePage) return;

      const rect = normalizeRect(
        finalDrag.startX,
        finalDrag.startY,
        finalDrag.currX,
        finalDrag.currY
      );

      if (rect.width < 0.008 && rect.height < 0.008) {
        const hitToken = activePage.tokens.find(
          (t) =>
            finalDrag.currX >= t.rect.x - 0.006 &&
            finalDrag.currX <= t.rect.x + t.rect.width + 0.006 &&
            finalDrag.currY >= t.rect.y - 0.006 &&
            finalDrag.currY <= t.rect.y + t.rect.height + 0.006
        );
        if (hitToken && activeSnipTool !== "table" && !forceManualCrop) {
          void finalizeSelectionRect(hitToken.rect);
        }
        return;
      }

      void finalizeSelectionRect(rect);
    };

    window.addEventListener("mousemove", onWindowMove);
    window.addEventListener("mouseup", onWindowUp);
  };

  const handleStageMouseMove = () => {
    // Handled via window mousemove listener during drag so releasing outside page never gets stuck
  };

  const handleStageMouseUp = () => {
    // Handled via window mouseup listener during drag
  };

  const finalizeSelectionRect = async (rect: NormalizedRect) => {
    if (!activeSnipTool || !activeDoc || !activePage) return;
    setOcrError(null);

    const cropPreview = activePage.imageDataUrl
      ? await cropRegionFromDataUrl(activePage.imageDataUrl, rect).catch(
          () => undefined
        )
      : undefined;

    // TABLE SNIP
    if (activeSnipTool === "table") {
      const result = forceManualCrop
        ? { rows: [], columnBreaks: [] }
        : extractTableInRect(activePage, rect);

      if (result.rows.length > 0) {
        setPendingTable({
          rect,
          result,
          cropImageUrl: cropPreview,
          noTextLayer: false,
        });
        return;
      }

      // No text layer or manual crop table -> open Manual Crop + OpenThai OCR Table dialog!
      setPendingTable({
        rect,
        result: { rows: [], columnBreaks: [] },
        cropImageUrl: cropPreview,
        manualRawText: "",
        noTextLayer: true,
      });

      if (cropPreview) {
        const text = await runOpenThaiOcrOnCrop(cropPreview, "table");
        if (text) {
          setPendingTable((prev) =>
            prev
              ? {
                  ...prev,
                  manualRawText: text,
                  result: parseDelimitedTextToTable(text, prev.rect),
                }
              : null
          );
        }
      }
      return;
    }

    // TEXT / SUM / VALIDATION / EXCEPTION SNIP
    const extracted = forceManualCrop
      ? { text: "", tokens: [], numericValue: null, tightRect: rect }
      : extractTextInRect(activePage, rect, 0.2);

    // No text layer OR empty region OR forceManualCrop -> Freehand Crop + OpenThai OCR modal!
    if (!extracted.text) {
      setPendingManualText({
        type: activeSnipTool,
        rect,
        text: "",
        note:
          activeSnipTool === "exception"
            ? "Discrepancy noted on source document"
            : "",
        cropImageUrl: cropPreview,
        noTextLayer: true,
      });

      if (cropPreview) {
        const ocrText = await runOpenThaiOcrOnCrop(cropPreview, "text");
        if (ocrText !== null) {
          setPendingManualText((prev) =>
            prev ? { ...prev, text: ocrText } : null
          );
        }
      }
      return;
    }

    if (activeSnipTool === "exception") {
      setPendingManualText({
        type: "exception",
        rect: extracted.tightRect,
        text: extracted.text,
        note: "Amount/detail differs from workpaper",
        cropImageUrl: cropPreview,
        noTextLayer: false,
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

  const activeDragRect = dragState
    ? normalizeRect(
        dragState.startX,
        dragState.startY,
        dragState.currX,
        dragState.currY
      )
    : null;

  const pageWidthPx = activePage ? Math.round(activePage.width * zoom) : 540;
  const pageHeightPx = activePage ? Math.round(activePage.height * zoom) : 764;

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
          const isImageOnly = (doc.pages[0]?.tokens.length ?? 0) === 0;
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
              {isImageOnly ? (
                <FileScan
                  className={`w-3.5 h-3.5 ${
                    isActive ? "text-cyan-700" : "text-cyan-600/70"
                  }`}
                />
              ) : (
                <FileText
                  className={`w-3.5 h-3.5 ${
                    isActive ? "text-[#217346]" : "text-slate-400"
                  }`}
                />
              )}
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

          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))
            }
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
            onClick={() =>
              setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 100) / 100))
            }
            className="rounded border border-slate-200 p-1 hover:bg-slate-100"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา..."
              className="h-6 w-28 rounded border border-slate-200 pl-6 pr-2 text-[11px] focus:border-[#217346] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setForceManualCrop((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
              forceManualCrop || pageHasNoTextLayer
                ? "bg-cyan-50 border-cyan-500 text-cyan-800"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
            title="โหมดลากครอบภาพเอง สำหรับเอกสารภาพสแกน ลายมือ หรือตราประทับ"
          >
            <Crop className="w-3 h-3" />
            <span>ลากครอบภาพ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOcrBoxes((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
              showOcrBoxes
                ? "bg-blue-50 border-blue-400 text-blue-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
            title="แสดงกรอบข้อความ OCR ที่มีในเอกสาร"
          >
            <Eye className="w-3 h-3" />
            <span>Text Layer</span>
          </button>
        </div>
      </div>

      {/* Clean Scan Mode Info Strip (zero internal engine/model names for regular users) */}
      {(pageHasNoTextLayer || forceManualCrop) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-200 bg-cyan-50 px-3 py-1 text-[11px] text-cyan-950">
          <div className="flex items-center gap-1.5">
            <FileScan className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
            <span>
              {pageHasNoTextLayer
                ? "เอกสารภาพสแกน — เลือก Snip (1-5) แล้วลากครอบจุดที่ต้องการเพื่อดึงข้อมูลลงเซลล์"
                : "เปิดโหมดลากครอบภาพเอง — เลือก Snip (1-5) แล้วลากครอบพื้นที่ที่ต้องการบนเอกสาร"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {pageHasNoTextLayer && activePage?.imageDataUrl && (
              <button
                type="button"
                disabled={scanningFullPage}
                onClick={handleScanFullPage}
                className="inline-flex items-center gap-1 rounded bg-cyan-700 px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
              >
                {scanningFullPage ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <FileScan className="w-3 h-3" />
                )}
                <span>
                  {scanningFullPage
                    ? ocrProgressText || "กำลังสแกน..."
                    : "สแกนข้อความทั้งหน้า (Auto-OCR)"}
                </span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenOcrSettings}
                className="inline-flex items-center gap-1 rounded bg-white border border-cyan-300 px-2 py-0.5 text-[10px] font-semibold text-cyan-800 hover:bg-cyan-100"
              >
                <Settings2 className="w-3 h-3" />
                <span>ตั้งค่า OCR</span>
              </button>
            )}
          </div>
        </div>
      )}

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
            {activePage.imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activePage.imageDataUrl}
                alt={activeDoc.name}
                draggable={false}
                className="pointer-events-none h-full w-full object-contain"
              />
            ) : (
              <div className="pointer-events-none absolute inset-0">
                <div
                  style={{ backgroundColor: activePage.accentColor ?? "#1D4ED8" }}
                  className="absolute left-0 top-0 h-2.5 w-full"
                />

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

            {/* Interactive Hover-to-Click Snip Layer (1-click friendly highlighting on any recognized word/number) */}
            {activeSnipTool &&
              activeSnipTool !== "table" &&
              !forceManualCrop &&
              !dragState &&
              activePage.tokens.map((tok) => {
                const isHovered = hoveredTokenId === tok.id;
                const meta = SNIP_META[activeSnipTool];
                return (
                  <div
                    key={`hit-${tok.id}`}
                    onMouseEnter={() => setHoveredTokenId(tok.id)}
                    onMouseLeave={() =>
                      setHoveredTokenId((prev) => (prev === tok.id ? null : prev))
                    }
                    style={{
                      left: `calc(${tok.rect.x * 100}% - 2px)`,
                      top: `calc(${tok.rect.y * 100}% - 1px)`,
                      width: `calc(${tok.rect.width * 100}% + 4px)`,
                      height: `calc(${tok.rect.height * 100}% + 2px)`,
                      backgroundColor: isHovered ? meta.bgSoft : "transparent",
                      border: isHovered
                        ? `1.5px dashed ${meta.color}`
                        : "1px solid transparent",
                    }}
                    className="absolute z-10 rounded-[3px] transition-colors cursor-pointer"
                  >
                    {isHovered && (
                      <span
                        style={{ backgroundColor: meta.color }}
                        className="pointer-events-none absolute -top-5 left-0 z-30 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-md whitespace-nowrap"
                      >
                        คลิกเพื่อดึงลง {selectedCell}
                      </span>
                    )}
                  </div>
                );
              })}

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
                    {snip.regions.length > 1 && <span>#{regionIndex + 1}</span>}
                  </span>
                </button>
              );
            })}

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

        {/* TABLE SNIP PREVIEW / MANUAL CROP TABLE + OPENTHAI OCR MODAL */}
        {pendingTable && activeDoc && activePage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
            <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between bg-teal-700 px-4 py-2.5 text-white">
                <div className="text-sm font-semibold">
                  Table Snip → วางลงตั้งแต่เซลล์ {selectedCell}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingTable(null)}
                  className="rounded p-1 hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-4 space-y-3 text-xs">
                {pendingTable.cropImageUrl && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        ภาพตารางที่ลากครอบเอง
                      </span>
                      <button
                        type="button"
                        disabled={runningOcr}
                        onClick={async () => {
                          if (!pendingTable.cropImageUrl) return;
                          const text = await runOpenThaiOcrOnCrop(
                            pendingTable.cropImageUrl,
                            "table"
                          );
                          if (text !== null) {
                            setPendingTable((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    manualRawText: text,
                                    result: parseDelimitedTextToTable(
                                      text,
                                      prev.rect
                                    ),
                                  }
                                : null
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded bg-cyan-700 px-2.5 py-1 font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
                      >
                        {runningOcr ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileScan className="w-3.5 h-3.5" />
                        )}
                        <span>อ่านตารางอัตโนมัติ</span>
                      </button>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingTable.cropImageUrl}
                      alt="Cropped table preview"
                      className="max-h-40 w-auto mx-auto rounded border border-slate-200 bg-white shadow-sm"
                    />
                    {ocrError && (
                      <div className="flex items-center justify-between rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 border border-rose-200">
                        <span>{ocrError}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={onOpenOcrSettings}
                            className="underline font-semibold ml-2 whitespace-nowrap"
                          >
                            ตั้งค่า
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {pendingTable.noTextLayer && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      วางหรือแก้ไขข้อมูลตาราง (คั่นคอลัมน์ด้วย <code>|</code> หรือ Tab หรือเว้นวรรค 2 ช่อง)
                    </label>
                    <textarea
                      rows={4}
                      value={pendingTable.manualRawText ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setPendingTable((prev) =>
                          prev
                            ? {
                                ...prev,
                                manualRawText: raw,
                                result: parseDelimitedTextToTable(raw, prev.rect),
                              }
                            : null
                        );
                      }}
                      placeholder={"รายการสินค้า | จำนวน | จำนวนเงิน\nกระดาษ A4 Double A | 10 | 5,500.00\nหมึกพิมพ์เลเซอร์ HP 76A | 1 | 2,350.47"}
                      className="w-full rounded border border-slate-300 p-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                )}

                {pendingTable.result.rows.length > 0 && (
                  <div className="overflow-auto rounded border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <tbody>
                        {pendingTable.result.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? "bg-teal-50 font-semibold"
                                : "even:bg-slate-50"
                            }
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="border border-slate-200 px-2 py-1.5 text-slate-800"
                              >
                                {cell.text || (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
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
                  disabled={pendingTable.result.rows.length === 0}
                  onClick={() => {
                    onApplyTableSnip(
                      activeDoc.id,
                      activePage.pageIndex,
                      pendingTable.result
                    );
                    setPendingTable(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
                >
                  <Check className="w-3.5 h-3.5" />
                  วางตารางลง Excel ({pendingTable.result.rows.length} แถว)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FREEHAND CROP / NO-TEXT-LAYER + OPENTHAI OCR 2.1.4 POPOVER */}
        {pendingManualText && activeDoc && activePage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
            <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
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
                {/* Cropped Image Preview + OpenThai OCR 2.1.4 Action */}
                {pendingManualText.cropImageUrl && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">
                        ภาพพื้นที่ที่เลือก
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={runningOcr}
                          onClick={async () => {
                            if (!pendingManualText.cropImageUrl) return;
                            const ocrText = await runOpenThaiOcrOnCrop(
                              pendingManualText.cropImageUrl,
                              "text",
                              false
                            );
                            if (ocrText !== null) {
                              setPendingManualText((prev) =>
                                prev ? { ...prev, text: ocrText } : null
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded bg-cyan-700 px-2.5 py-1 font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
                        >
                          {runningOcr ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileScan className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {runningOcr
                              ? ocrProgressText || "กำลังอ่าน..."
                              : "อ่านข้อความอัตโนมัติ"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={runningOcr}
                          onClick={async () => {
                            if (!pendingManualText.cropImageUrl) return;
                            const ocrText = await runOpenThaiOcrOnCrop(
                              pendingManualText.cropImageUrl,
                              "text",
                              true
                            );
                            if (ocrText !== null) {
                              setPendingManualText((prev) =>
                                prev ? { ...prev, text: ocrText } : null
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-violet-300 bg-violet-50 px-2 py-1 font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50"
                          title="เหมาะสำหรับลายมือเขียนหรือเอกสารหลายภาษา"
                        >
                          <span>อ่านลายมือ / หลายภาษา</span>
                        </button>
                      </div>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingManualText.cropImageUrl}
                      alt="Cropped snip preview"
                      className="max-h-32 w-auto mx-auto rounded border border-slate-200 bg-white shadow-sm"
                    />
                    {ocrError && (
                      <div className="flex items-center justify-between rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 border border-rose-200">
                        <span className="truncate">{ocrError}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={onOpenOcrSettings}
                            className="underline font-semibold ml-2 whitespace-nowrap"
                          >
                            ตั้งค่า
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ข้อความ / ตัวเลขที่จะลงในเซลล์ {selectedCell} (พิมพ์เองหรือแก้ผลจาก OCR ได้)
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
                    placeholder="เช่น 8,400.00 หรือ REC-2026-089"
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
                    const numVal = parseLocaleNumber(pendingManualText.text);
                    onCreateSnipFromRect(
                      pendingManualText.type,
                      activeDoc.id,
                      activePage.pageIndex,
                      pendingManualText.rect,
                      pendingManualText.text.trim() ||
                        (pendingManualText.type === "exception"
                          ? "Exception"
                          : "Verified"),
                      numVal,
                      pendingManualText.note
                    );
                    setPendingManualText(null);
                  }}
                  style={{ backgroundColor: SNIP_META[pendingManualText.type].color }}
                  className="rounded px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  บันทึก Snip ลงเซลล์ {selectedCell}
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
              className="h-6 w-44 rounded border border-slate-200 px-2 text-[11px] focus:border-[#217346] focus:outline-none"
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
