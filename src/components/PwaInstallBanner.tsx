"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "datasnipper_pwa_install_dismissed_v1";

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosHint, setIsIosHint] = useState(false);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Already running as installed standalone app
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    // Register lightweight service worker required by Chrome/Edge for beforeinstallprompt
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-blocking on restricted environments
      });
    }

    const wasDismissed = window.sessionStorage.getItem(DISMISS_KEY) === "1";

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!wasDismissed) {
        setVisible(true);
      }
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    // iOS Safari fallback hint
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari && !wasDismissed) {
      setIsIosHint(true);
      setVisible(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (installed || !visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
    setVisible(false);
  };

  return (
    <div className="animate-welcome-enter fixed bottom-10 right-4 z-[55] flex w-[340px] items-start gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-192.png"
        alt="DataSnipper XL"
        className="h-11 w-11 shrink-0 rounded-xl shadow-sm ring-1 ring-slate-200"
      />
      <div className="min-w-0 flex-1 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="font-bold text-slate-900 leading-tight">
            ติดตั้งแอป DataSnipper XL
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="ปิดการแจ้งเตือนติดตั้ง"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {isIosHint && !deferredPrompt ? (
          <p className="mt-1 text-[11px] text-slate-600 leading-snug">
            แตะปุ่ม <Share className="inline w-3 h-3 text-sky-600" /> แล้วเลือก{" "}
            <strong>Add to Home Screen</strong> เพื่อเปิดใช้งานเต็มจอแบบแอป
          </p>
        ) : (
          <>
            <p className="mt-1 text-[11px] text-slate-600 leading-snug">
              ติดตั้งไว้บน Desktop / หน้าจอหลัก เพื่อเปิดทำงานเต็มจอได้เร็วขึ้นเหมือนโปรแกรมเครื่อง
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#217346] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#185C37] transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ติดตั้งเลย</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
              >
                ไว้ทีหลัง
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
