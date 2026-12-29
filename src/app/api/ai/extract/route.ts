import { NextRequest, NextResponse } from "next/server";
import type { AIConfig } from "@/lib/ai-config";

interface ExtractRequestBody {
  action: "test" | "extract";
  config: AIConfig;
  documentName?: string;
  documentText?: string;
  fields?: Array<{ id: string; name: string; kind: string }>;
}

function resolveKey(config: AIConfig): string {
  if (config.apiKey?.trim()) return config.apiKey.trim();
  if (config.provider === "openai") return process.env.OPENAI_API_KEY ?? "";
  if (config.provider === "gemini") return process.env.GEMINI_API_KEY ?? "";
  if (config.provider === "anthropic") return process.env.ANTHROPIC_API_KEY ?? "";
  if (config.provider === "custom-llm") return process.env.CUSTOM_LLM_API_KEY ?? "";
  return "";
}

function extractJsonObject(rawText: string): Record<string, string> {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return {};
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v !== null && v !== undefined) out[k] = String(v);
    }
    return out;
  } catch {
    return {};
  }
}

async function callProvider(
  config: AIConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const apiKey = resolveKey(config);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    if (config.provider === "openai" || config.provider === "custom-llm") {
      const base = (
        config.baseUrl?.trim() ||
        (config.provider === "custom-llm"
          ? process.env.CUSTOM_LLM_BASE_URL || "http://localhost:11434/v1"
          : "https://api.openai.com/v1")
      ).replace(/\/+$/, "");

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
      if (config.customHeaderName?.trim() && config.customHeaderValue?.trim()) {
        headers[config.customHeaderName.trim()] = config.customHeaderValue.trim();
      }

      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: config.model || "gpt-4o-mini",
          temperature: config.temperature ?? 0.1,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 240)}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content ?? "";
    }

    if (config.provider === "gemini") {
      if (!apiKey) throw new Error("Missing Gemini API Key");
      const base = (
        config.baseUrl?.trim() ||
        "https://generativelanguage.googleapis.com/v1beta"
      ).replace(/\/+$/, "");
      const model = config.model || "gemini-2.5-flash";
      const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: config.temperature ?? 0.1 },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Gemini HTTP ${res.status}: ${errBody.slice(0, 240)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    if (config.provider === "anthropic") {
      if (!apiKey) throw new Error("Missing Anthropic API Key");
      const base = (
        config.baseUrl?.trim() || "https://api.anthropic.com/v1"
      ).replace(/\/+$/, "");

      const res = await fetch(`${base}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.model || "claude-sonnet-4-20250514",
          max_tokens: 1024,
          temperature: config.temperature ?? 0.1,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Anthropic HTTP ${res.status}: ${errBody.slice(0, 240)}`);
      }
      const data = (await res.json()) as {
        content?: Array<{ text?: string }>;
      };
      return data.content?.[0]?.text ?? "";
    }

    throw new Error("Unsupported provider");
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ExtractRequestBody;
    const { action, config } = body;

    if (!config || config.provider === "local-heuristic") {
      return NextResponse.json({
        ok: true,
        provider: "local-heuristic",
        message: "Built-in Local Heuristic Engine พร้อมใช้งานแบบ Offline",
      });
    }

    if (action === "test") {
      const reply = await callProvider(
        config,
        "You are a concise health-check responder.",
        'Reply strictly with JSON: {"status":"ok"}'
      );
      return NextResponse.json({
        ok: true,
        provider: config.provider,
        model: config.model,
        sampleReply: reply.slice(0, 120),
      });
    }

    const fields = body.fields ?? [];
    const schemaLines = fields
      .map((f) => `- "${f.id}": ${f.name} (${f.kind})`)
      .join("\n");

    const systemPrompt =
      "You are an audit document extraction engine for Excel DataSnipper. Extract exact verbatim substrings from the source document. Return ONLY a flat JSON object mapping each field id to the exact string value found (or empty string if absent). No explanations.";
    const userPrompt = `Document: ${body.documentName ?? "Audit Document"}\n\nRequired JSON keys:\n${schemaLines}\n\nDocument text:\n${(body.documentText ?? "").slice(0, 12000)}`;

    const raw = await callProvider(config, systemPrompt, userPrompt);
    const extracted = extractJsonObject(raw);

    return NextResponse.json({
      ok: true,
      provider: config.provider,
      model: config.model,
      extracted,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI request failed";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
