import {
  DocumentPage,
  DocumentTextToken,
  NormalizedRect,
  SnipRegion,
} from "@/types/datasnipper";
import { parseLocaleNumber } from "./formula";

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): NormalizedRect {
  const left = Math.max(0, Math.min(1, Math.min(x1, x2)));
  const top = Math.max(0, Math.min(1, Math.min(y1, y2)));
  const right = Math.max(0, Math.min(1, Math.max(x1, x2)));
  const bottom = Math.max(0, Math.min(1, Math.max(y1, y2)));
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function rectsOverlapRatio(
  tokenRect: NormalizedRect,
  selectionRect: NormalizedRect
): number {
  const xOverlap = Math.max(
    0,
    Math.min(
      tokenRect.x + tokenRect.width,
      selectionRect.x + selectionRect.width
    ) - Math.max(tokenRect.x, selectionRect.x)
  );
  const yOverlap = Math.max(
    0,
    Math.min(
      tokenRect.y + tokenRect.height,
      selectionRect.y + selectionRect.height
    ) - Math.max(tokenRect.y, selectionRect.y)
  );
  const overlapArea = xOverlap * yOverlap;
  const tokenArea = Math.max(tokenRect.width * tokenRect.height, 1e-6);
  return overlapArea / tokenArea;
}

export function sortTokensReadingOrder(
  tokens: DocumentTextToken[],
  lineTolerance = 0.012
): DocumentTextToken[] {
  const sorted = [...tokens].sort((a, b) => {
    const aMidY = a.rect.y + a.rect.height / 2;
    const bMidY = b.rect.y + b.rect.height / 2;
    if (Math.abs(aMidY - bMidY) <= lineTolerance) {
      return a.rect.x - b.rect.x;
    }
    return aMidY - bMidY;
  });
  return sorted;
}

export interface TextExtractionResult {
  text: string;
  tokens: DocumentTextToken[];
  numericValue: number | null;
  tightRect: NormalizedRect;
}

export function extractTextInRect(
  page: DocumentPage,
  selectionRect: NormalizedRect,
  minOverlap = 0.25
): TextExtractionResult {
  const matched = page.tokens.filter(
    (t) => rectsOverlapRatio(t.rect, selectionRect) >= minOverlap
  );

  if (matched.length === 0) {
    return {
      text: "",
      tokens: [],
      numericValue: null,
      tightRect: selectionRect,
    };
  }

  const ordered = sortTokensReadingOrder(matched);
  // Group into lines so multi-line text joins cleanly with spaces
  const lines: DocumentTextToken[][] = [];
  for (const tok of ordered) {
    const midY = tok.rect.y + tok.rect.height / 2;
    const lastLine = lines[lines.length - 1];
    if (!lastLine) {
      lines.push([tok]);
    } else {
      const refY = lastLine[0].rect.y + lastLine[0].rect.height / 2;
      if (Math.abs(midY - refY) <= 0.014) {
        lastLine.push(tok);
      } else {
        lines.push([tok]);
      }
    }
  }

  const text = lines
    .map((line) =>
      line
        .sort((a, b) => a.rect.x - b.rect.x)
        .map((t) => t.text)
        .join(" ")
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const minX = Math.min(...ordered.map((t) => t.rect.x));
  const minY = Math.min(...ordered.map((t) => t.rect.y));
  const maxX = Math.max(...ordered.map((t) => t.rect.x + t.rect.width));
  const maxY = Math.max(...ordered.map((t) => t.rect.y + t.rect.height));

  return {
    text,
    tokens: ordered,
    numericValue: parseLocaleNumber(text),
    tightRect: {
      x: Math.max(0, minX - 0.004),
      y: Math.max(0, minY - 0.003),
      width: Math.min(1, maxX - minX + 0.008),
      height: Math.min(1, maxY - minY + 0.006),
    },
  };
}

export interface TableCellExtraction {
  text: string;
  numericValue: number | null;
  rect: NormalizedRect;
}

export interface TableExtractionResult {
  rows: TableCellExtraction[][];
  columnBreaks: number[];
}

export function extractTableInRect(
  page: DocumentPage,
  selectionRect: NormalizedRect,
  customColumnBreaks?: number[]
): TableExtractionResult {
  const matched = page.tokens.filter(
    (t) => rectsOverlapRatio(t.rect, selectionRect) >= 0.25
  );
  if (matched.length === 0) {
    return { rows: [], columnBreaks: customColumnBreaks ?? [] };
  }

  // 1. Group tokens into visual rows by vertical midpoint proximity
  const byY = [...matched].sort(
    (a, b) => a.rect.y + a.rect.height / 2 - (b.rect.y + b.rect.height / 2)
  );
  const rawRows: DocumentTextToken[][] = [];
  for (const tok of byY) {
    const midY = tok.rect.y + tok.rect.height / 2;
    const last = rawRows[rawRows.length - 1];
    if (!last) {
      rawRows.push([tok]);
    } else {
      const avgY =
        last.reduce((acc, item) => acc + item.rect.y + item.rect.height / 2, 0) /
        last.length;
      if (Math.abs(midY - avgY) <= 0.015) {
        last.push(tok);
      } else {
        rawRows.push([tok]);
      }
    }
  }

  // 2. Detect vertical column gaps across all rows using 1D interval union on X
  let columnBreaks: number[];
  if (customColumnBreaks && customColumnBreaks.length > 0) {
    columnBreaks = [...customColumnBreaks].sort((a, b) => a - b);
  } else {
    const intervals = matched
      .map((t) => ({ start: t.rect.x, end: t.rect.x + t.rect.width }))
      .sort((a, b) => a.start - b.start);

    const merged: Array<{ start: number; end: number }> = [];
    for (const iv of intervals) {
      const prev = merged[merged.length - 1];
      if (!prev || iv.start > prev.end + 0.012) {
        merged.push({ ...iv });
      } else {
        prev.end = Math.max(prev.end, iv.end);
      }
    }

    columnBreaks = [];
    for (let i = 0; i < merged.length - 1; i++) {
      columnBreaks.push((merged[i].end + merged[i + 1].start) / 2);
    }
  }

  const colCount = columnBreaks.length + 1;

  // 3. Place tokens of each row into their corresponding column bucket
  const rows: TableCellExtraction[][] = rawRows.map((rowTokens) => {
    const buckets: DocumentTextToken[][] = Array.from(
      { length: colCount },
      () => []
    );

    const rowMinY = Math.min(...rowTokens.map((t) => t.rect.y));
    const rowMaxY = Math.max(...rowTokens.map((t) => t.rect.y + t.rect.height));

    for (const tok of rowTokens) {
      const midX = tok.rect.x + tok.rect.width / 2;
      let colIdx = columnBreaks.findIndex((brk) => midX < brk);
      if (colIdx === -1) colIdx = colCount - 1;
      buckets[colIdx].push(tok);
    }

    return buckets.map((bucket, colIdx) => {
      if (bucket.length === 0) {
        const left = colIdx === 0 ? selectionRect.x : columnBreaks[colIdx - 1];
        const right =
          colIdx === colCount - 1
            ? selectionRect.x + selectionRect.width
            : columnBreaks[colIdx];
        return {
          text: "",
          numericValue: null,
          rect: {
            x: left,
            y: rowMinY,
            width: Math.max(0.01, right - left),
            height: Math.max(0.01, rowMaxY - rowMinY),
          },
        };
      }
      const sorted = bucket.sort((a, b) => a.rect.x - b.rect.x);
      const text = sorted.map((t) => t.text).join(" ").trim();
      const minX = Math.min(...sorted.map((t) => t.rect.x));
      const minY = Math.min(...sorted.map((t) => t.rect.y));
      const maxX = Math.max(...sorted.map((t) => t.rect.x + t.rect.width));
      const maxY = Math.max(...sorted.map((t) => t.rect.y + t.rect.height));
      return {
        text,
        numericValue: parseLocaleNumber(text),
        rect: {
          x: Math.max(0, minX - 0.003),
          y: Math.max(0, minY - 0.002),
          width: Math.min(1, maxX - minX + 0.006),
          height: Math.min(1, maxY - minY + 0.004),
        },
      };
    });
  });

  return { rows, columnBreaks };
}

export function buildSumSnipFormula(regions: SnipRegion[]): {
  formula: string;
  total: number;
} {
  const nums = regions
    .map((r) =>
      r.numericValue !== null
        ? r.numericValue
        : parseLocaleNumber(r.extractedText)
    )
    .filter((n): n is number => n !== null);

  if (nums.length === 0) {
    return { formula: "0", total: 0 };
  }

  const total = Math.round(nums.reduce((a, b) => a + b, 0) * 1e6) / 1e6;
  if (nums.length === 1) {
    return { formula: String(nums[0]), total };
  }

  const expr = nums
    .map((n, idx) => (idx === 0 ? String(n) : n < 0 ? `${n}` : `+${n}`))
    .join("");
  return { formula: `=${expr}`, total };
}
