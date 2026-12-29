import { EntraIdConfig, getDefaultEntraConfig } from "./entra-config";

export type AIProviderType =
  | "local-heuristic"
  | "openai"
  | "gemini"
  | "anthropic"
  | "custom-llm";

export interface AIConfig {
  provider: AIProviderType;
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  customHeaderName?: string;
  customHeaderValue?: string;
}

export type OpenThaiOcrMode =
  | "self-hosted-multipart"
  | "iapp-hosted"
  | "openai-vision";

export interface OpenThaiOcrConfig {
  enabled: boolean;
  version: string;
  mode: OpenThaiOcrMode;
  endpointUrl: string;
  apiKey: string;
  apiKeyHeader: string;
  model: string;
  language: "th+en" | "th" | "en";
  autoRunOnNoTextLayer: boolean;
}

export interface AppIntegrationConfig {
  ai: AIConfig;
  ocr: OpenThaiOcrConfig;
  entra: EntraIdConfig;
}

export const AI_PROVIDER_PRESETS: Record<
  AIProviderType,
  {
    label: string;
    description: string;
    defaultBaseUrl: string;
    defaultModel: string;
    requiresApiKey: boolean;
  }
> = {
  "local-heuristic": {
    label: "Built-in Local Engine (Offline)",
    description: "ทำงานในเครื่อง 100% ไม่ต้องใช้ API Key ใช้ Spatial & Keyword Matching",
    defaultBaseUrl: "",
    defaultModel: "datasnipper-local-v1",
    requiresApiKey: false,
  },
  openai: {
    label: "OpenAI (GPT-4o / GPT-4.1)",
    description: "เชื่อมต่อ OpenAI API สำหรับ DocuMine AI Extraction และวิเคราะห์ความผิดปกติ",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    requiresApiKey: true,
  },
  gemini: {
    label: "Google Gemini",
    description: "เชื่อมต่อ Google Gemini API (รองรับเอกสารไทย/อังกฤษแม่นยำ)",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    requiresApiKey: true,
  },
  anthropic: {
    label: "Anthropic Claude",
    description: "เชื่อมต่อ Claude Messages API สำหรับงานสอบบัญชีและการเงิน",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-20250514",
    requiresApiKey: true,
  },
  "custom-llm": {
    label: "Self-Hosted / Internal LLM (OpenAI-Compatible)",
    description: "เชื่อมต่อ LLM ภายในองค์กร เช่น Ollama, vLLM, LM Studio, LiteLLM, Azure OpenAI",
    defaultBaseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen2.5:14b",
    requiresApiKey: false,
  },
};

export const OPENTHAI_OCR_PRESETS: Record<
  OpenThaiOcrMode,
  {
    label: string;
    defaultEndpoint: string;
    defaultHeader: string;
    description: string;
  }
> = {
  "self-hosted-multipart": {
    label: "Self-Hosted OpenThai OCR 2.1.4 (Local / Docker / FastAPI)",
    defaultEndpoint: "http://localhost:8000/ocr",
    defaultHeader: "apikey",
    description: "ส่งภาพที่ลากครอบแบบ multipart/form-data (field: file) ไปยังเครื่อง OpenThai OCR 2.1.4 ของคุณ",
  },
  "iapp-hosted": {
    label: "OpenThai OCR Cloud API (api.iapp.co.th)",
    defaultEndpoint: "https://api.iapp.co.th/v3/store/ocr/document/ocr",
    defaultHeader: "apikey",
    description: "ใช้ endpoint ทางการของ OpenThai OCR (iApp) พร้อมรองรับโหมด /markdown สำหรับ Table Snip",
  },
  "openai-vision": {
    label: "OpenThai Vision / VLM (OpenAI-Compatible Vision)",
    defaultEndpoint: "http://localhost:8000/v1/chat/completions",
    defaultHeader: "Authorization",
    description: "ส่งภาพที่ลากครอบผ่าน OpenAI Vision chat/completions สำหรับเซิร์ฟเวอร์ VLM ที่โฮสต์เอง",
  },
};

export function getDefaultIntegrationConfig(): AppIntegrationConfig {
  return {
    ai: {
      provider: "local-heuristic",
      apiKey: "",
      baseUrl: "",
      model: "datasnipper-local-v1",
      temperature: 0.1,
    },
    ocr: {
      enabled: true,
      version: "2.1.4",
      mode: "self-hosted-multipart",
      endpointUrl: "http://localhost:8000/ocr",
      apiKey: "",
      apiKeyHeader: "apikey",
      model: "openthai-ocr-2.1.4",
      language: "th+en",
      autoRunOnNoTextLayer: false,
    },
    entra: getDefaultEntraConfig(),
  };
}

export const INTEGRATIONS_STORAGE_KEY = "datasnipper_integrations_v1";

export function loadIntegrationConfig(): AppIntegrationConfig {
  const defaults = getDefaultIntegrationConfig();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppIntegrationConfig>;
    return {
      ai: { ...defaults.ai, ...(parsed.ai ?? {}) },
      ocr: { ...defaults.ocr, ...(parsed.ocr ?? {}) },
      entra: { ...defaults.entra, ...(parsed.entra ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveIntegrationConfig(cfg: AppIntegrationConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}
