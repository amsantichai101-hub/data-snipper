"use client";

import React, { useMemo, useState } from "react";
import {
  ClipboardCheck,
  ExternalLink,
  Trash2,
  X,
  ShieldCheck,
} from "lucide-react";
import {
  AuditDocument,
  SheetData,
  SignOffState,
  SNIP_META,
  SnipLink,
  SnipType,
} from "@/types/datasnipper";

interface AuditTrailDrawerProps {
  open: boolean;
  onClose: () => void;
  snips: SnipLink[];
  sheets: SheetData[];
  documents: AuditDocument[];
  activeSnipId: string | null;
  onJumpToSnip: (snip: SnipLink) => void;
  onDeleteSnip: (snipId: string) => void;
  signOff: SignOffState;
  onUpdateSignOff: (next: SignOffState) => void;
}

export function AuditTrailDrawer({
  open,
  onClose,
  snips,
  sheets,
  documents,
  activeSnipId,
  onJumpToSnip,
  onDeleteSnip,
  signOff,
  onUpdateSignOff,
}: AuditTrailDrawerProps) {
  const [filterType, setFilterType] = useState<SnipType | "all">("all");

  const sheetMap = useMemo(
    () => new Map(sheets.map((s) => [s.id, s.name])),
    [sheets]
  );
  const docMap = useMemo(
    () => new Map(documents.map((d) => [d.id, d.name])),
    [documents]
  );

  const filteredSnips = useMemo(
    () =>
      filterType === "all"
        ? snips
        : snips.filter((s) => s.type === filterType),
    [snips, filterType]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between bg-[#217346] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5" />
          <div>
            <h2 className="text-sm font-bold">Audit Trail & Sign-Off</h2>
            <p className="text-[11px] text-emerald-100">
              ร่องรอยหลักฐานทั้งหมด {snips.length} รายการ (คลิกเพื่อกระโดดดูหลักฐาน)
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

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px]">
        <button
          type="button"
          onClick={() => setFilterType("all")}
          className={`rounded-full px-2.5 py-0.5 font-semibold ${
            filterType === "all"
              ? "bg-slate-800 text-white"
              : "bg-white border border-slate-200 text-slate-600"
          }`}
        >
          All ({snips.length})
        </button>
        {(["text", "sum", "validation", "exception", "table"] as SnipType[]).map(
          (t) => {
            const count = snips.filter((s) => s.type === t).length;
            const meta = SNIP_META[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                style={{
                  backgroundColor: filterType === t ? meta.color : "#ffffff",
                  color: filterType === t ? "#ffffff" : meta.color,
                  borderColor: meta.color,
                }}
                className="rounded-full border px-2.5 py-0.5 font-semibold"
              >
                {meta.label.replace(" Snip", "")} ({count})
              </button>
            );
          }
        )}
      </div>

      {/* Snips List */}
      <div className="flex-1 overflow-auto p-3 space-y-2">
        {filteredSnips.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            ยังไม่มี Snip ในหมวดนี้
          </div>
        ) : (
          filteredSnips.map((snip) => {
            const meta = SNIP_META[snip.type];
            const firstReg = snip.regions[0];
            const docName = firstReg
              ? docMap.get(firstReg.documentId) ?? "Document"
              : "";
            const sheetName = sheetMap.get(snip.sheetId) ?? snip.sheetId;
            const isActive = snip.id === activeSnipId;

            return (
              <div
                key={snip.id}
                onClick={() => onJumpToSnip(snip)}
                className={`cursor-pointer rounded-lg border p-2.5 text-xs transition ${
                  isActive
                    ? "border-[#217346] bg-emerald-50/50 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: meta.color }}
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                    >
                      {meta.badgeText} {snip.cellKey}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-700">
                      {sheetName}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                      {snip.source}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSnip(snip.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-1 truncate text-[11px] text-slate-600">
                  {docName} (p.{(firstReg?.pageIndex ?? 0) + 1})
                </div>

                <div className="mt-1 rounded bg-slate-100/80 px-2 py-1 font-mono text-[11px] text-slate-800 truncate">
                  {snip.regions.map((r) => r.extractedText).join(" + ")}
                </div>

                {snip.note && (
                  <div className="mt-1 text-[11px] italic text-slate-500">
                    Note: {snip.note}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Human Reviewer Sign-Off Section */}
      <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-slate-800">
          <ShieldCheck className="w-4 h-4 text-[#217346]" />
          <span>Human-in-the-Loop Sign-Off (ผู้สอบทานลงนามรับรอง)</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
              Prepared By
            </label>
            <input
              type="text"
              value={signOff.preparedBy}
              onChange={(e) =>
                onUpdateSignOff({ ...signOff, preparedBy: e.target.value })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
              Reviewed By
            </label>
            <input
              type="text"
              value={signOff.reviewedBy}
              onChange={(e) =>
                onUpdateSignOff({ ...signOff, reviewedBy: e.target.value })
              }
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(["Draft", "In Review", "Signed Off"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() =>
                onUpdateSignOff({
                  ...signOff,
                  status: st,
                  signedAt:
                    st === "Signed Off" ? new Date().toISOString() : undefined,
                })
              }
              className={`flex-1 rounded border py-1.5 text-xs font-semibold transition ${
                signOff.status === st
                  ? st === "Signed Off"
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : st === "In Review"
                    ? "bg-amber-500 border-amber-500 text-white"
                    : "bg-slate-700 border-slate-700 text-white"
                  : "bg-white border-slate-300 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <textarea
          rows={2}
          value={signOff.notes}
          onChange={(e) =>
            onUpdateSignOff({ ...signOff, notes: e.target.value })
          }
          placeholder="สรุปความเห็นผู้สอบทาน..."
          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
        />
      </div>
    </div>
  );
}
