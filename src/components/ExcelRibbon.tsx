"use client";

import React, { useRef } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  Bold,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Compass,
  Download,
  Eraser,
  FileSpreadsheet,
  FileUp,
  FolderKanban,
  GitCompareArrows,
  Home,
  Italic,
  MousePointer2,
  Percent,
  RotateCcw,
  Save,
  Scissors,
  Settings2,
  Share2,
  Sigma,
  Sparkles,
  Table2,
  Type,
  Unlink,
} from "lucide-react";
import { CellStyle, SignOffState, SNIP_META, SnipType } from "@/types/datasnipper";
import { FeatureFlags, hasPermission, UserAccount } from "@/lib/rbac";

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
  onOpenSmartAudit: () => void;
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
  currentUser: UserAccount;
  featureFlags: FeatureFlags;
  canEdit: boolean;
  onOpenSettings: (tab?: "ai" | "ocr" | "entra" | "rbac") => void;
  onShowWelcome: () => void;
  onOpenSetsDrawer: () => void;
  onQuickSaveSet: () => void;
  onOpenShareModal: () => void;
  onOpenManual: () => void;
  onStartTour: () => void;
  smartAnomalyCount: number;
  collaboratorCount: number;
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
  onOpenSmartAudit,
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
  currentUser,
  featureFlags,
  canEdit,
  onOpenSettings,
  onShowWelcome,
  onOpenSetsDrawer,
  onQuickSaveSet,
  onOpenShareModal,
  onOpenManual,
  onStartTour,
  smartAnomalyCount,
  collaboratorCount,
}: ExcelRibbonProps) {
  const docInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = hasPermission(currentUser.role, "manage_system_settings");
  const canRunAi = canEdit && hasPermission(currentUser.role, "run_automation");
  const canShare =
    featureFlags.enableCollaboration &&
    hasPermission(currentUser.role, "share_workpaper");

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

      {/* Top Excel Green Title Bar — Lean & Role-Scoped */}
      <div className="flex items-center justify-between gap-2 bg-[#217346] px-3 py-1.5 text-white">
        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-64.png"
            alt="DataSnipper Logo"
            className="h-6 w-6 rounded-md shadow-sm ring-1 ring-white/25 shrink-0"
          />
          <span className="truncate text-sm font-semibold tracking-tight">
            {workbookName}
          </span>

          <button
            type="button"
            data-tour="sets-button"
            onClick={onOpenSetsDrawer}
            className="hidden sm:inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[11px] font-medium hover:bg-white/25 transition"
            title="จัดการชุดงานของฉัน / สร้างกระดาษทำการเปล่า"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>ชุดงานของฉัน</span>
          </button>

          <button
            type="button"
            onClick={onQuickSaveSet}
            className="hidden md:inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium hover:bg-white/20 transition"
            title="บันทึกชุดงานนี้เก็บไว้"
          >
            <Save className="w-3.5 h-3.5" />
            <span>บันทึก</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs shrink-0">
          {canShare && (
            <button
              type="button"
              data-tour="share-button"
              onClick={onOpenShareModal}
              className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/25 transition"
              title="แชร์ชุดงานให้เพื่อนร่วมทีมทำร่วมกัน"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">แชร์</span>
              {collaboratorCount > 0 && (
                <span className="rounded-full bg-emerald-300/30 px-1.5 text-[10px]">
                  {collaboratorCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            data-tour="manual-button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-1 rounded bg-white/12 px-2 py-1 text-[11px] font-medium hover:bg-white/22 transition"
            title="คู่มือการใช้งาน (User Manual)"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">คู่มือ</span>
          </button>

          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-1 rounded bg-white/12 px-2 py-1 text-[11px] font-medium hover:bg-white/22 transition"
            title="เริ่มแนะนำการใช้งานทีละขั้นตอน (User Tour)"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Tour</span>
          </button>

          {/* Admin-only System Settings button — completely hidden from Auditor/Reviewer */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onOpenSettings("ai")}
              className="inline-flex items-center gap-1 rounded bg-violet-500/30 border border-violet-300/40 px-2 py-1 text-[11px] font-semibold hover:bg-violet-500/45 transition"
              title="ตั้งค่าระบบ (เฉพาะผู้ดูแลระบบ)"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">ตั้งค่าระบบ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAuditDrawer}
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium transition ${signOffBadgeColor}`}
            title="ประวัติหลักฐานและการลงนามรับรอง"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{signOff.status}</span>
            <span className="rounded bg-black/20 px-1.5 text-[10px]">
              {totalSnips}
            </span>
          </button>

          <button
            type="button"
            data-tour="export-button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-[11px] font-medium hover:bg-white/25 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export .xlsx</span>
          </button>

          {/* Current User Profile / Switch Account (Welcome) */}
          <button
            type="button"
            onClick={onShowWelcome}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/20 pl-1.5 pr-2.5 py-0.5 text-[11px] hover:bg-black/30 transition"
            title={`${currentUser.displayName} (${currentUser.role}) — คลิกเพื่อสลับบัญชีหรือกลับหน้าแรก`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
              {currentUser.initials}
            </span>
            <span className="hidden xl:inline max-w-[96px] truncate">
              {currentUser.displayName}
            </span>
            <Home className="w-3 h-3 opacity-80" />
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
          {!canEdit && (
            <span className="rounded bg-sky-500/30 px-2 py-0.5 text-[10px] font-semibold text-white">
              โหมดสอบทาน (อ่านและลงนาม)
            </span>
          )}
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
                  disabled={isUploading || !canEdit}
                  onClick={() => docInputRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-300 transition disabled:opacity-45"
                >
                  <FileUp className="w-5 h-5 text-[#217346]" />
                  <span className="mt-0.5 text-[11px] font-medium whitespace-nowrap">
                    {isUploading ? "กำลังโหลด..." : "Import Docs"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => xlsxInputRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded px-2.5 py-1 text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-300 transition disabled:opacity-45"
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
            <div
              data-tour="snip-tools"
              className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectSnipTool(null)}
                  className={`flex flex-col items-center justify-center rounded px-2 py-1 border transition ${
                    activeSnipTool === null
                      ? "bg-white border-slate-400 text-slate-900 shadow-sm"
                      : "border-transparent text-slate-600 hover:bg-white/80"
                  }`}
                  title="โหมดเคอร์เซอร์ปกติ (Esc)"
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
                      disabled={!canEdit}
                      onClick={() => onSelectSnipTool(isActive ? null : type)}
                      style={{
                        borderColor: isActive ? meta.color : "transparent",
                        backgroundColor: isActive ? meta.bgSoft : undefined,
                      }}
                      className={`group relative flex flex-col items-center justify-center rounded px-2.5 py-1 border-2 transition disabled:opacity-45 ${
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
                Snips (เลือกเซลล์แล้วลากบนเอกสาร)
              </div>
            </div>

            {/* Group 3: Intelligent Automation */}
            <div
              data-tour="automation-tools"
              className="flex flex-col justify-between border-r border-[#D4D4D4] pr-3"
            >
              <div className="flex items-center gap-1.5">
                {featureFlags.enableDocumentMatching && (
                  <button
                    type="button"
                    disabled={!canRunAi}
                    onClick={onOpenDocMatching}
                    className="flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:border-indigo-300 hover:bg-indigo-50/70 text-slate-800 transition disabled:opacity-45"
                    title="จับคู่รายการใน Excel กับเอกสารทั้งหมดอัตโนมัติ"
                  >
                    <GitCompareArrows className="w-5 h-5 text-indigo-600" />
                    <span className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                      Doc Matching
                    </span>
                  </button>
                )}

                {featureFlags.enableDocuMine && (
                  <button
                    type="button"
                    disabled={!canRunAi}
                    onClick={onOpenDocuMine}
                    className="flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:border-violet-300 hover:bg-violet-50/70 text-slate-800 transition disabled:opacity-45"
                    title="ดึงข้อมูลสำคัญจากเอกสารหลายไฟล์ลงชีตอัตโนมัติ"
                  >
                    <Sparkles className="w-5 h-5 text-violet-600" />
                    <span className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                      DocuMine
                    </span>
                  </button>
                )}

                {featureFlags.enableSmartAudit && (
                  <button
                    type="button"
                    onClick={onOpenSmartAudit}
                    className="relative flex flex-col items-center justify-center rounded px-2.5 py-1 border border-transparent hover:border-emerald-300 hover:bg-emerald-50/70 text-slate-800 transition"
                    title="วิเคราะห์ความเสี่ยง, คำนวณ VAT 7% และ 3-Way Match (GL ↔ ใบแจ้งหนี้ ↔ ธนาคาร)"
                  >
                    <BrainCircuit className="w-5 h-5 text-emerald-700" />
                    <span className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                      Smart Audit
                    </span>
                    {smartAnomalyCount > 0 && (
                      <span className="absolute -top-1 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                        {smartAnomalyCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
              <div className="text-center text-[10px] text-slate-500">
                Smart Automation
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
                    ชุดตัวอย่าง
                  </span>
                </button>
              </div>
              <div className="text-center text-[10px] text-slate-500">
                Audit &amp; Demo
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
                  disabled={!canEdit}
                  onClick={() => onApplyCellStyle({ bold: !activeCellStyle?.bold })}
                  className={`rounded p-1.5 border disabled:opacity-40 ${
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
                  disabled={!canEdit}
                  onClick={() => onApplyCellStyle({ italic: !activeCellStyle?.italic })}
                  className={`rounded p-1.5 border disabled:opacity-40 ${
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
                    disabled={!canEdit}
                    onClick={() => onApplyCellStyle({ align })}
                    className={`rounded p-1.5 border disabled:opacity-40 ${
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
                  disabled={!canEdit}
                  onClick={() =>
                    onApplyCellStyle({
                      numFmt: activeCellStyle?.numFmt === "currency" ? "general" : "currency",
                      align: "right",
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs border disabled:opacity-40 ${
                    activeCellStyle?.numFmt === "currency"
                      ? "bg-emerald-100 border-emerald-400 text-emerald-900 font-semibold"
                      : "border-transparent hover:bg-white"
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" /> Currency
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    onApplyCellStyle({
                      numFmt: activeCellStyle?.numFmt === "percent" ? "general" : "percent",
                      align: "right",
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs border disabled:opacity-40 ${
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
                  disabled={!canEdit}
                  onClick={onClearSelectedCell}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-white border border-transparent hover:border-slate-300 disabled:opacity-40"
                >
                  <Eraser className="w-3.5 h-3.5" /> Clear Cell
                </button>
                <button
                  type="button"
                  disabled={!hasSelectedSnip || !canEdit}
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
          <div className="flex flex-wrap items-center gap-2.5 py-1">
            <button
              type="button"
              onClick={onToggleAuditDrawer}
              className="inline-flex items-center gap-2 rounded bg-[#217346] px-3 py-2 text-xs font-semibold text-white hover:bg-[#185C37] transition"
            >
              <ClipboardCheck className="w-4 h-4" />
              เปิด Audit Trail &amp; ลงนามรับรอง ({totalSnips} รายการ)
            </button>
            <button
              type="button"
              onClick={onOpenSmartAudit}
              className="inline-flex items-center gap-2 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <BrainCircuit className="w-4 h-4 text-emerald-700" />
              วิเคราะห์ Smart Audit &amp; 3-Way Match
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Download className="w-4 h-4 text-[#217346]" />
              Export Excel (.xlsx)
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
