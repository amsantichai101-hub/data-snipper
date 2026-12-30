"use client";

import React from "react";
import {
  BrainCircuit,
  GitCompareArrows,
  Lightbulb,
  MousePointerClick,
  X,
} from "lucide-react";
import { SNIP_META, SnipType } from "@/types/datasnipper";

interface QuickGuideBarProps {
  visible: boolean;
  onDismiss: () => void;
  selectedCell: string;
  activeSnipTool: SnipType | null;
  canEdit: boolean;
  sumInfo?: { count: number; total: number } | null;
  onOpenDocMatching: () => void;
  onOpenSmartAudit: () => void;
  onFinishSum?: () => void;
}

export function QuickGuideBar({
  visible,
  onDismiss,
  selectedCell,
  activeSnipTool,
  canEdit,
  sumInfo,
  onOpenDocMatching,
  onOpenSmartAudit,
  onFinishSum,
}: QuickGuideBarProps) {
  if (!visible) return null;

  const meta = activeSnipTool ? SNIP_META[activeSnipTool] : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-sky-50/80 px-3 py-1.5 text-xs">
      {!canEdit ? (
        <div className="flex items-center gap-2 text-sky-900">
          <Lightbulb className="w-4 h-4 text-sky-600 shrink-0" />
          <span>
            <strong>โหมดผู้สอบทาน:</strong> คลิกที่เซลล์ที่มีสีในตารางซ้าย หรือเปิด{" "}
            <strong>Audit Trail</strong> เพื่อดูหลักฐานบนเอกสารฝั่งขวา แล้วกดลงนาม{" "}
            <strong>Signed Off</strong> ได้เลย
          </span>
        </div>
      ) : activeSnipTool === "sum" ? (
        <div className="flex flex-wrap items-center gap-2 text-violet-950">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-[11px] font-bold text-white">
            Σ
          </span>
          <span>
            <strong>กำลังรวมหลายตัวเลขลงเซลล์ {selectedCell}:</strong> คลิกหรือลากตัวเลขบนเอกสารขวาทีละตัวเพื่อบวกต่อกันได้เลย
          </span>
          {sumInfo && sumInfo.count > 0 && (
            <span className="rounded-full bg-violet-100 border border-violet-300 px-2.5 py-0.5 font-mono text-[11px] font-bold text-violet-900">
              เลือกแล้ว {sumInfo.count} จุด ={" "}
              {sumInfo.total.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          )}
          {onFinishSum && (
            <button
              type="button"
              onClick={onFinishSum}
              className="rounded-lg bg-violet-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-violet-700"
            >
              รวมเสร็จแล้ว
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <MousePointerClick className="w-4 h-4 text-[#217346] shrink-0" />
          <span className="font-semibold text-slate-900">วิธีใช้ง่าย ๆ 3 ขั้น:</span>

          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px]">
            <strong className="text-[#217346]">①</strong> คลิกเซลล์ (ตอนนี้:{" "}
            <code className="font-mono font-bold text-slate-900">{selectedCell}</code>)
          </span>

          <span className="text-slate-300">→</span>

          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px]">
            <strong className="text-[#217346]">②</strong>{" "}
            {meta ? (
              <span>
                โหมด{" "}
                <strong style={{ color: meta.color }}>{meta.label}</strong>
              </span>
            ) : (
              <span>เลือกปุ่ม Snip ด้านบน</span>
            )}
          </span>

          <span className="text-slate-300">→</span>

          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-950">
            <strong>③</strong>{" "}
            {activeSnipTool === "table"
              ? "ลากคลุมทั้งตารางบนเอกสารฝั่งขวา"
              : "เอาเมาส์ชี้แล้วคลิก 1 ครั้ง หรือลากคลุมบนเอกสารฝั่งขวา"}
          </span>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {canEdit && (
          <button
            type="button"
            onClick={onOpenDocMatching}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 transition"
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>จับคู่อัตโนมัติทั้งตาราง</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSmartAudit}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition"
        >
          <BrainCircuit className="w-3.5 h-3.5" />
          <span>ตรวจยอด 3 ทาง</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="ซ่อนแถบแนะนำ"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
