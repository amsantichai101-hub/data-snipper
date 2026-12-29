"use client";

import React, { useRef } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  Bold,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eraser,
  FileSpreadsheet,
  FileUp,
  Italic,
  Percent,
  RotateCcw,
  Scissors,
  Sigma,
  Sparkles,
  Table2,
  Type,
  GitCompareArrows,
  Coins,
  Unlink,
  MousePointer2,
  Settings2,
  Home,
} from "lucide-react";
import { CellStyle, SignOffState, SNIP_META, SnipType } from "@/types/datasnipper";
import { AppIntegrationConfig } from "@/lib/ai-config";

export type RibbonTab = "home" | "datasnipper" | "review";

interface ExcelRibbonProps {
  workbookName: string;
  activeTab: RibbonTab;
  onTabChange: (tab: RibbonTab) => void;
  activeSnipTool: SnipType | null;
  onSelectSnipTool: (tool: SnipType | null) => void;
  onImportDocuments: (files: FileList) => void;
  onImportExcel: (file: File) => void;
  onExportExcel: () => void;
  onOpenDocMatching: () => void;
  onOpenDocuMine: () => void;
  onToggleAuditDrawer: () => void;
  auditDrawerOpen: boolean;
  onResetWorkspace: () => void;
  onApplyCellStyle: (patch: Partial<CellStyle>) => void;
  onClearSelectedCell: () => void;
  onUnlinkSelectedSnip: () => void;
  activeCellStyle?: CellStyle;
  hasSelectedSnip: boolean;
  snipCounts: Record<SnipType, number>;
  signOff: SignOffState;
  isUploading: boolean;
  integrations: AppIntegrationConfig;
  onOpenSettings: (tab?: "ai" | "ocr" | "entra") => void;
  onShowWelcome: () => void;
}

