import { NextRequest, NextResponse } from "next/server";
import type { OpenThaiOcrConfig } from "@/lib/ai-config";

interface OcrRequestBody {
  action: "test" | "ocr";
  config: OpenThaiOcrConfig;
  imageDataUrl?: string;
  task?: "text" | "table";
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; mime: string } {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid base64 image data URL");
  }
  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  return { blob: new Blob([buffer], { type: mime }), mime };
}

function normalizeOcrResponseText(payload: unknown): string {
  if (typeof payload === "string") return payload.trim();
  if (!payload || typeof payload !== "object") return "";

  const obj = payload as Record<string, unknown>;
  if (typeof obj.text === "string" && obj.text.trim()) return obj.text.trim();
  if (typeof obj.markdown === "string" && obj.markdown.trim())
    return obj.markdown.trim();
  if (typeof obj.result === "string" && obj.result.trim())
    return obj.result.trim();

  // iApp / OpenThai OCR line arrays: lines / results / data.lines / ocr_results
  const arrayCandidates = [
    obj.lines,
    obj.results,
    obj.ocr_results,
    (obj.data as Record<string, unknown> | undefined)?.lines,
    (obj.data as Record<string, unknown> | undefined)?.results,
  ];
  for (const arr of arrayCandidates) {
    if (Array.isArray(arr) && arr.length > 0) {
      const parts = arr
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const rec = item as Record<string, unknown>;
            return String(rec.text ?? rec.content ?? rec.word ?? "");
          }
          return "";
        })
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts.join("\n");
    }
  }

  if (obj.data && typeof obj.data === "object") {
    const nested = obj.data as Record<string, unknown>;
    if (typeof nested.text === "string") return nested.text.trim();
    if (typeof nested.markdown === "string") return nested.markdown.trim();
  }

  return "";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as OcrRequestBody;
    const { action, config } = body;

    if (!config) {
      return NextResponse.json(
        { ok: false, error: "Missing OpenThai OCR configuration" },
        { status: 400 }
      );
    }

    const endpoint =
      config.endpointUrl?.trim() ||
      process.env.OPENTHAI_OCR_ENDPOINT ||
      "http://localhost:8000/ocr";
    const apiKey =
      config.apiKey?.trim() || process.env.OPENTHAI_OCR_API_KEY || "";
    const keyHeader = config.apiKeyHeader?.trim() || "apikey";

    // Connectivity test
    if (action === "test") {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        // Probe base health or OPTIONS/HEAD
        const baseOrigin = new URL(endpoint).origin;
        const headers: Record<string, string> = {};
        if (apiKey) {
          headers[keyHeader] =
            keyHeader.toLowerCase() === "authorization" &&
            !apiKey.toLowerCase().startsWith("bearer ")
              ? `Bearer ${apiKey}`
              : apiKey;
        }
        const probeRes = await fetch(endpoint, {
          method: "OPTIONS",
          headers,
          signal: controller.signal,
        }).catch(() =>
          fetch(`${baseOrigin}/health`, {
            method: "GET",
            headers,
            signal: controller.signal,
          })
        );

        return NextResponse.json({
          ok: true,
          reachable: true,
          status: probeRes.status,
          version: config.version || "2.1.4",
          endpoint,
          message: `เชื่อมต่อปลายทาง ${endpoint} ได้ (HTTP ${probeRes.status})`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unreachable";
        return NextResponse.json(
          {
            ok: false,
            reachable: false,
            endpoint,
            error: `ไม่สามารถเชื่อมต่อ OpenThai OCR ${config.version || "2.1.4"} ที่ ${endpoint}: ${msg}`,
          },
          { status: 502 }
        );
      } finally {
        clearTimeout(timer);
      }
    }

    if (!body.imageDataUrl) {
      return NextResponse.json(
        { ok: false, error: "Missing cropped imageDataUrl" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      // Mode 1: OpenAI-compatible Vision API (for self-hosted VLM / OpenThai Vision)
      if (config.mode === "openai-vision") {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (apiKey) {
          headers[keyHeader] =
            keyHeader.toLowerCase() === "authorization" &&
            !apiKey.toLowerCase().startsWith("bearer ")
              ? `Bearer ${apiKey}`
              : apiKey;
        }
        const prompt =
          body.task === "table"
            ? "Extract the table in this Thai/English document crop as tab-separated lines (TSV). Output ONLY the rows with no commentary."
            : "Read all Thai and English text/numbers accurately from this cropped document image. Output ONLY the exact text with no commentary.";

        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            model: config.model || "openthai-ocr-2.1.4",
            temperature: 0,
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: prompt },
                  {
                    type: "image_url",
                    image_url: { url: body.imageDataUrl },
                  },
                ],
              },
            ],
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          throw new Error(`OCR Vision HTTP ${res.status}: ${errText.slice(0, 220)}`);
        }
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = (json.choices?.[0]?.message?.content ?? "").trim();
        return NextResponse.json({
          ok: true,
          version: config.version || "2.1.4",
          text,
        });
      }

      // Mode 2 & 3: iApp Hosted OpenThai OCR or Self-Hosted Multipart OpenThai OCR 2.1.4
      const targetUrl =
        config.mode === "iapp-hosted" &&
        body.task === "table" &&
        endpoint.endsWith("/ocr")
          ? endpoint.replace(/\/ocr$/, "/markdown")
          : endpoint;

      const { blob } = dataUrlToBlob(body.imageDataUrl);
      const form = new FormData();
      form.append("file", blob, "snip-crop.png");
      form.append("version", config.version || "2.1.4");
      form.append("lang", config.language || "th+en");

      const headers: Record<string, string> = {};
      if (apiKey) {
        headers[keyHeader] =
          keyHeader.toLowerCase() === "authorization" &&
          !apiKey.toLowerCase().startsWith("bearer ")
            ? `Bearer ${apiKey}`
            : apiKey;
      }

      const res = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(
          `OpenThai OCR ${config.version || "2.1.4"} HTTP ${res.status}: ${errText.slice(0, 220)}`
        );
      }

      const contentType = res.headers.get("content-type") ?? "";
      const payload = contentType.includes("application/json")
        ? await res.json()
        : await res.text();
      const text = normalizeOcrResponseText(payload);

      return NextResponse.json({
        ok: true,
        version: config.version || "2.1.4",
        text,
        raw: typeof payload === "object" ? payload : undefined,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "OCR request failed";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
