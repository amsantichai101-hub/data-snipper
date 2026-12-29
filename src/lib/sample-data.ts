import {
  AuditDocument,
  DocumentBoxDecoration,
  DocumentLineDecoration,
  DocumentTextToken,
  SheetData,
  SnipLink,
  WorkspaceState,
} from "@/types/datasnipper";

function tok(
  id: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  role: DocumentTextToken["role"] = "value"
): DocumentTextToken {
  return { id, text, rect: { x, y, width, height }, role };
}

interface InvoiceSpec {
  id: string;
  fileName: string;
  accent: string;
  vendorName: string;
  vendorSub: string;
  taxId: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  poRef: string;
  billTo: string;
  items: Array<{
    code: string;
    desc: string;
    qty: string;
    unitPrice: string;
    amount: string;
  }>;
  subtotal: string;
  vat: string;
  grandTotal: string;
  paymentNote: string;
}

function buildInvoiceDocument(spec: InvoiceSpec): AuditDocument {
  const tokens: DocumentTextToken[] = [
    tok(`${spec.id}-title`, spec.vendorName, 0.06, 0.055, 0.52, 0.032, "title"),
    tok(`${spec.id}-sub`, spec.vendorSub, 0.06, 0.092, 0.52, 0.02, "note"),
    tok(`${spec.id}-taxlbl`, "Tax ID:", 0.06, 0.116, 0.08, 0.018, "label"),
    tok(`${spec.id}-taxval`, spec.taxId, 0.145, 0.116, 0.22, 0.018, "value"),

    tok(`${spec.id}-doctype`, "TAX INVOICE / ใบกำกับภาษี", 0.62, 0.055, 0.32, 0.03, "header"),

    // Meta grid
    tok(`${spec.id}-invlbl`, "Invoice No:", 0.62, 0.11, 0.13, 0.02, "label"),
    tok(`${spec.id}-invval`, spec.invoiceNo, 0.76, 0.11, 0.18, 0.02, "value"),

    tok(`${spec.id}-datelbl`, "Invoice Date:", 0.62, 0.14, 0.13, 0.02, "label"),
    tok(`${spec.id}-dateval`, spec.invoiceDate, 0.76, 0.14, 0.18, 0.02, "value"),

    tok(`${spec.id}-duelbl`, "Due Date:", 0.62, 0.17, 0.13, 0.02, "label"),
    tok(`${spec.id}-dueval`, spec.dueDate, 0.76, 0.17, 0.18, 0.02, "value"),

    tok(`${spec.id}-polbl`, "PO Ref:", 0.62, 0.2, 0.13, 0.02, "label"),
    tok(`${spec.id}-poval`, spec.poRef, 0.76, 0.2, 0.18, 0.02, "value"),

    // Bill to
    tok(`${spec.id}-billlbl`, "Bill To / เรียกเก็บเงินจาก:", 0.06, 0.175, 0.26, 0.02, "label"),
    tok(`${spec.id}-billval`, spec.billTo, 0.06, 0.202, 0.48, 0.022, "value"),
    tok(`${spec.id}-billaddr`, "88 Silom Road, Bang Rak, Bangkok 10500", 0.06, 0.228, 0.48, 0.018, "note"),

    // Table header
    tok(`${spec.id}-th-code`, "Code", 0.07, 0.295, 0.1, 0.022, "header"),
    tok(`${spec.id}-th-desc`, "Description", 0.19, 0.295, 0.36, 0.022, "header"),
    tok(`${spec.id}-th-qty`, "Qty", 0.58, 0.295, 0.06, 0.022, "header"),
    tok(`${spec.id}-th-unit`, "Unit Price", 0.66, 0.295, 0.12, 0.022, "header"),
    tok(`${spec.id}-th-amt`, "Amount (THB)", 0.8, 0.295, 0.14, 0.022, "header"),
  ];

  const lines: DocumentLineDecoration[] = [
    { x1: 0.06, y1: 0.155, x2: 0.94, y2: 0.155, color: "#E2E8F0", strokeWidth: 1 },
    { x1: 0.06, y1: 0.326, x2: 0.94, y2: 0.326, color: "#CBD5E1", strokeWidth: 1.5 },
  ];

  const boxes: DocumentBoxDecoration[] = [
    { rect: { x: 0.06, y: 0.285, width: 0.88, height: 0.041 }, fill: "#F1F5F9" },
  ];

  spec.items.forEach((item, idx) => {
    const y = 0.345 + idx * 0.048;
    tokens.push(
      tok(`${spec.id}-r${idx}-c0`, item.code, 0.07, y, 0.1, 0.022, "table-cell"),
      tok(`${spec.id}-r${idx}-c1`, item.desc, 0.19, y, 0.37, 0.022, "table-cell"),
      tok(`${spec.id}-r${idx}-c2`, item.qty, 0.58, y, 0.06, 0.022, "table-cell"),
      tok(`${spec.id}-r${idx}-c3`, item.unitPrice, 0.66, y, 0.12, 0.022, "table-cell"),
      tok(`${spec.id}-r${idx}-c4`, item.amount, 0.8, y, 0.13, 0.022, "table-cell")
    );
    lines.push({
      x1: 0.06,
      y1: y + 0.033,
      x2: 0.94,
      y2: y + 0.033,
      color: "#F1F5F9",
      strokeWidth: 1,
    });
  });

  const summaryStartY = 0.37 + spec.items.length * 0.048 + 0.03;
  boxes.push({
    rect: { x: 0.56, y: summaryStartY - 0.015, width: 0.38, height: 0.145 },
    fill: "#F8FAFC",
    stroke: "#E2E8F0",
    radius: 6,
  });

  tokens.push(
    tok(`${spec.id}-sublbl`, "Subtotal:", 0.58, summaryStartY, 0.16, 0.022, "label"),
    tok(`${spec.id}-subval`, spec.subtotal, 0.78, summaryStartY, 0.15, 0.022, "value"),
    tok(`${spec.id}-vatlbl`, "VAT 7%:", 0.58, summaryStartY + 0.036, 0.16, 0.022, "label"),
    tok(`${spec.id}-vatval`, spec.vat, 0.78, summaryStartY + 0.036, 0.15, 0.022, "value"),
    tok(`${spec.id}-totlbl`, "Grand Total:", 0.58, summaryStartY + 0.078, 0.17, 0.026, "header"),
    tok(`${spec.id}-totval`, spec.grandTotal, 0.77, summaryStartY + 0.078, 0.16, 0.026, "total"),

    tok(`${spec.id}-paylbl`, "Payment Instructions:", 0.06, summaryStartY + 0.17, 0.25, 0.02, "label"),
    tok(`${spec.id}-payval`, spec.paymentNote, 0.06, summaryStartY + 0.198, 0.85, 0.02, "note"),
    tok(`${spec.id}-sig`, "Authorized Signature: _____________________   Audit Copy", 0.06, 0.88, 0.7, 0.02, "note")
  );

  lines.push({
    x1: 0.58,
    y1: summaryStartY + 0.068,
    x2: 0.92,
    y2: summaryStartY + 0.068,
    color: "#CBD5E1",
    strokeWidth: 1.5,
  });

  return {
    id: spec.id,
    name: spec.fileName,
    category: "invoice",
    mimeType: "application/pdf",
    uploadedAt: "2026-03-31T09:00:00.000Z",
    pages: [
      {
        pageIndex: 0,
        width: 794,
        height: 1123,
        accentColor: spec.accent,
        boxes,
        lines,
        tokens,
      },
    ],
  };
}

