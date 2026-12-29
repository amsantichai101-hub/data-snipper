"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from "lucide-react";

interface TourStep {
  selector: string;
  title: string;
  description: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="snip-tools"]',
    title: "1. เครื่องมือ Snip ทั้ง 5 แบบ",
    description:
      "เลือกเซลล์ใน Excel แล้วกดเลือก Text, Sum (รวมหลายจุด), Validation, Exception หรือ Table Snip (หรือกดปุ่ม 1–5) จากนั้นลากคลุมข้อความบนเอกสารด้านขวาได้เลย",
  },
  {
    selector: '[data-tour="automation-tools"]',
    title: "2. เครื่องมืออัจฉริยะ (Automation & Smart Audit)",
    description:
      "ใช้ Doc Matching จับคู่เอกสารจำนวนมากอัตโนมัติ, DocuMine ดึงข้อมูลลงชีตใหม่ และ Smart Audit ตรวจผลต่าง VAT 7% พร้อมเทียบ 3-Way Match ระหว่าง GL, ใบแจ้งหนี้ และธนาคาร",
  },
  {
    selector: '[data-tour="document-pane"]',
    title: "3. หน้าต่างเอกสารและลากครอบภาพสแกน",
    description:
      "รองรับทั้ง PDF ที่มี Text Layer และภาพสแกน/ลายมือ (ไม่มี Text Layer) คลิกที่ไฮไลต์สีบนเอกสารเพื่อกระโดดกลับไปที่เซลล์ใน Excel ได้ 2 ทาง",
  },
  {
    selector: '[data-tour="sets-button"]',
    title: "4. จัดการชุดงานส่วนตัว & กระดาษทำการเปล่า",
    description:
      "บันทึกงานแยกเป็นเซ็ตส่วนตัว หรือสร้างกระดาษทำการเปล่า (Empty) เพื่ออัปโหลดไฟล์ทำงานจริงของคุณเองได้ทันที",
  },
  {
    selector: '[data-tour="share-button"]',
    title: "5. แชร์และทำงานร่วมกันเป็นทีม",
    description:
      "แชร์ชุดงานให้ผู้ตรวจสอบหรือผู้สอบทานเข้ามาร่วมทำงานและลงนามรับรอง พร้อมซิงก์ข้อมูลและส่งออกไฟล์ชุดงานให้เพื่อนร่วมทีมได้",
  },
  {
    selector: '[data-tour="export-button"]',
    title: "6. ส่งออกเป็นไฟล์ Excel (.xlsx) พร้อม Audit Trail",
    description:
      "เมื่อตรวจสอบเสร็จ กด Export เพื่อรับไฟล์ .xlsx ที่มีทั้งสูตรคำนวณและชีต Audit_Trail บันทึกร่องรอยหลักฐานครบทุกเซลล์",
  },
];

interface UserTourOverlayProps {
  active: boolean;
  onClose: () => void;
}

export function UserTourOverlay({ active, onClose }: UserTourOverlayProps) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!active) {
      setStep(0);
      return;
    }

    const measure = () => {
      const target = document.querySelector(TOUR_STEPS[step].selector);
      if (target) {
        setRect(target.getBoundingClientRect());
      } else {
        setRect(null);
      }
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, step]);

  if (!active) return null;

  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  // Position tooltip card safely inside viewport
  const cardWidth = 340;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 700;

  let top = Math.round(vh / 2 - 90);
  let left = Math.round(vw / 2 - cardWidth / 2);

  if (rect) {
    const preferBelow = rect.bottom + 185 < vh;
    top = preferBelow
      ? Math.min(vh - 200, rect.bottom + 14)
      : Math.max(16, rect.top - 190);
    left = Math.max(16, Math.min(vw - cardWidth - 16, rect.left));
  }

  return (
    <div className="fixed inset-0 z-[70]">
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
      />

      {/* Spotlight Ring */}
      {rect && (
        <div
          style={{
            left: rect.left - 4,
            top: rect.top - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
          className="pointer-events-none fixed z-[71] rounded-xl ring-4 ring-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] transition-all duration-300"
        />
      )}

      {/* Walkthrough Card */}
      <div
        style={{ top, left, width: cardWidth }}
        className="animate-welcome-enter fixed z-[72] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#217346]">
            <Compass className="w-4 h-4" />
            <span>
              Interactive Tour ({step + 1}/{TOUR_STEPS.length})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 className="mt-2 text-sm font-bold text-slate-900">
          {current.title}
        </h3>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          {current.description}
        </p>

        {/* Progress Dots */}
        <div className="mt-3 flex items-center gap-1">
          {TOUR_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-5 bg-[#217346]" : "w-1.5 bg-slate-200"
              }`}
            />
          ))}
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ก่อนหน้า</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#217346] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#185C37]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>เริ่มใช้งานเลย</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#217346] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#185C37]"
            >
              <span>ถัดไป</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