export function ExcelRibbon({
  workbookName,
  activeTab,
  onTabChange,
  activeSnipTool,
  onSelectSnipTool,
  onImportDocuments,
  onImportExcel,
  onExportExcel,
  onOpenDocMatching,
  onOpenDocuMine,
  onToggleAuditDrawer,
  auditDrawerOpen,
  onResetWorkspace,
  onApplyCellStyle,
  onClearSelectedCell,
  onUnlinkSelectedSnip,
  activeCellStyle,
  hasSelectedSnip,
  snipCounts,
  signOff,
  isUploading,
  integrations,
  onOpenSettings,
  onShowWelcome,
}: ExcelRibbonProps) {
  const docInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);

  const totalSnips =
    snipCounts.text +
    snipCounts.sum +
    snipCounts.validation +
    snipCounts.exception +
    snipCounts.table;

  const snipButtons: Array<{
    type: SnipType;
    icon: React.ReactNode;
    shortDesc: string;
  }> = [
    { type: "text", icon: <Type className="w-4 h-4" />, shortDesc: "ข้อความ/เลข" },
    { type: "sum", icon: <Sigma className="w-4 h-4" />, shortDesc: "รวมหลายจุด" },
    { type: "validation", icon: <CheckCircle2 className="w-4 h-4" />, shortDesc: "ยืนยัน ✓" },
    { type: "exception", icon: <AlertTriangle className="w-4 h-4" />, shortDesc: "ผิดปกติ !" },
    { type: "table", icon: <Table2 className="w-4 h-4" />, shortDesc: "ตัดทั้งตาราง" },
  ];

  const signOffBadgeColor =
    signOff.status === "Signed Off"
      ? "bg-emerald-500/20 text-emerald-100 border-emerald-300/40"
      : signOff.status === "In Review"
      ? "bg-amber-400/20 text-amber-100 border-amber-300/40"
      : "bg-white/15 text-white/90 border-white/25";

  return (
    <header className="w-full shrink-0 border-b border-[#D4D4D4] bg-[#F3F2F1]">
      {/* Hidden File Inputs */}
      <input
        ref={docInputRef}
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
      <input
        ref={xlsxInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportExcel(f);
            e.target.value = "";
          }
        }}
      />

      {/* Top Excel Green Title Bar */}
      <div className="flex items-center justify-between bg-[#217346] px-3 py-1.5 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-64.png"
            alt="DataSnipper Logo"
            className="h-6 w-6 rounded-md shadow-sm ring-1 ring-white/25 shrink-0"
          />
          <span className="truncate text-sm font-semibold tracking-tight">
            {workbookName}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[11px] font-medium">
            <Scissors className="w-3 h-3" /> DataSnipper Add-in
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onOpenSettings("ai")}
            className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-1 text-[11px] font-medium hover:bg-white/25 transition"
            title="ตั้งค่า AI Provider, OpenThai OCR 2.1.4 และ Microsoft Entra ID"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              AI: {integrations.ai.provider === "local-heuristic" ? "Local" : integrations.ai.provider} · OCR {integrations.ocr.version}
            </span>
          </button>

          <button
            type="button"
            onClick={onShowWelcome}
            className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] font-medium hover:bg-white/20 transition"
            title="เปิดหน้า Welcome & Entra ID"
          >
            <Home className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleAuditDrawer}
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium transition ${signOffBadgeColor}`}
            title="Audit Trail & Reviewer Sign-off"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{signOff.status}</span>
            <span className="rounded bg-black/20 px-1.5 py-0.2 text-[10px]">
              {totalSnips} snips
            </span>
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-[11px] font-medium hover:bg-white/25 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export .xlsx</span>
          </button>
        </div>
      </div>

      {/* Ribbon Tab Headers */}
      <div className="flex items-center gap-1 bg-[#217346] px-2 pt-0.5 text-xs">
        {(
          [
            { id: "home", label: "Home" },
            { id: "datasnipper", label: "DataSnipper" },
            { id: "review", label: "Audit & Review" },
          ] as Array<{ id: RibbonTab; label: string }>
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`rounded-t px-3.5 py-1.5 font-medium transition ${
                isActive
                  ? "bg-[#F3F2F1] text-[#185C37] shadow-sm"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab.id === "datasnipper" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5" />
                  {tab.label}
                </span>
              ) : (
                tab.label
              )}
            </button>
          );
        })}

        <div className="ml-auto hidden lg:flex items-center gap-2 pb-1 pr-2 text-[11px] text-white/80">
          <span>คีย์ลัด:</span>
          <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">1-5</kbd>
          <span>เลือก Snip</span>
          <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>
          <span>โหมดปกติ</span>
        </div>
      </div>

      {/* Ribbon Command Strip */}
      <div className="flex flex-wrap items-stretch gap-2 px-3 py-1.5 min-h-[76px]">
        {activeTab === "datasnipper" && (
          <>
            {/* Group 1: Import */}
            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => docInputRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-300 transition disabled:opacity-50"
                >
                  <FileUp className="w-5 h-5 text-[#217346]" />
                  <span className="mt-0.5 text-[11px] font-medium whitespace-nowrap">
                    {isUploading ? "กำลังโหลด..." : "Import Docs"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => xlsxInputRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-300 transition"
                >
                  <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                  <span className="mt-0.5 text-[11px] font-medium whitespace-nowrap">
                    Import Excel
                  </span>
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">Documents</div>
            </div>

            {/* Group 2: Core 5 Snips */}
            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectSnipTool(null)}
                  className={`flex flex-col items-center justify-center rounded px-2 py-1 border transition ${
                    activeSnipTool === null
                      ? "bg-white border-slate-400 text-slate-900 shadow-sm"
                      : "border-transparent text-slate-600 hover:bg-white/80"
                  }`}
                  title="Cursor Mode (Esc)"
                >
                  <MousePointer2 className="w-4 h-4" />
                  <span className="mt-0.5 text-[10px] font-medium">Select</span>
                </button>

                {snipButtons.map(({ type, icon, shortDesc }) => {
                  const meta = SNIP_META[type];
                  const isActive = activeSnipTool === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onSelectSnipTool(isActive ? null : type)}
                      style={{
                        borderColor: isActive ? meta.color : "transparent",
                        backgroundColor: isActive ? meta.bgSoft : undefined,
                      }}
                      className={`group relative flex flex-col items-center justify-center rounded px-2.5 py-1 border-2 transition ${
                        isActive
                          ? "shadow-sm"
                          : "hover:bg-white hover:border-slate-300"
                      }`}
                      title={`${meta.label} (${meta.thaiLabel}) — กดเลข ${meta.shortcut}`}
                    >
                      <span style={{ color: meta.color }}>{icon}</span>
                      <span
                        className="mt-0.5 text-[11px] font-semibold whitespace-nowrap"
                        style={{ color: isActive ? meta.color : "#334155" }}
                      >
                        {meta.label.replace(" Snip", "")}
                      </span>
                      <span className="text-[9px] text-slate-500 leading-none">
                        {shortDesc}
                      </span>
                      {snipCounts[type] > 0 && (
                        <span
                          style={{ backgroundColor: meta.color }}
                          className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                        >
                          {snipCounts[type]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="text-center text-[10px] text-slate-500">
                Manual Snips (เลือกเซลล์แล้วลากบนเอกสาร)
              </div>
            </div>

            {/* Group 3: AI & Automation */}
            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenDocMatching}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:border-indigo-300 hover:bg-indigo-50/70 text-slate-800 transition"
                  title="จับคู่รายการใน Excel กับเอกสารทั้งหมดอัตโนมัติ"
                >
                  <GitCompareArrows className="w-5 h-5 text-indigo-600" />
                  <span className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                    Doc Matching
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDocuMine}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:border-violet-300 hover:bg-violet-50/70 text-slate-800 transition"
                  title="DocuMine AI ดึงข้อมูลจากชุดเอกสารอัตโนมัติ"
                >
                  <Sparkles className="w-5 h-5 text-violet-600" />
                  <span className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                    DocuMine AI
                  </span>
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">
                AI & Automation
              </div>
            </div>

            {/* Group 4: Audit & Output */}
            <div className="flex flex-col justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAuditDrawer}
                  className={`flex flex-col items-center justify-center rounded px-2.5 py-1 border transition ${
                    auditDrawerOpen
                      ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                      : "border-transparent hover:bg-white hover:border-slate-300 text-slate-700"
                  }`}
                >
                  <ClipboardCheck className="w-5 h-5 text-[#217346]" />
                  <span className="mt-0.5 text-[11px] font-medium whitespace-nowrap">
                    Audit Trail
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onResetWorkspace}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:bg-white hover:border-slate-300 text-slate-600 transition"
                  title="รีเซ็ตกลับเป็นชุดข้อมูลตัวอย่าง"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="mt-1 text-[11px] font-medium whitespace-nowrap">
                    Reset Demo
                  </span>
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">
                Audit & Export
              </div>
            </div>
          </>
        )}

        {activeTab === "home" && (
          <>
            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => onApplyCellStyle({ bold: !activeCellStyle?.bold })}
                  className={`rounded p-1.5 border ${
                    activeCellStyle?.bold
                      ? "bg-emerald-100 border-emerald-400 text-emerald-900"
                      : "border-transparent hover:bg-white"
                  }`}
                  title="Bold"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onApplyCellStyle({ italic: !activeCellStyle?.italic })}
                  className={`rounded p-1.5 border ${
                    activeCellStyle?.italic
                      ? "bg-emerald-100 border-emerald-400 text-emerald-900"
                      : "border-transparent hover:bg-white"
                  }`}
                  title="Italic"
                >
                  <Italic className="w-4 h-4" />
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">Font</div>
            </div>

            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1 pt-1">
                {(["left", "center", "right"] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => onApplyCellStyle({ align })}
                    className={`rounded p-1.5 border ${
                      activeCellStyle?.align === align
                        ? "bg-emerald-100 border-emerald-400 text-emerald-900"
                        : "border-transparent hover:bg-white"
                    }`}
                    title={`Align ${align}`}
                  >
                    {align === "left" ? (
                      <AlignLeft className="w-4 h-4" />
                    ) : align === "center" ? (
                      <AlignCenter className="w-4 h-4" />
                    ) : (
                      <AlignRight className="w-4 h-4" />
                    )}
                  </button>
                ))}
              </div>
              <div className="text-center text-[10px] text-slate-500">Alignment</div>
            </div>

            <div className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3">
              <div className="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onApplyCellStyle({
                      numFmt: activeCellStyle?.numFmt === "currency" ? "general" : "currency",
                      align: "right",
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs border ${
                    activeCellStyle?.numFmt === "currency"
                      ? "bg-emerald-100 border-emerald-400 text-emerald-900 font-semibold"
                      : "border-transparent hover:bg-white"
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" /> Currency
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyCellStyle({
                      numFmt: activeCellStyle?.numFmt === "percent" ? "general" : "percent",
                      align: "right",
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs border ${
                    activeCellStyle?.numFmt === "percent"
                      ? "bg-emerald-100 border-emerald-400 text-emerald-900 font-semibold"
                      : "border-transparent hover:bg-white"
                  }`}
                >
                  <Percent className="w-3.5 h-3.5" /> Percent
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">Number</div>
            </div>

            <div className="flex flex-col justify-between">
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={onClearSelectedCell}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-white border border-transparent hover:border-slate-300"
                >
                  <Eraser className="w-3.5 h-3.5" /> Clear Cell
                </button>
                <button
                  type="button"
                  disabled={!hasSelectedSnip}
                  onClick={onUnlinkSelectedSnip}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-300 disabled:opacity-40"
                >
                  <Unlink className="w-3.5 h-3.5" /> Unlink Snip
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">Editing</div>
            </div>
          </>
        )}

        {activeTab === "review" && (
          <div className="flex items-center gap-3 py-1">
            <button
              type="button"
              onClick={onToggleAuditDrawer}
              className="inline-flex items-center gap-2 rounded bg-[#217346] px-3 py-2 text-xs font-semibold text-white hover:bg-[#185C37] transition"
            >
              <ClipboardCheck className="w-4 h-4" />
              เปิด Audit Trail & ลงนามรับรอง ({totalSnips} รายการ)
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Download className="w-4 h-4 text-[#217346]" />
              Export Excel (.xlsx) พร้อมชีต Audit_Trail
            </button>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 pl-2">
              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-blue-700 font-medium">
                Text: {snipCounts.text}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-2 py-0.5 text-violet-700 font-medium">
                Sum: {snipCounts.sum}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 font-medium">
                Validated: {snipCounts.validation}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-rose-700 font-medium">
                Exception: {snipCounts.exception}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-2 py-0.5 text-teal-700 font-medium">
                Table: {snipCounts.table}
              </span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
