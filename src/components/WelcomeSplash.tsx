"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  Lock,
  Scissors,
  ShieldCheck,
  Sparkles,
  Users,
  BookOpen,
} from "lucide-react";
import { AppIntegrationConfig } from "@/lib/ai-config";
import {
  buildEntraAuthorizeUrl,
  validateEntraConfig,
} from "@/lib/entra-config";
import { LOCAL_ACCOUNTS, ROLE_META, UserAccount } from "@/lib/rbac";

interface WelcomeSplashProps {
  config: AppIntegrationConfig;
  currentUser: UserAccount;
  onSelectUser: (user: UserAccount) => void;
  onEnterWorkspace: (mode: "continue" | "blank", startTour?: boolean) => void;
}

const BOOT_STEPS = [
  "กำลังเตรียมพื้นที่ทำงาน...",
  "กำลังโหลดเครื่องมือตรวจสอบเอกสาร...",
  "พร้อมเริ่มงานแล้ว",
];

export function WelcomeSplash({
  config,
  currentUser,
  onSelectUser,
  onEnterWorkspace,
}: WelcomeSplashProps) {
  const [phase, setPhase] = useState<"booting" | "ready">("booting");
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    if (phase !== "booting") return;
    const t1 = setTimeout(() => {
      setStepIndex(1);
      setProgress(62);
    }, 380);
    const t2 = setTimeout(() => {
      setStepIndex(2);
      setProgress(100);
    }, 820);
    const t3 = setTimeout(() => {
      setPhase("ready");
    }, 1180);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase]);

  const entraCheck = validateEntraConfig(config.entra);
  const entraCanSignIn = config.entra.enabled && entraCheck.ready;

  const handleEntraSignIn = () => {
    if (!entraCanSignIn) return;
    const url = buildEntraAuthorizeUrl(config.entra, {
      state: `ds-${Date.now()}`,
    });
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0A2618] via-[#134E2E] to-[#0F172A] text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
          backgroundSize: "48px 28px",
        }}
      />

      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />

      {phase === "booting" ? (
        <div className="relative z-10 flex w-full max-w-md flex-col items-center px-6 text-center">
          <div className="relative mb-6 animate-logo-reveal">
            <div className="relative h-28 w-28 overflow-hidden rounded-[28px] shadow-2xl ring-2 ring-white/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png"
                alt="DataSnipper for Excel"
                className="h-full w-full object-cover"
              />
              <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_14px_#38bdf8]" />
            </div>
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-sky-500 text-white shadow-lg ring-4 ring-[#114228]">
              <Scissors className="w-4 h-4" />
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight">
            DataSnipper <span className="text-emerald-300">for Excel</span>
          </h1>
          <p className="mt-1 text-xs text-emerald-100/75">
            ผู้ช่วยตรวจสอบเอกสารและกระทบยอดทางการเงินภายใน Excel
          </p>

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
            className="mt-6 text-[11px] text-white/50 hover:text-white/90 transition"
          >
            ข้าม
          </button>
        </div>
      ) : (
        <div className="animate-welcome-enter relative z-10 mx-4 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/70 shadow-2xl backdrop-blur-xl md:grid-cols-12">
          {/* Left Executive Showcase */}
          <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#185C37]/92 via-[#144D2E]/92 to-[#0B2D1C]/95 p-7 md:col-span-6">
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
                    DataSnipper <span className="text-emerald-300">for Excel</span>
                  </div>
                  <div className="text-xs text-emerald-100/80">
                    Audit &amp; Finance Automation Workspace
                  </div>
                </div>
              </div>

              <div className="animate-float-slow relative mt-6 rounded-xl border border-white/15 bg-slate-950/55 p-3.5 shadow-inner">
                <div className="flex items-center justify-between text-[10px] text-emerald-200/80 mb-2">
                  <span className="font-mono">Audit_Workpaper.xlsx</span>
                  <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300 font-semibold">
                    เชื่อมหลักฐานอัตโนมัติ
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-[10px]">
                  <div className="rounded-lg border border-white/10 bg-white/95 p-2 text-slate-800 space-y-1">
                    <div className="grid grid-cols-2 gap-1 font-bold text-[#14532D] bg-emerald-100 rounded px-1 py-0.5">
                      <span>เอกสาร</span>
                      <span className="text-right">ยอดยืนยัน</span>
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
                  <div className="relative overflow-hidden rounded-lg border border-white/10 bg-white/95 p-2 text-slate-700 space-y-1">
                    <div className="font-bold text-[9px] text-blue-800">
                      ใบกำกับภาษี / TAX INVOICE
                    </div>
                    <div className="text-[9px] text-slate-500">
                      Siam Tech Solutions
                    </div>
                    <div className="mt-1 rounded border border-blue-500 bg-blue-500/15 px-1.5 py-1 font-mono font-bold text-blue-800 flex items-center justify-between">
                      <span>รวมสุทธิ:</span>
                      <span>44,940.00</span>
                    </div>
                    <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-cyan-400/80 shadow-[0_0_8px_#22d3ee]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2 text-[11px] text-emerald-50/90">
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>เชื่อมหลักฐาน 2 ทาง</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-2">
                <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                <span>ตรวจจับความผิดปกติอัจฉริยะ</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-2">
                <Users className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>แชร์และทำงานร่วมกัน</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-2">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>ร่องรอยการตรวจสอบครบถ้วน</span>
              </div>
            </div>
          </div>

          {/* Right Clean Sign-In & Role Entry */}
          <div className="flex flex-col justify-between bg-white p-7 text-slate-900 md:col-span-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                เริ่มต้นการทำงาน
              </h2>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                เลือกบัญชีผู้ใช้งานเพื่อเข้าสู่พื้นที่ทำงานส่วนตัว หรือเริ่มจากกระดาษทำการเปล่า
              </p>

              {/* Pre-Entra Account / Role Selector */}
              <div className="mt-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600">
                  เลือกบัญชีเข้าใช้งาน (Role-Based Access)
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {LOCAL_ACCOUNTS.map((acc) => {
                    const selected = acc.id === currentUser.id;
                    const roleInfo = ROLE_META[acc.role];
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onSelectUser(acc)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                          selected
                            ? "border-[#217346] bg-emerald-50/70 ring-1 ring-[#217346]/40"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              selected
                                ? "bg-[#217346] text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {acc.initials}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-slate-900">
                              {acc.displayName}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {acc.email}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${roleInfo.badgeClass}`}
                        >
                          {acc.role === "admin"
                            ? "Admin"
                            : acc.role === "reviewer"
                            ? "Reviewer"
                            : "Auditor"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("continue")}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#217346] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#185C37] transition"
                >
                  <span>เข้าสู่พื้นที่ทำงาน</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("blank")}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-[#217346]" />
                    <span>กระดาษทำการเปล่า</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("continue", true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                    <span>เริ่มพร้อมคำแนะนำ</span>
                  </button>
                </div>
              </div>

              {/* Clean Enterprise SSO Divider */}
              <div className="my-4 flex items-center gap-3">
                <div className="h-[1px] flex-1 bg-slate-200" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  บัญชีองค์กร
                </span>
                <div className="h-[1px] flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={!entraCanSignIn}
                onClick={handleEntraSignIn}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
                  <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                  <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                  <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                  <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
                </svg>
                <span>ลงชื่อเข้าใช้ด้วยบัญชีองค์กร (Microsoft)</span>
                {!entraCanSignIn && <Lock className="w-3.5 h-3.5 text-slate-400" />}
              </button>
              {!entraCanSignIn && (
                <p className="mt-1.5 text-center text-[11px] text-slate-400">
                  อยู่ระหว่างเตรียมเปิดใช้งานการยืนยันตัวตนขององค์กร
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
