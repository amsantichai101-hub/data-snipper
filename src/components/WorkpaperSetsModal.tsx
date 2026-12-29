"use client";

import React, { useRef, useState } from "react";
import {
  FilePlus2,
  FolderKanban,
  FolderOpen,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { UserAccount } from "@/lib/rbac";
import {
  filterVisibleWorkpaperSets,
  WorkpaperSetRecord,
} from "@/lib/workpaper-sets";

interface WorkpaperSetsModalProps {
  open: boolean;
  onClose: () => void;
  sets: WorkpaperSetRecord[];
  activeSetId: string;
  currentUser: UserAccount;
  currentWorkbookName: string;
  onOpenSet: (setId: string) => void;
  onCreateBlankSet: (name: string) => void;
  onCreateDemoSet: () => void;
  onSaveAsNewSet: (name: string) => void;
  onDeleteSet: (setId: string) => void;
  onImportSharedPackage: (file: File) => void;
}

export function WorkpaperSetsModal({
  open,
  onClose,
  sets,
  activeSetId,
  currentUser,
  currentWorkbookName,
  onOpenSet,
  onCreateBlankSet,
  onCreateDemoSet,
  onSaveAsNewSet,
  onDeleteSet,
  onImportSharedPackage,
}: WorkpaperSetsModalProps) {
  const [newName, setNewName] = useState("");
  const pkgInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const visibleSets = filterVisibleWorkpaperSets(sets, currentUser);
  const mySets = visibleSets.filter((s) => s.ownerId === currentUser.id);
  const sharedWithMe = visibleSets.filter((s) => s.ownerId !== currentUser.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <input
        ref={pkgInputRef}
        type="file"
        accept=".json,.dsx.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportSharedPackage(f);
            e.target.value = "";
          }
        }}
      />

      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#217346] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-bold">ชุดงานของฉัน (Workpaper Sets)</h2>
              <p className="text-[11px] text-emerald-100">
                บัญชีปัจจุบัน: {currentUser.displayName} · แสดงเฉพาะชุดงานส่วนตัวและที่แชร์ให้คุณ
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

        <div className="flex-1 overflow-auto p-5 space-y-5 text-xs">
          {/* Quick Creation Actions */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
            <div className="font-bold text-slate-800">
              สร้างหรือบันทึกชุดงานใหม่
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`ชื่อชุดงาน เช่น ${currentWorkbookName.replace(/\.xlsx$/i, "")}_Set2`}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#217346] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const clean =
                    newName.trim() || `Workpaper_${new Date().toISOString().slice(0, 10)}`;
                  onSaveAsNewSet(clean);
                  setNewName("");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#217346] px-3 py-1.5 font-semibold text-white hover:bg-[#185C37]"
              >
                <Save className="w-3.5 h-3.5" />
                <span>บันทึกเซ็ตปัจจุบัน</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const clean =
                    newName.trim() || `Blank_Workpaper_${mySets.length + 1}.xlsx`;
                  onCreateBlankSet(clean);
                  setNewName("");
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>สร้างกระดาษทำการเปล่า (Empty)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreateDemoSet();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>เพิ่มชุดตัวอย่าง (Demo)</span>
              </button>
              <button
                type="button"
                onClick={() => pkgInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 font-semibold text-sky-800 hover:bg-sky-100"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>นำเข้าไฟล์แชร์ (.dsx.json)</span>
              </button>
            </div>
          </div>

          {/* My Private Sets */}
          <div className="space-y-2">
            <div className="font-bold text-slate-800">
              ชุดงานส่วนตัวของฉัน ({mySets.length})
            </div>
            {mySets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-400">
                ยังไม่มีชุดงานที่บันทึกไว้ กด &quot;บันทึกเซ็ตปัจจุบัน&quot; หรือ &quot;สร้างกระดาษทำการเปล่า&quot; ได้เลย
              </div>
            ) : (
              mySets.map((set) => {
                const isActive = set.id === activeSetId;
                return (
                  <div
                    key={set.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      isActive
                        ? "border-[#217346] bg-emerald-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold text-slate-900">
                          {set.name}
                        </span>
                        {isActive && (
                          <span className="rounded-full bg-[#217346] px-2 py-0.5 text-[10px] font-semibold text-white">
                            กำลังเปิดอยู่
                          </span>
                        )}
                        {set.sharedWith.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                            <Users className="w-3 h-3" /> แชร์แล้ว {set.sharedWith.length}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {set.state.sheets.length} ชีต · {set.state.documents.length} เอกสาร ·{" "}
                        {set.state.snips.length} snips · อัปเดต{" "}
                        {new Date(set.updatedAt).toLocaleString("th-TH")}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenSet(set.id);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#217346] px-2.5 py-1.5 font-semibold text-white hover:bg-[#185C37]"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>เปิด</span>
                        </button>
                      )}
                      {mySets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteSet(set.id)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          title="ลบชุดงานนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Shared with Me */}
          <div className="space-y-2">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-sky-600" />
              <span>แชร์กับฉัน ({sharedWithMe.length})</span>
            </div>
            {sharedWithMe.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-400">
                ยังไม่มีชุดงานที่เพื่อนร่วมทีมแชร์มาให้คุณ
              </div>
            ) : (
              sharedWithMe.map((set) => {
                const isActive = set.id === activeSetId;
                return (
                  <div
                    key={set.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      isActive
                        ? "border-sky-500 bg-sky-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {set.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        เจ้าของ: {set.ownerName} · {set.state.snips.length} snips
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenSet(set.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>เปิดร่วมงาน</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