function buildBankStatementDocument(): AuditDocument {
  const page1Tokens: DocumentTextToken[] = [
    tok("bs-title", "KASIKORN CORPORATE BANK PCL.", 0.06, 0.055, 0.52, 0.032, "title"),
    tok("bs-sub", "Monthly Corporate Account Statement / รายการเดินบัญชีนิติบุคคล", 0.06, 0.092, 0.65, 0.02, "note"),
    tok("bs-acct-lbl", "Account No:", 0.06, 0.135, 0.14, 0.02, "label"),
    tok("bs-acct-val", "088-2-91450-3", 0.21, 0.135, 0.2, 0.02, "value"),
    tok("bs-period-lbl", "Statement Period:", 0.56, 0.135, 0.18, 0.02, "label"),
    tok("bs-period-val", "01/03/2026 - 31/03/2026", 0.75, 0.135, 0.2, 0.02, "value"),
    tok("bs-open-lbl", "Opening Balance:", 0.06, 0.168, 0.17, 0.02, "label"),
    tok("bs-open-val", "450,000.00", 0.24, 0.168, 0.15, 0.02, "value"),
    tok("bs-close-lbl", "Closing Balance:", 0.56, 0.168, 0.17, 0.02, "label"),
    tok("bs-close-val", "354,235.00", 0.75, 0.168, 0.17, 0.024, "total"),

    // Header
    tok("bs-th-date", "Date", 0.07, 0.235, 0.12, 0.022, "header"),
    tok("bs-th-ref", "Reference", 0.2, 0.235, 0.17, 0.022, "header"),
    tok("bs-th-desc", "Transaction Details", 0.38, 0.235, 0.32, 0.022, "header"),
    tok("bs-th-debit", "Debit (THB)", 0.72, 0.235, 0.11, 0.022, "header"),
    tok("bs-th-bal", "Balance", 0.84, 0.235, 0.1, 0.022, "header"),
  ];

  const txns = [
    ["2026-03-08", "INV-2026-001", "Wire Transfer - Siam Tech Solutions", "44,940.00", "405,060.00"],
    ["2026-03-14", "INV-2026-002", "Wire Transfer - CloudNova Infra", "19,795.00", "385,265.00"],
    ["2026-03-22", "INV-2026-003", "Wire Transfer - Bangkok Logistics", "31,030.00", "354,235.00"],
    ["2026-03-28", "FEE-2026-03", "Corporate Wire Bank Fee", "150.00", "354,085.00"],
    ["2026-03-30", "INT-2026-03", "Interest Credit Refund Adjustment", "150.00", "354,235.00"],
  ];

  const lines: DocumentLineDecoration[] = [
    { x1: 0.06, y1: 0.21, x2: 0.94, y2: 0.21, color: "#CBD5E1", strokeWidth: 1 },
    { x1: 0.06, y1: 0.265, x2: 0.94, y2: 0.265, color: "#94A3B8", strokeWidth: 1.5 },
  ];

  txns.forEach((row, idx) => {
    const y = 0.288 + idx * 0.052;
    page1Tokens.push(
      tok(`bs-r${idx}-c0`, row[0], 0.07, y, 0.12, 0.022, "table-cell"),
      tok(`bs-r${idx}-c1`, row[1], 0.2, y, 0.16, 0.022, "table-cell"),
      tok(`bs-r${idx}-c2`, row[2], 0.38, y, 0.33, 0.022, "table-cell"),
      tok(`bs-r${idx}-c3`, row[3], 0.72, y, 0.11, 0.022, "table-cell"),
      tok(`bs-r${idx}-c4`, row[4], 0.84, y, 0.1, 0.022, "table-cell")
    );
    lines.push({
      x1: 0.06,
      y1: y + 0.036,
      x2: 0.94,
      y2: y + 0.036,
      color: "#F1F5F9",
      strokeWidth: 1,
    });
  });

  page1Tokens.push(
    tok("bs-sum-lbl", "Total Vendor Disbursements (Page 1):", 0.38, 0.6, 0.34, 0.024, "header"),
    tok("bs-sum-val", "95,765.00", 0.73, 0.6, 0.15, 0.024, "total"),
    tok("bs-p1-foot", "Page 1 of 2 — Verified Bank Electronic Statement", 0.06, 0.91, 0.55, 0.02, "note")
  );

  const page2Tokens: DocumentTextToken[] = [
    tok("bs2-title", "KASIKORN CORPORATE BANK PCL. (Page 2)", 0.06, 0.055, 0.58, 0.03, "title"),
    tok("bs2-sub", "Monthly Reconciliation Summary / สรุปรายการกระทบยอดประจำเดือนมีนาคม 2026", 0.06, 0.095, 0.72, 0.02, "note"),
    tok("bs2-l1", "Total Outbound Wire Transfers (3 Vendors):", 0.06, 0.17, 0.45, 0.022, "label"),
    tok("bs2-v1", "95,765.00", 0.55, 0.17, 0.16, 0.022, "value"),
    tok("bs2-l2", "Total Bank Charges:", 0.06, 0.215, 0.45, 0.022, "label"),
    tok("bs2-v2", "150.00", 0.55, 0.215, 0.16, 0.022, "value"),
    tok("bs2-l3", "Audit Confirmation Code:", 0.06, 0.27, 0.32, 0.022, "label"),
    tok("bs2-v3", "KBANK-AUD-2026-Q1-8891", 0.4, 0.27, 0.32, 0.022, "value"),
    tok("bs2-foot", "Page 2 of 2 — End of Statement", 0.06, 0.91, 0.4, 0.02, "note"),
  ];

  return {
    id: "doc-bank-mar2026",
    name: "Bank_Statement_Mar2026.pdf",
    category: "bank-statement",
    mimeType: "application/pdf",
    uploadedAt: "2026-03-31T09:05:00.000Z",
    pages: [
      {
        pageIndex: 0,
        width: 794,
        height: 1123,
        accentColor: "#15803D",
        boxes: [
          { rect: { x: 0.06, y: 0.225, width: 0.88, height: 0.04 }, fill: "#ECFDF5" },
          { rect: { x: 0.36, y: 0.585, width: 0.58, height: 0.055 }, fill: "#F0FDF4", stroke: "#BBF7D0", radius: 6 },
        ],
        lines,
        tokens: page1Tokens,
      },
      {
        pageIndex: 1,
        width: 794,
        height: 1123,
        accentColor: "#15803D",
        boxes: [
          { rect: { x: 0.05, y: 0.145, width: 0.89, height: 0.18 }, fill: "#F8FAFC", stroke: "#E2E8F0", radius: 6 },
        ],
        lines: [],
        tokens: page2Tokens,
      },
    ],
  };
}

