"use client";

import React from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  ShieldAlert,
  X,
} from "lucide-react";
import { AuditFinding, SmartAuditReport } from "@/lib/audit-intelligence";

interface SmartAuditDrawerProps {
  open: boolean;
  onClose: () => void;
  report: SmartAuditReport;
  onJumpToFinding: (finding: AuditFinding) => void;
  onGenerateSummarySheet: (report: SmartAuditReport) => void;
  canEdit: boolean;
}

export function SmartAuditDrawer({
  open,
  onClose,
  report,
  onJumpToFinding,
  onGenerateSummarySheet,
  canEdit,
}: SmartAuditDrawerProps) {
  if (!open) return null;

  const riskColor =
    report.riskScore >= 50
      ? "text-rose-700 bg-rose-50 border-rose-200"
      : report.riskScore >= 20
      ? "text-amber-700 bg-amber-50 border-amber-200"
      : "text-emerald-700 bg-emerald-50 border-emerald-200";

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between bg-gradient-to-r from-[#185C37] to-[#0F766E] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5" />
          <div>
            <h2 className="text-sm font-bold">Smart Audit Intelligence</h2>
            <p className="text-[11px] text-emerald-100">
              วิเคราะห์ผลต่าง, คำนวณ VAT 7% ซ้ำ และตรวจ 3-Way Match อัตโนมัติ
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

      <div className="flex-1 overflow-auto p-4 space-y-4 text-xs">
        {/* Executive Scorecard */}
        <div className="grid grid-cols-3 gap-2">
          <div className={`rounded-xl border p-3 ${riskColor}`}>
            <div className="text-[10px] font-semibold uppercase">Risk Score</div>
            <div className="mt-0.5 text-xl font-bold font-mono">
              {report.riskScore}/100
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[10px] font-semibold text-slate-500">
              หลักฐานครบถ้วน
            </div>
            <div className="mt-0.5 text-xl font-bold font-mono text-slate-900">
              {report.summary.evidenceCoveragePct}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[10px] font-semibold text-slate-500">
              พบประเด็นเสี่ยงสูง
            </div>
            <div className="mt-0.5 text-xl font-bold font-mono text-rose-600">
              {report.summary.highCount}
            </div>
          </div>
        </div>

        {/* 3-Way Match Matrix */}
        {report.threeWayRows.length > 0 && (
          <div className="space-y-2">
            <div className="font-bold text-slate-800">
              3-Way Match (บัญชี GL ↔ ใบกำกับภาษี ↔ Statement ธนาคาร)
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-[11px]">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-2.5 py-2 text-left">เอกสาร</th>
                    <th className="border-b border-slate-200 px-2 py-2 text-right">GL</th>
                    <th className="border-b border-slate-200 px-2 py-2 text-right">ใบแจ้งหนี้</th>
                    <th className="border-b border-slate-200 px-2 py-2 text-right">ธนาคาร</th>
                    <th className="border-b border-slate-200 px-2 py-2 text-center">ผล</th>
                  </tr>
                </thead>
                <tbody>
                  {report.threeWayRows.map((row) => (
                    <tr key={row.invoiceNo} className="border-b border-slate-100 last:border-0">
                      <td className="px-2.5 py-2 font-mono font-semibold text-slate-800">
                        {row.invoiceNo}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">
                        {row.glAmount?.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">
                        {row.invoiceAmount?.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">
                        {row.bankAmount?.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"}
                      </td>
                      <td className="px-2 py-2 text-center">
                        {row.status === "3-Way Matched" ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            ตรงครบ 3 ทาง
                          </span>
                        ) : row.status === "Amount Discrepancy" ? (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            ยอดไม่ตรง
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            รอเอกสาร
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Automated Findings */}
        <div className="space-y-2">
          <div className="font-bold text-slate-800">
            ผลการตรวจวิเคราะห์ ({report.findings.length} รายการ)
          </div>
          {report.findings.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-800">
              ไม่พบความผิดปกติในกระดาษทำการนี้
            </div>
          ) : (
            report.findings.map((f) => {
              const icon =
                f.severity === "high" ? (
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                ) : f.severity === "medium" ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                ) : f.severity === "pass" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                );

              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onJumpToFinding(f)}
                  className="flex w-full items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-[#217346] hover:bg-slate-50 transition"
                >
                  {icon}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900">{f.title}</div>
                    <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
                      {f.detail}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 p-4">
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => {
            onGenerateSummarySheet(report);
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#217346] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#185C37] disabled:opacity-45 transition"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>สร้างชีตสรุปผลการสอบบัญชี (Audit_Summary) ลงใน Excel</span>
        </button>
      </div>
    </div>
  );
}
