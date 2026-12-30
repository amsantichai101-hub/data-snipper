"use client";

import type { DocumentTextToken } from "@/types/datasnipper";

export interface BrowserOcrProgress {
  status: string;
  progress: number;
}

/**
 * Built-in real client-side OCR engine (Tesseract.js, Thai + English)
 * Used seamlessly whenever an external OpenThai OCR server is not yet connected,
 * so cropped regions and scanned documents genuinely read real pixels out of the box.
 */
export async function runBrowserOcrOnImage(
  imageDataUrl: string,
  lang: "tha+eng" | "eng" = "tha+eng",
  onProgress?: (p: BrowserOcrProgress) => void
): Promise<{ text: string; confidence: number }> {
  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(imageDataUrl, lang, {
    logger: (m) => {
      if (onProgress && typeof m.progress === "number") {
        onProgress({
          status: m.status || "recognizing",
          progress: Math.round(m.progress * 100),
        });
      }
    },
  });

  const cleaned = (result.data.text || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();

  return {
    text: cleaned,
    confidence: Math.round(result.data.confidence || 0) / 100,
  };
}

/**
 * Runs full-page browser OCR on a scanned image/PDF page with 0 text tokens,
 * extracting normalized word bounding boxes so click-to-snip, drag-to-snip,
 * Table Snip, and Document Matching all work natively on scanned documents!
 */
export async function scanFullPageTokensWithBrowserOcr(
  imageDataUrl: string,
  docId: string,
  pageIndex: number,
  onProgress?: (p: BrowserOcrProgress) => void
): Promise<DocumentTextToken[]> {
  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 794,
        height: img.naturalHeight || 1123,
      });
    img.onerror = () => resolve({ width: 794, height: 1123 });
    img.src = imageDataUrl;
  });

  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(imageDataUrl, "tha+eng", {
    logger: (m) => {
      if (onProgress && typeof m.progress === "number") {
        onProgress({
          status: m.status || "scanning",
          progress: Math.round(m.progress * 100),
        });
      }
    },
  });

  const tokens: DocumentTextToken[] = [];
  const data = result.data as {
    blocks?: Array<{
      paragraphs?: Array<{
        lines?: Array<{
          words?: Array<{
            text?: string;
            bbox?: { x0: number; y0: number; x1: number; y1: number };
          }>;
        }>;
      }>;
    }>;
  };

  let idx = 0;
  for (const block of data.blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const word of line.words ?? []) {
          const text = (word.text ?? "").trim();
          const b = word.bbox;
          if (!text || !b) continue;
          const x = Math.max(0, Math.min(1, b.x0 / dims.width));
          const y = Math.max(0, Math.min(1, b.y0 / dims.height));
          const width = Math.max(
            0.006,
            Math.min(1 - x, (b.x1 - b.x0) / dims.width)
          );
          const height = Math.max(
            0.008,
            Math.min(1 - y, (b.y1 - b.y0) / dims.height)
          );
          tokens.push({
            id: `${docId}-p${pageIndex}-ocr-${idx++}`,
            text,
            rect: { x, y, width, height },
            role: "value",
          });
        }
      }
    }
  }

  return tokens;
}
