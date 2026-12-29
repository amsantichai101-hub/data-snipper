import { NormalizedRect } from "@/types/datasnipper";
import { parseLocaleNumber } from "./formula";
import type { TableExtractionResult } from "./snip-engine";

/**
 * Crops a normalized rectangle from a page's rendered imageDataUrl (PDF canvas or uploaded PNG/JPG)
 * into a crisp standalone PNG data URL suitable for visual preview and OpenThai OCR 2.1.4.
 */
export async function cropRegionFromDataUrl(
  imageDataUrl: string,
  rect: NormalizedRect,
  minOutputWidth = 240
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Failed to load page image for crop"));
    el.src = imageDataUrl;
  });

  const srcX = Math.max(0, Math.floor(rect.x * img.naturalWidth));
  const srcY = Math.max(0, Math.floor(rect.y * img.naturalHeight));
  const srcW = Math.max(
    4,
    Math.min(img.naturalWidth - srcX, Math.ceil(rect.width * img.naturalWidth))
  );
  const srcH = Math.max(
    4,
    Math.min(img.naturalHeight - srcY, Math.ceil(rect.height * img.naturalHeight))
  );

  // Upscale tiny crops gently so OCR reads small Thai tone marks accurately
  const scale = srcW < minOutputWidth ? Math.min(2.5, minOutputWidth / srcW) : 1;
  const dstW = Math.max(8, Math.round(srcW * scale));
  const dstH = Math.max(8, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, dstW, dstH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, dstW, dstH);

  return canvas.toDataURL("image/png");
}

/**
 * Parses OCR / manual text output (Markdown tables, TSV, pipe-separated, or multi-space columns)
 * into a structured TableExtractionResult mapped proportionally inside the user's dragged rect.
 */
export function parseDelimitedTextToTable(
  rawText: string,
  containerRect: NormalizedRect
): TableExtractionResult {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    // Skip markdown table divider lines like |---|---|
    .filter((l) => !/^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(l));

  if (rawLines.length === 0) {
    return { rows: [], columnBreaks: [] };
  }

  const parsedStrings: string[][] = rawLines.map((line) => {
    if (line.includes("|")) {
      return line
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());
    }
    if (line.includes("\t")) {
      return line.split("\t").map((c) => c.trim());
    }
    if (/\s{2,}/.test(line)) {
      return line.split(/\s{2,}/).map((c) => c.trim());
    }
    return [line];
  });

  const maxCols = Math.max(...parsedStrings.map((r) => r.length), 1);
  const rowHeight = containerRect.height / Math.max(parsedStrings.length, 1);
  const colWidth = containerRect.width / maxCols;

  const rows = parsedStrings.map((cells, rIdx) => {
    const padded = Array.from({ length: maxCols }, (_, cIdx) => cells[cIdx] ?? "");
    return padded.map((text, cIdx) => ({
      text,
      numericValue: parseLocaleNumber(text),
      rect: {
        x: containerRect.x + cIdx * colWidth,
        y: containerRect.y + rIdx * rowHeight,
        width: colWidth,
        height: rowHeight,
      },
    }));
  });

  const columnBreaks: number[] = [];
  for (let c = 1; c < maxCols; c++) {
    columnBreaks.push(containerRect.x + c * colWidth);
  }

  return { rows, columnBreaks };
}
