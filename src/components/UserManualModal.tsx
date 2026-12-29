"use client";

import React, { useState } from "react";
import {
  BookOpen,
  BrainCircuit,
  Compass,
  Crop,
  FolderKanban,
  Scissors,
  Shield,
  Sparkles,
  X,
} from "lucide-react";

interface UserManualModalProps {
  open: boolean;
  onClose: () => void;
  onStartTour: () => void;
}

type ManualSection =
  | "start"
  | "snips"
  | "scan"
  | "automation"
  | "collab"
  | "rbac";

export function UserManualModal({
  open,
  onClose,
  onStartTour,
}: UserManualModalProps) {
  const [section, setSection] = useState<ManualSection>("start");

  if (!open) return null;

  const navItems: Array<{
    id: ManualSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "start", label: "เริ่มต้นใช้งาน", icon: <BookOpen className="w-4 h-4" /> },
    { id: "snips", label: "Snip ทั้ง 5 แบบ", icon: <Scissors className="w-4 h-4" /> },
    { id: "scan", label: "ภาพสแกน & ลายมือ", icon: <Crop className="w-4 h-4" /> },
    { id: "automation", label: "จับคู่เอกสาร & Smart Audit", icon: <BrainCircuit className="w-4 h-4" /> },
    { id: "collab", label: "ชุดงาน & แชร์ทำงานร่วมกัน", icon: <FolderKanban className="w-4 h-4" /> },
    { id: "rbac", label: "สิทธิ์การใช้งานทีม", icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#217346] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-bold">
                คู่มือการใช้งาน DataSnipper for Excel (User Manual)
              </h2>
              <p className="text-[11px] text-emerald-100">
                เรียนรู้ทุกความสามารถตั้งแต่การทำ Snip, กระทบยอดอัตโนมัติ ไปจนถึงการทำงานร่วมกัน
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartTour();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25 transition"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>เริ่ม Interactive Tour</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 hover:bg-white/15"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Navigation */}
          <nav className="w-56 shrink-0 border-r border-slate-200 bg-slate-50 p-3 space-y-1 overflow-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  section === item.id
                    ? "bg-[#217346] text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:shadow-xs"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Right Content */}
          <div className="flex-1 overflow-auto p-6 text-xs leading-relaxed text-slate-700 space-y-4">
            {section === "start" && (
              <>
                <h3 className="text-base font-bold text-slate-900">
                  โครงสร้างหน้าจอและการทำงานหลัก
                </h3>
                <p>
                  หน้าจอแบ่งเป็น 2 ฝั่งเคียงคู่กัน: <strong>ฝั่งซ้ายคือกระดาษทำการ Excel</strong> (พิมพ์สูตร `=SUM`, `=IF`, ปรับขนาดคอลัมน์, นำเข้า/ส่งออก `.xlsx` ได้จริง) และ <strong>ฝั่งขวาคือหน้าต่างเอกสารประกอบ</strong> (รองรับ PDF หลายหน้าและไฟล์รูปภาพ)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="font-bold text-slate-900">การเชื่อมโยง 2 ทาง (Audit Trail)</div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      คลิกที่เซลล์ที่มีสี Snip ใน Excel เอกสารฝั่งขวาจะสลับไฟล์ เปิดหน้า และเลื่อนไปยังจุดหลักฐานทันที หรือคลิกกรอบสีบนเอกสารเพื่อกระโดดกลับมาที่เซลล์ต้นทาง
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="font-bold text-slate-900">คีย์ลัดทำงานเร็ว</div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      กดเลข <kbd className="rounded bg-white border px-1 font-mono">1</kbd>–<kbd className="rounded bg-white border px-1 font-mono">5</kbd> เพื่อสลับเครื่องมือ Snip และกด <kbd className="rounded bg-white border px-1 font-mono">Esc</kbd> เพื่อกลับสู่โหมดเคอร์เซอร์ปกติ
                    </p>
                  </div>
                </div>
              </>
            )}

            {section === "snips" && (
              <>
                <h3 className="text-base font-bold text-slate-900">
                  เครื่องมือ Snip ทั้ง 5 แบบ
                </h3>
                <div className="space-y-2.5">
                  <div className="rounded-xl border-l-4 border-blue-600 bg-blue-50/60 p-3">
                    <div className="font-bold text-blue-900">1. Text Snip (สีน้ำเงิน · ปุ่ม 1)</div>
                    <p className="mt-0.5 text-[11px]">เลือกเซลล์ปลายทาง แล้วคลิกหรือลากคลุมข้อความ/ตัวเลขบนเอกสาร ระบบจะดึงค่าวางลงเซลล์และผูกหลักฐานให้อัตโนมัติ</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-violet-600 bg-violet-50/60 p-3">
                    <div className="font-bold text-violet-900">2. Sum Snip (สีม่วง · ปุ่ม 2)</div>
                    <p className="mt-0.5 text-[11px]">เลือกเซลล์เดียว แล้วลากคลุมตัวเลข <strong>หลายจุดต่อเนื่อง</strong> บนเอกสาร ระบบจะสร้างสูตรบวกรวมอัตโนมัติ (เช่น <code>=24000+13000+5000</code>) พร้อมไฮไลต์หลักฐานทุกจุดกลับไปยังเซลล์เดียว</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-emerald-600 bg-emerald-50/60 p-3">
                    <div className="font-bold text-emerald-900">3. Validation Snip (สีเขียว · ปุ่ม 3)</div>
                    <p className="mt-0.5 text-[11px]">ติดเครื่องหมายยืนยันความถูกต้อง <code>✓</code> ให้เซลล์ที่ตรวจสอบแล้วตรงกับเอกสารประกอบ</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-rose-600 bg-rose-50/60 p-3">
                    <div className="font-bold text-rose-900">4. Exception Snip (สีแดง · ปุ่ม 4)</div>
                    <p className="mt-0.5 text-[11px]">แจ้งรายการผิดปกติ <code>!</code> พร้อมช่องบันทึกหมายเหตุ (Auditor Note) สำหรับผู้สอบทาน</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-teal-600 bg-teal-50/60 p-3">
                    <div className="font-bold text-teal-900">5. Table Snip (สีเขียวอมฟ้า · ปุ่ม 5)</div>
                    <p className="mt-0.5 text-[11px]">เลือกเซลล์มุมซ้ายบน แล้วลากคลุมทั้งตารางในเอกสาร ระบบจะแยกแถว/คอลัมน์ให้ตรวจก่อนวางลง Excel พร้อมลิงก์หลักฐานครบทุกเซลล์</p>
                  </div>
                </div>
              </>
            )}

            {section === "scan" && (
              <>
                <h3 className="text-base font-bold text-slate-900">
                  การใช้งานกับเอกสารภาพสแกน ไม่มี Text Layer และลายมือเขียน
                </h3>
                <ol className="list-decimal pl-5 space-y-2">
                  <li>อัปโหลดไฟล์ PDF สแกน หรือภาพถ่ายใบเสร็จ (`PNG / JPG / WEBP`) ผ่านปุ่ม <strong>Import Docs</strong> หรือเปิดแท็บเอกสารภาพสแกนตัวอย่าง</li>
                  <li>เลือกเครื่องมือ Snip (1–5) แล้ว <strong>ลากครอบพื้นที่ที่ต้องการด้วยตัวเอง</strong> (หรือกดปุ่ม <strong>ลากครอบภาพ</strong> เพื่อบังคับครอบภาพเองบนจุดที่เป็นตราประทับ/ลายมือ)</li>
                  <li>ระบบจะแสดงภาพที่ครอบเฉพาะจุดนั้น พร้อม 3 ทางเลือก:
                    <ul className="list-disc pl-5 mt-1 space-y-1 text-[11px] text-slate-600">
                      <li><strong>อ่านข้อความอัตโนมัติ</strong>: เหมาะกับเอกสารพิมพ์ภาษาไทยและอังกฤษ</li>
                      <li><strong>อ่านลายมือ / หลายภาษา</strong>: เหมาะกับข้อความลายมือเขียนหรือเอกสารหลายภาษา</li>
                      <li><strong>พิมพ์หรือแก้ไขค่าเองได้ทันที</strong> พร้อมแนบหลักฐานตำแหน่งกรอบบนภาพไว้ครบถ้วน</li>
                    </ul>
                  </li>
                </ol>
              </>
            )}

            {section === "automation" && (
              <>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  <span>เครื่องมืออัจฉริยะ (Automation &amp; Smart Audit)</span>
                </h3>
                <ul className="space-y-2.5">
                  <li className="rounded-xl border border-slate-200 p-3">
                    <strong>Doc Matching (จับคู่เอกสารอัตโนมัติ):</strong> เลือกคอลัมน์ตั้งต้นใน Excel (เช่น เลขที่ใบแจ้งหนี้, วันที่, ยอดเงิน) ระบบจะค้นหาในเอกสารทั้งหมด วางยอดหลักฐาน และสร้าง Validation / Exception Snip ให้อัตโนมัติ
                  </li>
                  <li className="rounded-xl border border-slate-200 p-3">
                    <strong>DocuMine (ดึงข้อมูลจากชุดเอกสาร):</strong> กำหนดฟิลด์ที่ต้องการแล้วสแกนหลายเอกสารพร้อมกัน ระบบจะสร้างชีตใหม่ <code>DocuMine_Extract</code> พร้อมลิงก์ Snip ทุกเซลล์
                  </li>
                  <li className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <strong>Smart Audit (วิเคราะห์ความเสี่ยง &amp; 3-Way Match):</strong> ตรวจสอบยอดผลต่าง (Variance), คำนวณ VAT 7% ซ้ำทุกใบกำกับภาษี, ตรวจเอกสารซ้ำ, เทียบยอด 3 ทาง (GL ↔ ใบแจ้งหนี้ ↔ Bank Statement) และกดสร้างชีต <code>Audit_Summary</code> สรุปผลได้ในคลิกเดียว
                  </li>
                </ul>
              </>
            )}

            {section === "collab" && (
              <>
                <h3 className="text-base font-bold text-slate-900">
                  จัดการชุดงานส่วนตัว กระดาษทำการเปล่า และการแชร์ทำงานร่วมกัน
                </h3>
                <ul className="space-y-2">
                  <li><strong>ชุดงานของฉัน (Workpapers):</strong> แยกเก็บงานเป็นเซ็ต ๆ เฉพาะบัญชีของคุณ สามารถกด <strong>สร้างกระดาษทำการเปล่า (Empty)</strong> อัปโหลดเอกสารเอง ทำ Snip แล้วกด <strong>Export .xlsx</strong> ได้เลย</li>
                  <li><strong>แชร์ทำงานร่วมกัน (Share):</strong> เพิ่มอีเมลเพื่อนร่วมทีมพร้อมกำหนดสิทธิ์ (แก้ไขร่วมกัน / สอบทาน / ดูอย่างเดียว) รองรับการซิงก์แบบเรียลไทม์ระหว่างหน้าต่าง และส่งออกเป็นไฟล์ชุดงาน <code>.dsx.json</code> เพื่อส่งต่อให้ทีมเปิดทำต่อพร้อม Snip ทั้งหมดได้</li>
                  <li><strong>Export .xlsx:</strong> ดาวน์โหลดเป็นไฟล์ Excel จริงพร้อมสูตรคำนวณ และสร้างชีต <code>Audit_Trail</code> แนบประวัติ Snip ทุกจุดไว้ให้ครบ</li>
                </ul>
              </>
            )}

            {section === "rbac" && (
              <>
                <h3 className="text-base font-bold text-slate-900">
                  การแบ่งสิทธิ์การใช้งาน (Role-Based Access Control)
                </h3>
                <div className="space-y-2">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <strong>ผู้ตรวจสอบ (Auditor):</strong> แก้ไข Excel, อัปโหลดเอกสาร, ทำ Snip, ใช้เครื่องมืออัตโนมัติ, แชร์ชุดงาน และ Export `.xlsx` (เห็นเฉพาะงานของตัวเองและที่แชร์มา ไม่เห็นตั้งค่าระบบ)
                  </div>
                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                    <strong>ผู้สอบทาน (Reviewer / Manager):</strong> เปิดดูชุดงานที่แชร์มา คลิกตรวจหลักฐานทุก Snip, ดูรายงาน Smart Audit และกดลงนามรับรองสถานะ <code>Signed Off</code>
                  </div>
                  <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3">
                    <strong>ผู้ดูแลระบบ (Admin):</strong> เข้าถึงเมนูตั้งค่าระบบทั้งหมด (เชื่อมต่อ AI / OCR / Microsoft Entra ID และเปิด-ปิดฟีเจอร์)
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
