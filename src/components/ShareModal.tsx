"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Radio,
  Share2,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { LOCAL_ACCOUNTS, UserAccount } from "@/lib/rbac";
import {
  serializeSharedPackage,
  ShareAccess,
  ShareEntry,
  WorkpaperSetRecord,
} from "@/lib/workpaper-sets";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  activeSet: WorkpaperSetRecord;
  currentUser: UserAccount;
  onUpdateShares: (nextShares: ShareEntry[]) => void;
}

export function ShareModal({
  open,
  onClose,
  activeSet,
  currentUser,
  onUpdateShares,
}: ShareModalProps) {
  const [selectedEmail, setSelectedEmail] = useState(
    LOCAL_ACCOUNTS.find((a) => a.id !== currentUser.id)?.email ?? ""
  );
  const [access, setAccess] = useState<ShareAccess>("edit");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const teamOptions = LOCAL_ACCOUNTS.filter((a) => a.id !== currentUser.id);

  const handleAddCollaborator = () => {
    const email = selectedEmail.trim().toLowerCase();
    if (!email) return;
    const known = LOCAL_ACCOUNTS.find((a) => a.email.toLowerCase() === email);
    const entry: ShareEntry = {
      userId: known?.id ?? `ext-${Date.now()}`,
      email,
      displayName: known?.displayName ?? email.split("@")[0],
      access,
      sharedAt: new Date().toISOString(),
    };
    const next = [
      ...activeSet.sharedWith.filter((s) => s.email.toLowerCase() !== email),
      entry,
    ];
    onUpdateShares(next);
  };

  const handleRemove = (email: string) => {
    onUpdateShares(
      activeSet.sharedWith.filter(
        (s) => s.email.toLowerCase() !== email.toLowerCase()
      )
    );
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/?skipWelcome=1&set=${encodeURIComponent(
      activeSet.id
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCollabPackage = () => {
    const json = serializeSharedPackage(activeSet);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeSet.name.replace(/[^a-zA-Z0-9ก-๙_-]/g, "_")}.dsx.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#217346] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-bold">แชร์และทำงานร่วมกัน</h2>
              <p className="text-[11px] text-emerald-100 truncate max-w-[340px]">
                {activeSet.name}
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

        <div className="p-5 space-y-4 text-xs">
          {/* Live Collaboration Indicator */}
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-900">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
            <span>
              <strong>Live Sync พร้อมทำงาน:</strong> เมื่อเปิดชุดงานเดียวกันบนหลายหน้าต่างหรือสลับบัญชีผู้สอบทาน การแก้ไขและ Snip จะซิงก์กันทันที
            </span>
          </div>

          {/* Add Collaborator */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-800">
              เพิ่มเพื่อนร่วมทีมเข้าถึงชุดงานนี้
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                list="team-emails"
                value={selectedEmail}
                onChange={(e) => setSelectedEmail(e.target.value)}
                placeholder="อีเมลเพื่อนร่วมทีม..."
                className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#217346] focus:outline-none"
              />
              <datalist id="team-emails">
                {teamOptions.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.displayName}
                  </option>
                ))}
              </datalist>

              <select
                value={access}
                onChange={(e) => setAccess(e.target.value as ShareAccess)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="edit">แก้ไขร่วมกัน</option>
                <option value="review">สอบทาน / ลงนาม</option>
                <option value="view">ดูอย่างเดียว</option>
              </select>

              <button
                type="button"
                onClick={handleAddCollaborator}
                className="inline-flex items-center gap-1 rounded-lg bg-[#217346] px-3 py-1.5 font-semibold text-white hover:bg-[#185C37]"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>เพิ่ม</span>
              </button>
            </div>
          </div>

          {/* Current Collaborators */}
          <div className="space-y-1.5">
            <div className="font-bold text-slate-700">ผู้ที่มีสิทธิ์เข้าถึง</div>
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
              <div className="flex items-center justify-between px-3 py-2 bg-slate-50/70">
                <div>
                  <div className="font-semibold text-slate-900">
                    {activeSet.ownerName}
                  </div>
                  <div className="text-[11px] text-slate-500">เจ้าของชุดงาน</div>
                </div>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  Owner
                </span>
              </div>

              {activeSet.sharedWith.length === 0 ? (
                <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                  ส่วนตัว (มีเพียงคุณที่มองเห็นชุดงานนี้)
                </div>
              ) : (
                activeSet.sharedWith.map((sh) => (
                  <div
                    key={sh.email}
                    className="flex items-center justify-between px-3 py-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">
                        {sh.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500">{sh.email}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                        {sh.access === "edit"
                          ? "แก้ไขร่วมกัน"
                          : sh.access === "review"
                          ? "สอบทาน"
                          : "ดูอย่างเดียว"}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemove(sh.email)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Link & Portable Package */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">คัดลอกลิงก์แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกลิงก์เปิดร่วมงาน</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadCollabPackage}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 font-semibold text-sky-800 hover:bg-sky-100"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ส่งออกไฟล์ชุดงาน (.dsx.json)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
