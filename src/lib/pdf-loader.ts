import {
  AuditDocument,
  DocumentPage,
  DocumentTextToken,
} from "@/types/datasnipper";

/**
 * Loads a real PDF file completely client-side using pdfjs-dist:
 * - Renders every page to a crisp PNG data URL
 * - Extracts exact text bounding boxes as NormalizedRect tokens so drag-to-snip,
 *   Table Snip, Document Matching, and DocuMine work on user-uploaded PDFs.
 */
export async function loadPdfFileAsAuditDocument(
  file: File
): Promise<AuditDocument> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const docId = `doc-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const pages: DocumentPage[] = [];
  const maxPages = Math.min(pdf.numPages, 25);

  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = Math.min(2, Math.max(1.4, 1100 / Math.max(baseViewport.width, 1)));
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");

    if (ctx) {
      await page.render({
        canvasContext: ctx,
        viewport,
      }).promise;
    }

    const imageDataUrl = canvas.toDataURL("image/png");
    const textContent = await page.getTextContent();
    const tokens: DocumentTextToken[] = [];

    textContent.items.forEach((item, idx) => {
      if (!("str" in item)) return;
      const str = item.str.trim();
      if (!str) return;

      const tx = pdfjs.Util.transform(viewport.transform, item.transform);
      const fontHeight = Math.hypot(tx[2], tx[3]) || (item.height || 12) * renderScale;
      const itemWidth = Math.max(item.width * renderScale, fontHeight * 0.5);
      const leftPx = tx[4];
      const topPx = tx[5] - fontHeight;

      const x = Math.max(0, Math.min(1, leftPx / viewport.width));
      const y = Math.max(0, Math.min(1, topPx / viewport.height));
      const width = Math.max(0.005, Math.min(1 - x, itemWidth / viewport.width));
      const height = Math.max(0.008, Math.min(1 - y, (fontHeight * 1.15) / viewport.height));

      tokens.push({
        id: `${docId}-p${p - 1}-t${idx}`,
        text: str,
        rect: { x, y, width, height },
        role: "value",
      });
    });

    pages.push({
      pageIndex: p - 1,
      width: Math.round(baseViewport.width),
      height: Math.round(baseViewport.height),
      imageDataUrl,
      tokens,
    });
  }

  return {
    id: docId,
    name: file.name,
    category: "pdf",
    mimeType: file.type || "application/pdf",
    uploadedAt: new Date().toISOString(),
    pages,
  };
}

export async function loadImageFileAsAuditDocument(
  file: File
): Promise<AuditDocument> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });

  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 794, height: img.naturalHeight || 1123 });
    img.onerror = () => resolve({ width: 794, height: 1123 });
    img.src = dataUrl;
  });

  return {
    id: `doc-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    category: "image",
    mimeType: file.type || "image/png",
    uploadedAt: new Date().toISOString(),
    pages: [
      {
        pageIndex: 0,
        width: dims.width,
        height: dims.height,
        imageDataUrl: dataUrl,
        tokens: [],
      },
    ],
  };
}
