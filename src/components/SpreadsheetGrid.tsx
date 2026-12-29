"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Link2 } from "lucide-react";
import {
  AuditDocument,
  SheetData,
  SNIP_META,
  SnipLink,
  SnipType,
} from "@/types/datasnipper";
import {
  colIndexToLetter,
  evaluateCell,
  formatCellValue,
  makeCellKey,
  parseCellKey,
} from "@/lib/formula";

interface SpreadsheetGridProps {
  sheets: SheetData[];
  activeSheet: SheetData;
  selectedCell: string;
  onSelectCell: (cellKey: string) => void;
  onUpdateCellRaw: (cellKey: string, raw: string) => void;
  onSelectSheet: (sheetId: string) => void;
  onAddSheet: () => void;
  onResizeColumn: (colIndex: number, width: number) => void;
  snips: SnipLink[];
  documents: AuditDocument[];
  activeSnipId: string | null;
  activeSnipTool: SnipType | null;
  onFocusSnip: (snip: SnipLink) => void;
}

const DEFAULT_COL_WIDTH = 112;

export function SpreadsheetGrid({
  sheets,
  activeSheet,
  selectedCell,
  onSelectCell,
  onUpdateCellRaw,
  onSelectSheet,
  onAddSheet,
  onResizeColumn,
  snips,
  documents,
  activeSnipId,
  activeSnipTool,
  onFocusSnip,
}: SpreadsheetGridProps) {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [hoveredCell, setHoveredCell] = useState<{
    key: string;
    x: number;
    y: number;
  } | null>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  // Map cellKey -> primary SnipLink for current sheet
  const cellSnipMap = useMemo(() => {
    const map = new Map<string, SnipLink[]>();
    for (const s of snips) {
      if (s.sheetId !== activeSheet.id) continue;
      const list = map.get(s.cellKey) ?? [];
      list.push(s);
      map.set(s.cellKey, list);
    }
    return map;
  }, [snips, activeSheet.id]);

  const docNameMap = useMemo(
    () => new Map(documents.map((d) => [d.id, d.name])),
    [documents]
  );

  const selectedCellData = activeSheet.cells[selectedCell];
  const selectedCellRaw = selectedCellData?.raw ?? "";
  const selectedCellSnips = cellSnipMap.get(selectedCell) ?? [];

  useEffect(() => {
    if (editingCell && inlineInputRef.current) {
      inlineInputRef.current.focus();
    }
  }, [editingCell]);

  const commitEdit = () => {
    if (editingCell) {
      onUpdateCellRaw(editingCell, draftValue);
      setEditingCell(null);
    }
  };

  const startEditing = (cellKey: string, initialText?: string) => {
    setEditingCell(cellKey);
    setDraftValue(
      initialText !== undefined ? initialText : activeSheet.cells[cellKey]?.raw ?? ""
    );
  };

  const moveSelection = (dCol: number, dRow: number) => {
    const pos = parseCellKey(selectedCell);
    if (!pos) return;
    const nextCol = Math.max(0, Math.min(activeSheet.colCount - 1, pos.col + dCol));
    const nextRow = Math.max(0, Math.min(activeSheet.rowCount - 1, pos.row + dRow));
    const nextKey = makeCellKey(nextCol, nextRow);
    onSelectCell(nextKey);
    const linked = cellSnipMap.get(nextKey);
    if (linked && linked.length > 0) {
      onFocusSnip(linked[0]);
    }
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCell) return;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveSelection(1, 0);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveSelection(-1, 0);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      moveSelection(0, 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveSelection(0, -1);
    } else if (e.key === "Tab") {
      e.preventDefault();
      moveSelection(e.shiftKey ? -1 : 1, 0);
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      startEditing(selectedCell);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onUpdateCellRaw(selectedCell, "");
    } else if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      // Keep 1-5 shortcuts available if user isn't typing letters? Actually allow direct typing in cells; shortcuts work via Alt or ribbon or when doc pane focused.
      true
    ) {
      e.preventDefault();
      startEditing(selectedCell, e.key);
    }
  };

  // Column resize drag
  const handleColResizeMouseDown = (
    e: React.MouseEvent,
    colIndex: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = activeSheet.colWidths[colIndex] ?? DEFAULT_COL_WIDTH;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const next = Math.max(54, Math.min(420, startWidth + (moveEvent.clientX - startX)));
      onResizeColumn(colIndex, next);
    };
    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // Status bar summary for numeric cells in current sheet
  const sheetStats = useMemo(() => {
    let count = 0;
    let sum = 0;
    for (const key of Object.keys(activeSheet.cells)) {
      const ev = evaluateCell(key, activeSheet.cells);
      if (ev.numericValue !== null && !ev.error) {
        count++;
        sum += ev.numericValue;
      }
    }
    return { count, sum };
  }, [activeSheet.cells]);

  const hoveredSnips = hoveredCell ? cellSnipMap.get(hoveredCell.key) ?? [] : [];

  return (
    <div className="flex h-full flex-col bg-white min-w-0">
      {/* Formula Bar */}
      <div className="flex items-center gap-2 border-b border-[#D4D4D4] bg-[#F8F9FA] px-2 py-1">
        <div className="flex h-7 w-16 shrink-0 items-center justify-center rounded border border-[#D4D4D4] bg-white font-mono text-xs font-bold text-slate-800">
          {selectedCell}
        </div>

        <div className="flex h-7 items-center px-1.5 font-serif italic font-bold text-slate-500 text-sm">
          fx
        </div>

        <input
          type="text"
          value={editingCell === selectedCell ? draftValue : selectedCellRaw}
          onChange={(e) => {
            if (editingCell !== selectedCell) {
              setEditingCell(selectedCell);
            }
            setDraftValue(e.target.value);
          }}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commitEdit();
              moveSelection(0, 1);
            } else if (e.key === "Escape") {
              setEditingCell(null);
            }
          }}
          placeholder="พิมพ์ค่าหรือสูตร เช่น =SUM(D2:D5) หรือเลือก Snip แล้วลากบนเอกสารขวา"
          className="h-7 flex-1 rounded border border-[#D4D4D4] bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-[#217346] focus:outline-none"
        />

        {selectedCellSnips.length > 0 && (
          <button
            type="button"
            onClick={() => onFocusSnip(selectedCellSnips[0])}
            style={{
              backgroundColor: SNIP_META[selectedCellSnips[0].type].bgSoft,
              borderColor: SNIP_META[selectedCellSnips[0].type].color,
              color: SNIP_META[selectedCellSnips[0].type].color,
            }}
            className="hidden sm:inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap hover:opacity-85"
            title="คลิกเพื่อกระโดดไปยังจุดหลักฐานในเอกสาร"
          >
            <Link2 className="w-3 h-3" />
            <span>{SNIP_META[selectedCellSnips[0].type].label}</span>
            {selectedCellSnips[0].regions.length > 1 && (
              <span>({selectedCellSnips[0].regions.length})</span>
            )}
          </button>
        )}
      </div>

      {/* Active Snip Guidance Banner */}
      {activeSnipTool && (
        <div
          style={{
            backgroundColor: SNIP_META[activeSnipTool].bgSoft,
            borderColor: SNIP_META[activeSnipTool].color,
          }}
          className="flex items-center justify-between border-b px-3 py-1 text-xs"
        >
          <div className="flex items-center gap-2 font-medium text-slate-800">
            <span
              style={{ backgroundColor: SNIP_META[activeSnipTool].color }}
              className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold text-white"
            >
              {SNIP_META[activeSnipTool].badgeText}
            </span>
            <span>
              <strong>{SNIP_META[activeSnipTool].label}</strong> กำลังทำงานบนเซลล์{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono font-bold text-slate-900">
                {selectedCell}
              </code>{" "}
              {activeSnipTool === "sum"
                ? "— ลากคลุมตัวเลขหลายจุดบนเอกสารขวาเพื่อบวกรวมลงเซลล์นี้"
                : activeSnipTool === "table"
                ? "— ลากคลุมทั้งตารางในเอกสารขวาเพื่อวางลงตั้งแต่เซลล์นี้"
                : "— ลากคลุมข้อความหรือตัวเลขบนเอกสารด้านขวาเพื่อตัดและเชื่อมหลักฐาน"}
            </span>
          </div>
          <span className="hidden md:inline text-[11px] text-slate-600">
            กด Esc เพื่อปิดโหมด Snip
          </span>
        </div>
      )}

      {/* Spreadsheet Grid */}
      <div
        ref={gridContainerRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        className="relative flex-1 overflow-auto focus:outline-none"
      >
        <table className="border-collapse table-fixed text-xs">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-30 w-10 min-w-[40px] border-b border-r border-[#C6C6C6] bg-[#E6E6E6] text-[10px] font-semibold text-slate-500">
                ◢
              </th>
              {Array.from({ length: activeSheet.colCount }).map((_, colIdx) => {
                const colLetter = colIndexToLetter(colIdx);
                const selectedPos = parseCellKey(selectedCell);
                const isColSelected = selectedPos?.col === colIdx;
                const width = activeSheet.colWidths[colIdx] ?? DEFAULT_COL_WIDTH;

                return (
                  <th
                    key={colIdx}
                    style={{ width, minWidth: width, maxWidth: width }}
                    className={`relative h-6 select-none border-b border-r border-[#C6C6C6] px-1 text-center font-semibold ${
                      isColSelected
                        ? "bg-[#D3E3D8] text-[#185C37] border-b-2 border-b-[#217346]"
                        : "bg-[#F3F2F1] text-slate-600"
                    }`}
                  >
                    {colLetter}
                    <div
                      onMouseDown={(e) => handleColResizeMouseDown(e, colIdx)}
                      className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-[#217346]/60"
                    />
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: activeSheet.rowCount }).map((_, rowIdx) => {
              const selectedPos = parseCellKey(selectedCell);
              const isRowSelected = selectedPos?.row === rowIdx;

              return (
                <tr key={rowIdx} className="h-[26px]">
                  <td
                    className={`sticky left-0 z-10 w-10 min-w-[40px] select-none border-b border-r border-[#C6C6C6] text-center font-mono text-[11px] ${
                      isRowSelected
                        ? "bg-[#D3E3D8] text-[#185C37] font-bold border-r-2 border-r-[#217346]"
                        : "bg-[#F3F2F1] text-slate-500"
                    }`}
                  >
                    {rowIdx + 1}
                  </td>

                  {Array.from({ length: activeSheet.colCount }).map((__, colIdx) => {
                    const cellKey = makeCellKey(colIdx, rowIdx);
                    const cell = activeSheet.cells[cellKey];
                    const isSelected = selectedCell === cellKey;
                    const isEditing = editingCell === cellKey;
                    const linkedSnips = cellSnipMap.get(cellKey);
                    const primarySnip = linkedSnips?.[0];
                    const snipMeta = primarySnip ? SNIP_META[primarySnip.type] : null;
                    const isFocusedSnip =
                      primarySnip && activeSnipId === primarySnip.id;

                    const evaluated = evaluateCell(cellKey, activeSheet.cells);
                    const displayValue = formatCellValue(
                      evaluated,
                      cell?.style?.numFmt ?? "general"
                    );

                    const alignClass =
                      cell?.style?.align === "right"
                        ? "text-right"
                        : cell?.style?.align === "center"
                        ? "text-center"
                        : typeof evaluated.value === "number"
                        ? "text-right"
                        : "text-left";

                    return (
                      <td
                        key={cellKey}
                        onClick={() => {
                          if (editingCell && editingCell !== cellKey) {
                            commitEdit();
                          }
                          onSelectCell(cellKey);
                          if (primarySnip) {
                            onFocusSnip(primarySnip);
                          }
                        }}
                        onDoubleClick={() => startEditing(cellKey)}
                        onMouseEnter={(e) => {
                          if (primarySnip) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredCell({
                              key: cellKey,
                              x: rect.left,
                              y: rect.bottom + 4,
                            });
                          }
                        }}
                        onMouseLeave={() => {
                          if (hoveredCell?.key === cellKey) {
                            setHoveredCell(null);
                          }
                        }}
                        style={{
                          backgroundColor: cell?.style?.bgColor
                            ? cell.style.bgColor
                            : snipMeta
                            ? snipMeta.bgSoft
                            : undefined,
                          color: evaluated.error
                            ? "#DC2626"
                            : cell?.style?.textColor ?? "#0F172A",
                          boxShadow: isSelected
                            ? "inset 0 0 0 2px #217346"
                            : isFocusedSnip && snipMeta
                            ? `inset 0 0 0 2px ${snipMeta.color}`
                            : undefined,
                        }}
                        className={`relative h-[26px] border-b border-r border-[#E2E8F0] px-1.5 py-0.5 cursor-cell overflow-hidden whitespace-nowrap ${alignClass} ${
                          cell?.style?.bold ? "font-semibold" : ""
                        } ${cell?.style?.italic ? "italic" : ""}`}
                      >
                        {/* Left Snip Color Ribbon inside cell */}
                        {snipMeta && (
                          <span
                            style={{ backgroundColor: snipMeta.color }}
                            className="pointer-events-none absolute left-0 top-0 h-full w-[4px]"
                          />
                        )}

                        {isEditing ? (
                          <input
                            ref={inlineInputRef}
                            type="text"
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === "Enter") {
                                commitEdit();
                                moveSelection(0, 1);
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                commitEdit();
                                moveSelection(e.shiftKey ? -1 : 1, 0);
                              } else if (e.key === "Escape") {
                                setEditingCell(null);
                              }
                            }}
                            className="h-full w-full bg-white px-0.5 font-mono text-xs text-slate-900 focus:outline-none"
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-1 overflow-hidden">
                            <span
                              className={`truncate flex-1 ${snipMeta ? "pl-1" : ""}`}
                            >
                              {displayValue}
                            </span>
                            {snipMeta && (
                              <span
                                style={{ backgroundColor: snipMeta.color }}
                                className="shrink-0 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-sm px-0.5 text-[9px] font-bold text-white"
                              >
                                {snipMeta.badgeText}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Hover Snip Evidence Tooltip */}
        {hoveredCell && hoveredSnips.length > 0 && (
          <div
            style={{
              left: Math.min(hoveredCell.x, 420),
              top: hoveredCell.y,
            }}
            className="pointer-events-none fixed z-50 w-72 rounded-lg border border-slate-200 bg-white/95 p-2.5 shadow-xl backdrop-blur-sm text-xs"
          >
            {hoveredSnips.map((snip) => {
              const meta = SNIP_META[snip.type];
              const firstReg = snip.regions[0];
              const docName = firstReg
                ? docNameMap.get(firstReg.documentId) ?? "Document"
                : "";
              return (
                <div key={snip.id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span
                      style={{ color: meta.color }}
                      className="font-bold flex items-center gap-1"
                    >
                      <span
                        style={{ backgroundColor: meta.color }}
                        className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] text-white"
                      >
                        {meta.badgeText}
                      </span>
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      p.{(firstReg?.pageIndex ?? 0) + 1}
                    </span>
                  </div>
                  <div className="truncate font-medium text-slate-700">
                    {docName}
                  </div>
                  <div className="rounded bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-800 border border-slate-100">
                    {snip.regions.map((r) => r.extractedText).join(" + ")}
                  </div>
                  {snip.note && (
                    <div className="text-[11px] text-slate-600 italic">
                      Note: {snip.note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Sheet Tabs & Status Bar */}
      <div className="flex items-center justify-between border-t border-[#D4D4D4] bg-[#F3F2F1] px-2 py-1 text-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((sheet) => {
            const isActive = sheet.id === activeSheet.id;
            return (
              <button
                key={sheet.id}
                type="button"
                onClick={() => onSelectSheet(sheet.id)}
                className={`rounded-b px-3 py-1 font-medium transition whitespace-nowrap ${
                  isActive
                    ? "bg-white text-[#217346] font-semibold border-b-2 border-[#217346] shadow-sm"
                    : "text-slate-600 hover:bg-white/70"
                }`}
              >
                {sheet.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onAddSheet}
            className="ml-1 flex h-6 w-6 items-center justify-center rounded-full text-slate-600 hover:bg-white hover:text-[#217346]"
            title="เพิ่มชีตใหม่"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-600 pr-2">
          <span>Numeric Cells: {sheetStats.count}</span>
          <span>
            Sheet Sum:{" "}
            <strong className="font-mono text-slate-800">
              {sheetStats.sum.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