function buildScannedThaiReceiptDocument(): AuditDocument {
  // Embedded crisp SVG-as-image with ZERO text tokens to demonstrate
  // freehand manual crop + OpenThai OCR 2.1.4 when a document has NO text layer.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123" viewBox="0 0 794 1123">
    <rect width="794" height="1123" fill="#FAF8F3"/>
    <rect x="48" y="44" width="698" height="1035" rx="8" fill="#FFFFFF" stroke="#D6D3CD" stroke-width="2"/>
    <rect x="48" y="44" width="698" height="14" fill="#0F766E"/>
    <g font-family="Segoe UI, Tahoma, sans-serif" fill="#1E293B">
      <text x="86" y="114" font-size="24" font-weight="700" fill="#0F766E">บริษัท สยามออฟฟิศ ซัพพลาย จำกัด (สำเนาสแกน)</text>
      <text x="86" y="144" font-size="14" fill="#64748B">ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ (Scanned Image · No Text Layer)</text>
      <text x="86" y="172" font-size="14" fill="#475569">เลขประจำตัวผู้เสียภาษี: 0105560012948</text>
      <line x1="86" y1="196" x2="708" y2="196" stroke="#CBD5E1" stroke-width="1.5" stroke-dasharray="6 4"/>
      <text x="86" y="232" font-size="15" font-weight="600">เลขที่ใบเสร็จ: REC-2026-089</text>
      <text x="456" y="232" font-size="15" font-weight="600">วันที่: 25/03/2026</text>
      <text x="86" y="262" font-size="14" fill="#475569">ผู้ซื้อ: บริษัท เอเพ็กซ์ ไฟแนนเชียล กรุ๊ป จำกัด (มหาชน)</text>
      <rect x="86" y="294" width="622" height="40" fill="#F1F5F9"/>
      <text x="102" y="320" font-size="14" font-weight="700">รายการสินค้า</text>
      <text x="440" y="320" font-size="14" font-weight="700">จำนวน</text>
      <text x="580" y="320" font-size="14" font-weight="700">จำนวนเงิน (บาท)</text>
      <text x="102" y="372" font-size="15">1. กระดาษถ่ายเอกสาร A4 Double A (กล่อง)</text>
      <text x="452" y="372" font-size="15">10</text>
      <text x="595" y="372" font-size="15" font-family="Consolas, monospace">5,500.00</text>
      <line x1="86" y1="392" x2="708" y2="392" stroke="#E2E8F0"/>
      <text x="102" y="432" font-size="15">2. หมึกพิมพ์เลเซอร์สีดำ HP 76A</text>
      <text x="456" y="432" font-size="15">1</text>
      <text x="595" y="432" font-size="15" font-family="Consolas, monospace">2,350.47</text>
      <line x1="86" y1="454" x2="708" y2="454" stroke="#E2E8F0"/>
      <rect x="410" y="492" width="298" height="142" rx="8" fill="#F8FAFC" stroke="#CBD5E1"/>
      <text x="432" y="528" font-size="15" fill="#475569">ยอดก่อนภาษี:</text>
      <text x="585" y="528" font-size="15" font-family="Consolas, monospace">7,850.47</text>
      <text x="432" y="564" font-size="15" fill="#475569">ภาษีมูลค่าเพิ่ม 7%:</text>
      <text x="595" y="564" font-size="15" font-family="Consolas, monospace">549.53</text>
      <line x1="430" y1="584" x2="688" y2="584" stroke="#94A3B8"/>
      <text x="432" y="618" font-size="18" font-weight="700" fill="#0F172A">รวมสุทธิ:</text>
      <text x="572" y="618" font-size="19" font-weight="700" font-family="Consolas, monospace" fill="#0F766E">8,400.00</text>
      <g transform="rotate(-8 230 570)">
        <rect x="108" y="524" width="224" height="72" rx="10" fill="none" stroke="#DC2626" stroke-width="3.5" opacity="0.72"/>
        <text x="132" y="564" font-size="22" font-weight="700" fill="#DC2626" opacity="0.78">ชำระเงินแล้ว / PAID</text>
        <text x="152" y="584" font-size="12" fill="#DC2626" opacity="0.78">25 MAR 2026 · CASH/QR</text>
      </g>
      <text x="86" y="720" font-size="13" fill="#64748B">หมายเหตุ: เอกสารตัวอย่างนี้เป็นภาพสแกนที่ไม่มี Text Layer — เลือก Snip 1-5 แล้วลากครอบเองเพื่อสแกนด้วย OpenThai OCR 2.1.4 หรือกรอกค่าเองได้ทันที</text>
    </g>
  </svg>`;

  const imageDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  return {
    id: "doc-scan-thai-001",
    name: "Scan_Receipt_Thai_NoTextLayer.png",
    category: "receipt",
    mimeType: "image/png",
    uploadedAt: "2026-03-31T09:10:00.000Z",
    pages: [
      {
        pageIndex: 0,
        width: 794,
        height: 1123,
        imageDataUrl,
        tokens: [],
      },
    ],
  };
}

export function createSampleDocuments(): AuditDocument[] {
  const inv1 = buildInvoiceDocument({
    id: "doc-inv-001",
    fileName: "INV-2026-001_SiamTech.pdf",
    accent: "#1D4ED8",
    vendorName: "SIAM TECH SOLUTIONS CO., LTD.",
    vendorSub: "Enterprise IT Consulting & Audit Automation Partner",
    taxId: "0105561088412",
    invoiceNo: "INV-2026-001",
    invoiceDate: "2026-03-05",
    dueDate: "2026-04-04",
    poRef: "PO-2026-104",
    billTo: "Apex Financial Group Public Co., Ltd.",
    items: [
      { code: "SVC-101", desc: "ERP Ledger Integration Setup", qty: "1", unitPrice: "24,000.00", amount: "24,000.00" },
      { code: "SVC-102", desc: "API Security Audit & Hardening", qty: "2", unitPrice: "6,500.00", amount: "13,000.00" },
      { code: "SVC-103", desc: "On-site Staff Training Workshop", qty: "1", unitPrice: "5,000.00", amount: "5,000.00" },
    ],
    subtotal: "42,000.00",
    vat: "2,940.00",
    grandTotal: "44,940.00",
    paymentNote: "Kasikorn Bank A/C 099-1-44210-8 — Please quote INV-2026-001 on transfer slip.",
  });

  const inv2 = buildInvoiceDocument({
    id: "doc-inv-002",
    fileName: "INV-2026-002_CloudNova.pdf",
    accent: "#6D28D9",
    vendorName: "CLOUDNOVA INFRASTRUCTURE LTD.",
    vendorSub: "Managed Cloud Hosting & Compliance Vault",
    taxId: "0105563091204",
    invoiceNo: "INV-2026-002",
    invoiceDate: "2026-03-12",
    dueDate: "2026-04-11",
    poRef: "PO-2026-109",
    billTo: "Apex Financial Group Public Co., Ltd.",
    items: [
      { code: "CLD-201", desc: "Production Cluster (March 2026)", qty: "1", unitPrice: "12,500.00", amount: "12,500.00" },
      { code: "CLD-202", desc: "Encrypted Audit Archive Storage 4TB", qty: "2", unitPrice: "3,000.00", amount: "6,000.00" },
    ],
    subtotal: "18,500.00",
    vat: "1,295.00",
    grandTotal: "19,795.00",
    paymentNote: "SCB Corporate A/C 405-2-78911-0 — Payment settled via K-Corporate wire.",
  });

  const inv3 = buildInvoiceDocument({
    id: "doc-inv-003",
    fileName: "INV-2026-003_BangkokLogistics.pdf",
    accent: "#B45309",
    vendorName: "BANGKOK EXPRESS LOGISTICS CO., LTD.",
    vendorSub: "Nationwide Cold-Chain & Document Courier",
    taxId: "0105559044721",
    invoiceNo: "INV-2026-003",
    invoiceDate: "2026-03-19",
    dueDate: "2026-04-18",
    poRef: "PO-2026-115",
    billTo: "Apex Financial Group Public Co., Ltd.",
    items: [
      { code: "LOG-301", desc: "Regional Warehouse Freight Batch A", qty: "4", unitPrice: "5,250.00", amount: "21,000.00" },
      { code: "LOG-302", desc: "Customs Clearance & Insurance", qty: "1", unitPrice: "8,000.00", amount: "8,000.00" },
    ],
    subtotal: "29,000.00",
    vat: "2,030.00",
    grandTotal: "31,030.00",
    paymentNote: "Bangkok Bank A/C 101-8-66120-5 — NOTE: Credit memo #CM-09 applied (-1,500 THB).",
  });

  const bank = buildBankStatementDocument();
  const scannedThai = buildScannedThaiReceiptDocument();
  return [inv1, inv2, inv3, bank, scannedThai];
}

export function createInitialWorkspaceState(): WorkspaceState {
  const documents = createSampleDocuments();
  const inv1 = documents[0];
  const inv1TotalTok = inv1.pages[0].tokens.find((t) => t.id === "doc-inv-001-totval")!;
  const inv1NoTok = inv1.pages[0].tokens.find((t) => t.id === "doc-inv-001-invval")!;
  const inv1Row0Amt = inv1.pages[0].tokens.find((t) => t.id === "doc-inv-001-r0-c4")!;
  const inv1Row1Amt = inv1.pages[0].tokens.find((t) => t.id === "doc-inv-001-r1-c4")!;
  const inv1Row2Amt = inv1.pages[0].tokens.find((t) => t.id === "doc-inv-001-r2-c4")!;

  const initialSnips: SnipLink[] = [
    {
      id: "snip-init-1",
      type: "text",
      sheetId: "sheet-sample",
      cellKey: "E2",
      label: "INV-2026-001 Grand Total",
      createdAt: "2026-03-31T09:15:00.000Z",
      createdBy: "Senior Auditor",
      source: "manual",
      regions: [
        {
          id: "reg-init-1",
          documentId: inv1.id,
          pageIndex: 0,
          rect: inv1TotalTok.rect,
          extractedText: inv1TotalTok.text,
          numericValue: 44940,
        },
      ],
    },
    {
      id: "snip-init-2",
      type: "validation",
      sheetId: "sheet-sample",
      cellKey: "G2",
      label: "Verified Invoice Ref INV-2026-001",
      note: "Agreed invoice number and total to original tax invoice.",
      createdAt: "2026-03-31T09:16:00.000Z",
      createdBy: "Senior Auditor",
      source: "manual",
      regions: [
        {
          id: "reg-init-2",
          documentId: inv1.id,
          pageIndex: 0,
          rect: inv1NoTok.rect,
          extractedText: inv1NoTok.text,
          numericValue: null,
        },
      ],
    },
    {
      id: "snip-init-3",
      type: "sum",
      sheetId: "sheet-recon",
      cellKey: "C3",
      label: "Sum of 3 Line Items (INV-2026-001)",
      createdAt: "2026-03-31T09:18:00.000Z",
      createdBy: "Senior Auditor",
      source: "manual",
      regions: [
        {
          id: "reg-init-3a",
          documentId: inv1.id,
          pageIndex: 0,
          rect: inv1Row0Amt.rect,
          extractedText: inv1Row0Amt.text,
          numericValue: 24000,
        },
        {
          id: "reg-init-3b",
          documentId: inv1.id,
          pageIndex: 0,
          rect: inv1Row1Amt.rect,
          extractedText: inv1Row1Amt.text,
          numericValue: 13000,
        },
        {
          id: "reg-init-3c",
          documentId: inv1.id,
          pageIndex: 0,
          rect: inv1Row2Amt.rect,
          extractedText: inv1Row2Amt.text,
          numericValue: 5000,
        },
      ],
    },
  ];

  const headerStyle = {
    bold: true,
    bgColor: "#E6F4EA",
    textColor: "#14532D",
    align: "center" as const,
  };

  const testingSampleSheet: SheetData = {
    id: "sheet-sample",
    name: "Testing Sample",
    rowCount: 40,
    colCount: 14,
    colWidths: {
      0: 102,
      1: 170,
      2: 88,
      3: 105,
      4: 108,
      5: 84,
      6: 96,
      7: 175,
    },
    cells: {
      A1: { raw: "Invoice No", style: headerStyle },
      B1: { raw: "Vendor Name", style: headerStyle },
      C1: { raw: "Invoice Date", style: headerStyle },
      D1: { raw: "GL Amount (THB)", style: headerStyle },
      E1: { raw: "Snipped Evidence", style: headerStyle },
      F1: { raw: "Variance", style: headerStyle },
      G1: { raw: "Audit Status", style: headerStyle },
      H1: { raw: "Auditor Notes", style: headerStyle },

      A2: { raw: "INV-2026-001" },
      B2: { raw: "SIAM TECH SOLUTIONS CO., LTD." },
      C2: { raw: "2026-03-05", style: { align: "center" } },
      D2: { raw: "44940", style: { numFmt: "currency", align: "right" } },
      E2: { raw: "44940", style: { numFmt: "currency", align: "right" }, snipIds: ["snip-init-1"] },
      F2: { raw: "=D2-E2", style: { numFmt: "currency", align: "right" } },
      G2: { raw: "Verified", style: { align: "center", bold: true, textColor: "#15803D" }, snipIds: ["snip-init-2"] },
      H2: { raw: "Matched to INV-2026-001" },

      A3: { raw: "INV-2026-002" },
      B3: { raw: "CLOUDNOVA INFRASTRUCTURE LTD." },
      C3: { raw: "2026-03-12", style: { align: "center" } },
      D3: { raw: "19795", style: { numFmt: "currency", align: "right" } },
      E3: { raw: "", style: { numFmt: "currency", align: "right" } },
      F3: { raw: "=D3-E3", style: { numFmt: "currency", align: "right" } },
      G3: { raw: "Pending", style: { align: "center" } },
      H3: { raw: "ลองใช้ Text Snip หรือ Document Matching" },

      A4: { raw: "INV-2026-003" },
      B4: { raw: "BANGKOK EXPRESS LOGISTICS CO., LTD." },
      C4: { raw: "2026-03-19", style: { align: "center" } },
      D4: { raw: "32530", style: { numFmt: "currency", align: "right" } },
      E4: { raw: "", style: { numFmt: "currency", align: "right" } },
      F4: { raw: "=D4-E4", style: { numFmt: "currency", align: "right" } },
      G4: { raw: "Pending", style: { align: "center" } },
      H4: { raw: "ยอด GL สูงกว่าใบกำกับภาษี 1,500 บาท" },

      A5: { raw: "INV-2026-004" },
      B5: { raw: "NORTHERN OFFICE SUPPLY LTD." },
      C5: { raw: "2026-03-25", style: { align: "center" } },
      D5: { raw: "8400", style: { numFmt: "currency", align: "right" } },
      E5: { raw: "", style: { numFmt: "currency", align: "right" } },
      F5: { raw: "=D5-E5", style: { numFmt: "currency", align: "right" } },
      G5: { raw: "Pending", style: { align: "center" } },
      H5: { raw: "ไม่มีเอกสารประกอบ (Missing Evidence)" },

      A7: { raw: "TOTAL SAMPLE", style: { bold: true, bgColor: "#F8FAFC" } },
      D7: { raw: "=SUM(D2:D5)", style: { bold: true, numFmt: "currency", align: "right", bgColor: "#F8FAFC" } },
      E7: { raw: "=SUM(E2:E5)", style: { bold: true, numFmt: "currency", align: "right", bgColor: "#F8FAFC" } },
      F7: { raw: "=SUM(F2:F5)", style: { bold: true, numFmt: "currency", align: "right", bgColor: "#F8FAFC" } },
      G7: { raw: '=IF(F7=0,"Reconciled","Check Variance")', style: { bold: true, align: "center", bgColor: "#F8FAFC" } },
    },
  };

  const reconSheet: SheetData = {
    id: "sheet-recon",
    name: "Sum & Table Snip",
    rowCount: 40,
    colCount: 12,
    colWidths: { 0: 140, 1: 230, 2: 135, 3: 135, 4: 135 },
    cells: {
      A1: { raw: "Workpaper", style: headerStyle },
      B1: { raw: "Audit Procedure", style: headerStyle },
      C1: { raw: "Snipped Sum", style: headerStyle },
      D1: { raw: "Document Subtotal", style: headerStyle },
      E1: { raw: "Check", style: headerStyle },

      A3: { raw: "WP-SUM-01" },
      B3: { raw: "Recalculate INV-2026-001 line items (Sum Snip)" },
      C3: { raw: "=24000+13000+5000", style: { numFmt: "currency", align: "right" }, snipIds: ["snip-init-3"] },
      D3: { raw: "42000", style: { numFmt: "currency", align: "right" } },
      E3: { raw: '=IF(C3=D3,"OK","DIFF")', style: { align: "center", bold: true } },

      A6: { raw: "TABLE SNIP AREA", style: { bold: true, bgColor: "#CCFBF1", textColor: "#115E59" } },
      B6: { raw: "เลือกเซลล์ A7 แล้วใช้ Table Snip ลากคลุมตารางในเอกสารได้เลย", style: { italic: true, textColor: "#475569" } },
    },
  };

  return {
    workbookName: "Q1_2026_Audit_Workpaper.xlsx",
    sheets: [testingSampleSheet, reconSheet],
    activeSheetId: testingSampleSheet.id,
    documents,
    activeDocumentId: inv1.id,
    activePageIndex: 0,
    snips: initialSnips,
    signOff: {
      preparedBy: "Senior Auditor",
      reviewedBy: "Audit Manager",
      status: "In Review",
      notes: "Sample Q1 2026 vendor expense testing workpaper.",
    },
  };
}
