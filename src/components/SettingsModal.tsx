"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileScan,
  Loader2,
  Save,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
  AlertCircle,
} from "lucide-react";
import { FeatureFlags, ROLE_META } from "@/lib/rbac";
import {
  AI_PROVIDER_PRESETS,
  AIProviderType,
  AppIntegrationConfig,
  OPENTHAI_OCR_PRESETS,
  OpenThaiOcrMode,
} from "@/lib/ai-config";
import {
  buildEntraAuthorizeUrl,
  validateEntraConfig,
} from "@/lib/entra-config";

export type SettingsTab = "ai" | "ocr" | "entra" | "rbac";

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  config: AppIntegrationConfig;
  featureFlags: FeatureFlags;
  onSave: (next: AppIntegrationConfig, nextFlags: FeatureFlags) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  initialTab = "ai",
  config,
  featureFlags,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [draft, setDraft] = useState<AppIntegrationConfig>(config);
  const [flagsDraft, setFlagsDraft] = useState<FeatureFlags>(featureFlags);
  const [showAiKey, setShowAiKey] = useState(false);
  const [showOcrKey, setShowOcrKey] = useState(false);

  const [testingAi, setTestingAi] = useState(false);
  const [aiTestMsg, setAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [testingOcr, setTestingOcr] = useState(false);
  const [ocrTestMsg, setOcrTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setFlagsDraft(featureFlags);
      setTab(initialTab);
      setAiTestMsg(null);
      setOcrTestMsg(null);
    }
  }, [open, config, featureFlags, initialTab]);

  if (!open) return null;

  const selectProvider = (provider: AIProviderType) => {
    const preset = AI_PROVIDER_PRESETS[provider];
    setDraft((prev) => ({
      ...prev,
      ai: {
        ...prev.ai,
        provider,
        baseUrl: preset.defaultBaseUrl,
        model: preset.defaultModel,
      },
    }));
    setAiTestMsg(null);
  };

  const selectOcrMode = (mode: OpenThaiOcrMode) => {
    const preset = OPENTHAI_OCR_PRESETS[mode];
    setDraft((prev) => ({
      ...prev,
      ocr: {
        ...prev.ocr,
        mode,
        endpointUrl: preset.defaultEndpoint,
        apiKeyHeader: preset.defaultHeader,
      },
    }));
    setOcrTestMsg(null);
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setAiTestMsg(null);
    try {
      const res = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", config: draft.ai }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        sampleReply?: string;
        error?: string;
      };
      if (json.ok) {
        setAiTestMsg({
          ok: true,
          text: json.message || `เชื่อมต่อสำเร็จ (${draft.ai.model})`,
        });
      } else {
        setAiTestMsg({ ok: false, text: json.error || "Connection failed" });
      }
    } catch (err) {
      setAiTestMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setTestingAi(false);
    }
  };

  const handleTestOcr = async () => {
    setTestingOcr(true);
    setOcrTestMsg(null);
    try {
      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", config: draft.ocr }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (json.ok) {
        setOcrTestMsg({
          ok: true,
          text: json.message || "เชื่อมต่อ OpenThai OCR 2.1.4 สำเร็จ",
        });
      } else {
        setOcrTestMsg({ ok: false, text: json.error || "Unreachable" });
      }
    } catch (err) {
      setOcrTestMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setTestingOcr(false);
    }
  };

  const entraValidation = validateEntraConfig(draft.entra);
  const previewEntraUrl = entraValidation.ready
    ? buildEntraAuthorizeUrl(draft.entra, { state: "sample-state-preview" })
    : "";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between bg-[#217346] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-64.png"
              alt="Logo"
              className="h-7 w-7 rounded-lg ring-1 ring-white/25"
            />
            <div>
              <h2 className="text-sm font-bold">
                ตั้งค่าการเชื่อมต่อ AI · OpenThai OCR 2.1.4 · Microsoft Entra ID
              </h2>
              <p className="text-[11px] text-emerald-100">
                ปรับเลือก Provider API Key, Custom LLM, OpenThai OCR และตรวจสอบไฟล์ Manifest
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

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("ai")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 transition ${
              tab === "ai"
                ? "border-violet-600 text-violet-700 bg-white rounded-t"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Providers &amp; LLM</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("ocr")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 transition ${
              tab === "ocr"
                ? "border-cyan-600 text-cyan-700 bg-white rounded-t"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileScan className="w-3.5 h-3.5" />
            <span>OpenThai OCR 2.1.4</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("entra")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 transition ${
              tab === "entra"
                ? "border-sky-600 text-sky-700 bg-white rounded-t"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Entra ID &amp; Manifest</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("rbac")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 transition ${
              tab === "rbac"
                ? "border-emerald-600 text-emerald-700 bg-white rounded-t"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>RBAC &amp; ฟีเจอร์</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-auto p-5 text-xs space-y-4">
          {tab === "ai" && (
            <>
              <div>
                <div className="font-bold text-slate-800 mb-2">
                  เลือก AI Provider สำหรับ DocuMine AI และงานวิเคราะห์เอกสาร
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    Object.keys(AI_PROVIDER_PRESETS) as AIProviderType[]
                  ).map((prov) => {
                    const meta = AI_PROVIDER_PRESETS[prov];
                    const selected = draft.ai.provider === prov;
                    return (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => selectProvider(prov)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-violet-500 bg-violet-50/70 ring-1 ring-violet-400"
                            : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span>{meta.label}</span>
                          {selected && (
                            <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                          {meta.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {draft.ai.provider !== "local-heuristic" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Model Name
                      </label>
                      <input
                        type="text"
                        value={draft.ai.model}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            ai: { ...p.ai, model: e.target.value },
                          }))
                        }
                        placeholder="gpt-4o-mini / gemini-2.5-flash / qwen2.5:14b"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        API Key / Bearer Token{" "}
                        {draft.ai.provider === "custom-llm" && "(ไม่บังคับถ้า Ollama)"}
                      </label>
                      <div className="relative">
                        <input
                          type={showAiKey ? "text" : "password"}
                          value={draft.ai.apiKey}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              ai: { ...p.ai, apiKey: e.target.value },
                            }))
                          }
                          placeholder="sk-... หรือเว้นว่างเพื่อใช้ค่าจาก .env"
                          className="w-full rounded-lg border border-slate-300 bg-white pl-2.5 pr-8 py-1.5 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAiKey((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showAiKey ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Base URL (รองรับ Self-Hosted LLM / Ollama / vLLM / LiteLLM)
                    </label>
                    <input
                      type="text"
                      value={draft.ai.baseUrl}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ai: { ...p.ai, baseUrl: e.target.value },
                        }))
                      }
                      placeholder="https://api.openai.com/v1 หรือ http://localhost:11434/v1"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>

                  {draft.ai.provider === "custom-llm" && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Custom Header Name (ถ้ามี)
                        </label>
                        <input
                          type="text"
                          value={draft.ai.customHeaderName ?? ""}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              ai: { ...p.ai, customHeaderName: e.target.value },
                            }))
                          }
                          placeholder="เช่น api-key หรือ X-Org-Token"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Custom Header Value
                        </label>
                        <input
                          type="password"
                          value={draft.ai.customHeaderValue ?? ""}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              ai: { ...p.ai, customHeaderValue: e.target.value },
                            }))
                          }
                          placeholder="ค่าของ header"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
                <button
                  type="button"
                  disabled={testingAi}
                  onClick={handleTestAi}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  {testingAi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Cpu className="w-3.5 h-3.5" />
                  )}
                  <span>ทดสอบการเชื่อมต่อ AI</span>
                </button>
                {aiTestMsg && (
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      aiTestMsg.ok ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {aiTestMsg.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {aiTestMsg.text}
                  </span>
                )}
              </div>
            </>
          )}

          {tab === "ocr" && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-cyan-200 bg-cyan-50/70 p-3.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-cyan-950">
                    <span>OpenThai OCR</span>
                    <span className="rounded bg-cyan-700 px-1.5 py-0.5 font-mono text-[10px] text-white">
                      v{draft.ocr.version}
                    </span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-cyan-800 border border-cyan-200">
                      ภาษาไทย + อังกฤษ
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-cyan-900/80">
                    ใช้เมื่อลากครอบภาพบนไฟล์สแกน / รูปถ่ายใบเสร็จ หรือ PDF ที่ไม่มี Text Layer
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-cyan-950">
                  <input
                    type="checkbox"
                    checked={draft.ocr.enabled}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ocr: { ...p.ocr, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-cyan-700"
                  />
                  <span>เปิดใช้</span>
                </label>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-800">
                  โหมดการเชื่อมต่อ OpenThai OCR 2.1.4
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    Object.keys(OPENTHAI_OCR_PRESETS) as OpenThaiOcrMode[]
                  ).map((mode) => {
                    const meta = OPENTHAI_OCR_PRESETS[mode];
                    const selected = draft.ocr.mode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => selectOcrMode(mode)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-cyan-500 bg-cyan-50/50 ring-1 ring-cyan-400"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span>{meta.label}</span>
                          {selected && (
                            <CheckCircle2 className="w-4 h-4 text-cyan-600" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {meta.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Endpoint URL
                    </label>
                    <input
                      type="text"
                      value={draft.ocr.endpointUrl}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ocr: { ...p.ocr, endpointUrl: e.target.value },
                        }))
                      }
                      placeholder="http://localhost:8000/ocr"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Version Tag
                    </label>
                    <input
                      type="text"
                      value={draft.ocr.version}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ocr: { ...p.ocr, version: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Header Name
                    </label>
                    <input
                      type="text"
                      value={draft.ocr.apiKeyHeader}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ocr: { ...p.ocr, apiKeyHeader: e.target.value },
                        }))
                      }
                      placeholder="apikey หรือ Authorization"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      API Key / Token (ถ้าเครื่อง Local ไม่ได้ตั้ง auth เว้นว่างได้)
                    </label>
                    <div className="relative">
                      <input
                        type={showOcrKey ? "text" : "password"}
                        value={draft.ocr.apiKey}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            ocr: { ...p.ocr, apiKey: e.target.value },
                          }))
                        }
                        placeholder="API Key ของ OpenThai OCR หรือ iApp"
                        className="w-full rounded-lg border border-slate-300 bg-white pl-2.5 pr-8 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOcrKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showOcrKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={draft.ocr.autoRunOnNoTextLayer}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ocr: { ...p.ocr, autoRunOnNoTextLayer: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-cyan-700"
                  />
                  <span>
                    ส่งภาพไปยัง OpenThai OCR 2.1.4 อัตโนมัติทันทีเมื่อลากครอบพื้นที่ที่ไม่มี Text Layer
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
                <button
                  type="button"
                  disabled={testingOcr}
                  onClick={handleTestOcr}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3 py-1.5 font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
                >
                  {testingOcr ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileScan className="w-3.5 h-3.5" />
                  )}
                  <span>ทดสอบปลายทาง OpenThai OCR</span>
                </button>
                {ocrTestMsg && (
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      ocrTestMsg.ok ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {ocrTestMsg.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {ocrTestMsg.text}
                  </span>
                )}
              </div>
            </>
          )}

          {tab === "entra" && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
                <div>
                  <div className="font-bold text-amber-950">
                    Microsoft Entra ID (Azure AD) — Prepared Mode
                  </div>
                  <p className="mt-0.5 text-[11px] text-amber-900/80">
                    เตรียม OAuth 2.0 / OIDC PKCE Config ไว้พร้อมเปิดใช้แล้ว (ปิดอยู่เป็นค่าเริ่มต้นเพื่อให้ใช้งาน Local ได้ทันที)
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-amber-950">
                  <input
                    type="checkbox"
                    checked={draft.entra.enabled}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        entra: { ...p.entra, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-sky-700"
                  />
                  <span>{draft.entra.enabled ? "เปิดใช้งาน" : "ปิดไว้ก่อน"}</span>
                </label>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Directory (Tenant) ID
                    </label>
                    <input
                      type="text"
                      value={draft.entra.tenantId}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          entra: { ...p.entra, tenantId: e.target.value },
                        }))
                      }
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx หรือ common"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Application (Client) ID
                    </label>
                    <input
                      type="text"
                      value={draft.entra.clientId}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          entra: { ...p.entra, clientId: e.target.value },
                        }))
                      }
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Redirect URI
                  </label>
                  <input
                    type="text"
                    value={draft.entra.redirectUri}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        entra: { ...p.entra, redirectUri: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>

                <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-[11px]">
                  <div className="font-semibold text-slate-700">
                    สถานะความพร้อมของ Entra ID:
                  </div>
                  {entraValidation.ready ? (
                    <div className="mt-1 space-y-1">
                      <div className="text-emerald-700 font-medium">
                        ✓ ข้อมูลครบถ้วนพร้อมเปิดใช้งานเมื่อต้องการ
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-500">
                        {previewEntraUrl}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 text-slate-500">
                      ยังไม่ได้กรอก: {entraValidation.missingFields.join(", ")} (ตั้งค่าได้ทั้งที่นี่หรือผ่านไฟล์ <code>.env.local</code>)
                    </div>
                  )}
                </div>
              </div>

              {/* Manifest Downloads */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="font-bold text-slate-800">
                  App Manifests &amp; Icons ที่เตรียมไว้ให้แล้ว
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="/manifest.json"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="w-3.5 h-3.5 text-[#217346]" />
                    <span>PWA manifest.json</span>
                  </a>
                  <a
                    href="/excel-addin-manifest.xml"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Excel Add-in Manifest (.xml)</span>
                  </a>
                </div>
              </div>
            </>
          )}

          {tab === "rbac" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="font-bold text-emerald-950">
                  การควบคุมสิทธิ์ผู้ใช้ (RBAC) และ Feature Flags
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-900/80">
                  เมนูตั้งค่านี้แสดงเฉพาะผู้ดูแลระบบ (Admin) เท่านั้น ผู้ตรวจสอบและผู้สอบทานจะไม่เห็น API Key, ชื่อโมเดล หรือหน้าตั้งค่าระบบ
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="font-bold text-slate-800">เปิด / ปิดความสามารถในระบบ</div>
                {(
                  [
                    { key: "enableDocumentMatching", label: "Document Matching (จับคู่เอกสารอัตโนมัติ)" },
                    { key: "enableDocuMine", label: "DocuMine (ดึงข้อมูลจากชุดเอกสารอัตโนมัติ)" },
                    { key: "enableSmartAudit", label: "Smart Audit (ตรวจจับความผิดปกติ & 3-Way Match)" },
                    { key: "enableCollaboration", label: "Share & Collaborate (แชร์ชุดงานให้เพื่อนร่วมทีม)" },
                    { key: "enableExternalOcr", label: "OCR อัตโนมัติสำหรับเอกสารภาพสแกน" },
                  ] as Array<{ key: keyof FeatureFlags; label: string }>
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={flagsDraft[item.key]}
                      onChange={(e) =>
                        setFlagsDraft((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#217346]"
                    />
                  </label>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="font-bold text-slate-800">ตารางสิทธิ์แต่ละบทบาท (พร้อมเชื่อม Entra ID App Roles)</div>
                {(["auditor", "reviewer", "admin"] as const).map((r) => (
                  <div
                    key={r}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2"
                  >
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ROLE_META[r].badgeClass}`}>
                      {ROLE_META[r].label}
                    </span>
                    <span className="text-[11px] text-slate-600 text-right">
                      {ROLE_META[r].summary}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft, flagsDraft);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#217346] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#185C37]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>บันทึกการตั้งค่า</span>
          </button>
        </div>
      </div>
    </div>
  );
}
