"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileScan,
  Lock,
  Scissors,
  Settings2,
  Shield,
  Sparkles,
} from "lucide-react";
import { AppIntegrationConfig } from "@/lib/ai-config";
import {
  buildEntraAuthorizeUrl,
  validateEntraConfig,
} from "@/lib/entra-config";

interface WelcomeSplashProps {
  config: AppIntegrationConfig;
  onEnterWorkspace: () => void;
  onOpenSettings: (initialTab?: "ai" | "ocr" | "entra") => void;
}

const BOOT_STEPS = [
  "กำลังเตรียม Excel Grid & Formula Engine...",
  "กำลังโหลด Document Viewer & Manual Crop Layer...",
  "กำลังตรวจสอบ OpenThai OCR 2.1.4 & AI Providers...",
  "กำลังตรวจสอบ Microsoft Entra ID SSO (Standby)...",
  "พร้อมเริ่มงานสอบบัญชีแล้ว",
];

export function WelcomeSplash({
  config,
  onEnterWorkspace,
  onOpenSettings,
}: WelcomeSplashProps) {
  const [phase, setPhase] = useState<"booting" | "ready">("booting");
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    if (phase !== "booting") return;
    const t1 = setTimeout(() => {
      setStepIndex(1);
      setProgress(38);
    }, 340);
    const t2 = setTimeout(() => {
      setStepIndex(2);
      setProgress(66);
    }, 700);
    const t3 = setTimeout(() => {
      setStepIndex(3);
      setProgress(88);
    }, 1050);
    const t4 = setTimeout(() => {
      setStepIndex(4);
      setProgress(100);
    }, 1350);
    const t5 = setTimeout(() => {
      setPhase("ready");
    }, 1680);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [phase]);

  const entraCheck = validateEntraConfig(config.entra);
  const entraCanSignIn = config.entra.enabled && entraCheck.ready;

  const handleEntraSignIn = () => {
    if (!entraCanSignIn) return;
    const state = `ds-${Date.now()}`;
    const url = buildEntraAuthorizeUrl(config.entra, { state });
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0A2618] via-[#134E2E] to-[#0F172A] text-white">
      {/* Subtle Animated Excel Grid Background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
          backgroundSize: "48px 28px",
        }}
      />

      {/* Ambient Glow Orbs */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />

      {phase === "booting" ? (
        /* STAGE 1: Animated App Launch Splash */
        <div className="relative z-10 flex w-full max-w-md flex-col items-center px-6 text-center">
          <div className="relative mb-6 animate-logo-reveal">
            <div className="relative h-28 w-28 overflow-hidden rounded-[28px] shadow-2xl ring-2 ring-white/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png"
                alt="DataSnipper for Excel Logo"
                className="h-full w-full object-cover"
              />
              {/* Live scanning cyan laser beam */}
              <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_14px_#38bdf8]" />
            </div>
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-sky-500 text-white shadow-lg ring-4 ring-[#114228]">
              <Scissors className="w-4 h-4" />
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight">
            DataSnipper <span className="text-emerald-300">for Excel</span>
          </h1>
          <p className="mt-1 text-xs text-emerald-100/80">
            Audit &amp; Finance Workpaper Simulator · OpenThai OCR 2.1.4 Ready
          </p>

          {/* Animated Boot Progress Bar */}
          <div className="mt-7 w-full max-w-xs">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                style={{ width: `${progress}%` }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-sky-400 transition-all duration-300 ease-out"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-emerald-100/80">
              <span className="truncate">{BOOT_STEPS[stepIndex]}</span>
              <span className="font-mono font-semibold">{progress}%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPhase("ready")}
            className="mt-6 text-[11px] text-white/55 hover:text-white/90 underline underline-offset-4 transition"
          >
            ข้ามแอนิเมชัน
          </button>
        </div>
      ) : (
        /* STAGE 2: Interactive Welcome & Entra ID Launch Card */
        <div className="animate-welcome-enter relative z-10 mx-4 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/70 shadow-2xl backdrop-blur-xl md:grid-cols-12">
          {/* Left Visual Showcase */}
          <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#185C37]/90 via-[#144D2E]/90 to-[#0B2D1C]/95 p-7 md:col-span-6">
            <div>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192.png"
                  alt="DataSnipper Logo"
                  className="h-12 w-12 rounded-2xl shadow-lg ring-1 ring-white/25"
                />
                <div>
                  <div className="text-lg font-bold leading-tight">
                    DataSnipper <span className="text-emerald-300">XL</span>
                  </div>
                  <div className="text-[11px] text-emerald-100/80">
                    Excel-Native Audit &amp; Document Snipping Platform
                  </div>
                </div>
              </div>

              {/* Animated Mini Live Preview */}
              <div className="animate-float-slow relative mt-6 rounded-xl border border-white/15 bg-slate-950/55 p-3.5 shadow-inner">
                <div className="flex items-center justify-between text-[10px] text-emerald-200/80 mb-2">
                  <span className="font-mono">Q1_2026_Audit_Workpaper.xlsx</span>
                  <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300 font-semibold">
                    Live Snip Link
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-[10px]">
                  {/* Mini Excel */}
                  <div className="rounded-lg border border-white/10 bg-white/95 p-2 text-slate-800 space-y-1">
                    <div className="grid grid-cols-2 gap-1 font-bold text-[#14532D] bg-emerald-100 rounded px-1 py-0.5">
                      <span>INV No</span>
                      <span className="text-right">Evidence</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 items-center rounded bg-blue-50 border-l-2 border-blue-600 px-1 py-0.5">
                      <span className="font-mono">INV-001</span>
                      <span className="text-right font-mono font-bold text-blue-700">
                        44,940.00 T
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 items-center rounded bg-rose-50 border-l-2 border-rose-600 px-1 py-0.5">
                      <span className="font-mono">INV-003</span>
                      <span className="text-right font-mono font-bold text-rose-700">
                        31,030.00 !
                      </span>
                    </div>
                  </div>
                  {/* Mini Document with scanning beam */}
                  <div className="relative overflow-hidden rounded-lg border border-white/10 bg-white/95 p-2 text-slate-700 space-y-1">
                    <div className="font-bold text-[9px] text-blue-800">
                      TAX INVOICE / ใบกำกับภาษี
                    </div>
                    <div className="text-[9px] text-slate-500">
                      Siam Tech Solutions
                    </div>
                    <div className="mt-1 rounded border border-blue-500 bg-blue-500/15 px-1.5 py-1 font-mono font-bold text-blue-800 flex items-center justify-between">
                      <span>Total:</span>
                      <span>44,940.00</span>
                    </div>
                    <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-cyan-400/80 shadow-[0_0_8px_#22d3ee]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Capabilities Highlights */}
            <div className="mt-6 grid grid-cols-2 gap-2 text-[11px] text-emerald-50/90">
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>5 Core Snips + Table</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-1.5">
                <FileScan className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span>OpenThai OCR 2.1.4</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                <span>AI Providers &amp; LLM</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-1.5">
                <Cpu className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Manual Crop (No Text)</span>
              </div>
            </div>
          </div>

          {/* Right Action & Auth Panel */}
          <div className="flex flex-col justify-between bg-white p-7 text-slate-900 md:col-span-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <span>Workspace Ready</span>
                <span>·</span>
                <span>PWA + Excel Add-in Manifest</span>
              </div>

              <h2 className="mt-3 text-xl font-bold text-slate-900">
                ยินดีต้อนรับสู่ DataSnipper Workspace
              </h2>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                เริ่มตรวจสอบเอกสารควบคู่ Excel ทันที รองรับไฟล์ PDF ที่มีและไม่มี Text Layer พร้อมเชื่อมต่อ AI Provider และ OpenThai OCR 2.1.4
              </p>

              {/* Primary Enter CTA */}
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#217346] px-4 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#185C37] transition"
                >
                  <span>เข้าสู่ Workspace ทันที</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenSettings("ai")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  <Settings2 className="w-4 h-4 text-slate-500" />
                  <span>ตั้งค่า AI Provider / OpenThai OCR 2.1.4 / Entra ID</span>
                </button>
              </div>

              {/* Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-[1px] flex-1 bg-slate-200" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Enterprise SSO
                </span>
                <div className="h-[1px] flex-1 bg-slate-200" />
              </div>

              {/* Microsoft Entra ID Prepared Box (Disabled by Default) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Shield className="w-4 h-4 text-sky-600" />
                    <span>Microsoft Entra ID (Azure AD)</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      entraCanSignIn
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {entraCanSignIn ? "Active" : "Prepared · ปิดใช้งานไว้"}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!entraCanSignIn}
                  onClick={handleEntraSignIn}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {/* Microsoft 4-color square mark */}
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
                    <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                    <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                    <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                    <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
                  </svg>
                  <span>Sign in with Microsoft Entra ID</span>
                  {!entraCanSignIn && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                </button>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {config.entra.enabled
                      ? entraCheck.ready
                        ? `Tenant: ${config.entra.tenantId}`
                        : `ขาดค่า: ${entraCheck.missingFields.join(", ")}`
                      : "เตรียม OAuth 2.0 / PKCE ไว้แล้ว ยังไม่เปิดใช้งาน"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSettings("entra")}
                    className="font-semibold text-sky-700 hover:underline whitespace-nowrap"
                  >
                    ตั้งค่า Entra ID
                  </button>
                </div>
              </div>
            </div>

            {/* Active Config Summary Footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span>
                AI: <strong className="text-slate-700">{config.ai.provider}</strong>
              </span>
              <span>
                OCR:{" "}
                <strong className="text-slate-700">
                  OpenThai {config.ocr.version} ({config.ocr.enabled ? "Ready" : "Off"})
                </strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
