export type SnipType = "text" | "sum" | "validation" | "exception" | "table";

export interface NormalizedRect {
  /** Left edge in 0..1 relative to page width */
  x: number;
  /** Top edge in 0..1 relative to page height */
  y: number;
  /** Width in 0..1 relative to page width */
  width: number;
  /** Height in 0..1 relative to page height */
  height: number;
}

export interface SnipRegion {
  id: string;
  documentId: string;
  pageIndex: number;
  rect: NormalizedRect;
  extractedText: string;
  numericValue: number | null;
}

export interface SnipLink {
  id: string;
  type: SnipType;
  sheetId: string;
  cellKey: string;
  regions: SnipRegion[];
  label: string;
  note?: string;
  createdAt: string;
  createdBy: string;
  source: "manual" | "document-matching" | "documine" | "table-snip";
  confidence?: number;
}

export type NumberFormat = "general" | "currency" | "percent" | "integer";

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  bgColor?: string;
  textColor?: string;
  numFmt?: NumberFormat;
}

export interface CellData {
  raw: string;
  style?: CellStyle;
  snipIds?: string[];
  comment?: string;
}

export interface SheetData {
  id: string;
  name: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<number, number>;
  cells: Record<string, CellData>;
}

export interface DocumentTextToken {
  id: string;
  text: string;
  rect: NormalizedRect;
  role?: "title" | "header" | "label" | "value" | "table-cell" | "total" | "note";
}

export interface DocumentLineDecoration {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  strokeWidth?: number;
}

export interface DocumentBoxDecoration {
  rect: NormalizedRect;
  fill?: string;
  stroke?: string;
  radius?: number;
}

export interface DocumentPage {
  pageIndex: number;
  width: number;
  height: number;
  /** Rendered PNG/JPEG data URL for uploaded PDF pages or image files */
  imageDataUrl?: string;
  /** Accent color for vector-rendered built-in sample docs */
  accentColor?: string;
  /** Background/structural boxes for crisp built-in sample documents */
  boxes?: DocumentBoxDecoration[];
  /** Divider lines for built-in sample documents */
  lines?: DocumentLineDecoration[];
  /** Extracted or predefined text tokens with exact normalized bounding boxes */
  tokens: DocumentTextToken[];
}

export type DocumentCategory =
  | "invoice"
  | "bank-statement"
  | "purchase-order"
  | "receipt"
  | "pdf"
  | "image";

export interface AuditDocument {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  uploadedAt: string;
  pages: DocumentPage[];
}

export interface SignOffState {
  preparedBy: string;
  reviewedBy: string;
  status: "Draft" | "In Review" | "Signed Off";
  signedAt?: string;
  notes: string;
}

export interface WorkspaceState {
  workbookName: string;
  sheets: SheetData[];
  activeSheetId: string;
  documents: AuditDocument[];
  activeDocumentId: string;
  activePageIndex: number;
  snips: SnipLink[];
  signOff: SignOffState;
}

export interface DocumentMatchColumnInput {
  colIndex: number;
  label: string;
  kind: "text" | "number" | "date";
}

export interface DocumentMatchRowResult {
  rowIndex: number;
  status: "Matched" | "Partial" | "Mismatch" | "Missing";
  documentId: string | null;
  documentName: string;
  pageIndex: number;
  confidence: number;
  matchedFields: Array<{
    colIndex: number;
    label: string;
    expected: string;
    found: string;
    isMatch: boolean;
    region: SnipRegion | null;
  }>;
}

export interface DocuMineFieldDef {
  id: string;
  name: string;
  keywords: string[];
  kind: "invoice_no" | "date" | "currency" | "tax_id" | "vendor" | "text";
}

export interface DocuMineRowResult {
  documentId: string;
  documentName: string;
  pageIndex: number;
  values: Record<
    string,
    {
      text: string;
      numericValue: number | null;
      region: SnipRegion | null;
      confidence: number;
    }
  >;
}

export const SNIP_META: Record<
  SnipType,
  {
    label: string;
    thaiLabel: string;
    color: string;
    bgSoft: string;
    borderColor: string;
    badgeText: string;
    shortcut: string;
  }
> = {
  text: {
    label: "Text Snip",
    thaiLabel: "ตัดข้อความ/ตัวเลข",
    color: "#2563EB",
    bgSoft: "rgba(37, 99, 235, 0.14)",
    borderColor: "#2563EB",
    badgeText: "T",
    shortcut: "1",
  },
  sum: {
    label: "Sum Snip",
    thaiLabel: "ตัดและรวมยอดอัตโนมัติ",
    color: "#7C3AED",
    bgSoft: "rgba(124, 58, 237, 0.14)",
    borderColor: "#7C3AED",
    badgeText: "Σ",
    shortcut: "2",
  },
  validation: {
    label: "Validation Snip",
    thaiLabel: "ยืนยันความถูกต้อง",
    color: "#16A34A",
    bgSoft: "rgba(22, 163, 74, 0.15)",
    borderColor: "#16A34A",
    badgeText: "✓",
    shortcut: "3",
  },
  exception: {
    label: "Exception Snip",
    thaiLabel: "แจ้งรายการผิดปกติ",
    color: "#DC2626",
    bgSoft: "rgba(220, 38, 38, 0.15)",
    borderColor: "#DC2626",
    badgeText: "!",
    shortcut: "4",
  },
  table: {
    label: "Table Snip",
    thaiLabel: "ตัดทั้งตารางลง Excel",
    color: "#0D9488",
    bgSoft: "rgba(13, 148, 136, 0.14)",
    borderColor: "#0D9488",
    badgeText: "⊞",
    shortcut: "5",
  },
};
