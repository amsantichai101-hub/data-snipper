import { describe, expect, it } from "vitest";
import {
  colIndexToLetter,
  evaluateCell,
  expandRange,
  letterToColIndex,
  parseLocaleNumber,
} from "./formula";
import {
  buildSumSnipFormula,
  extractTableInRect,
  extractTextInRect,
} from "./snip-engine";
import {
  DOCUMINE_PRESETS,
  runDocuMineExtraction,
  runDocumentMatching,
} from "./matching-engine";
import { createInitialWorkspaceState } from "./sample-data";
import { exportWorkbookToBuffer, importXlsxBufferToSheets } from "./xlsx-io";
import {
  buildEntraAuthorizeUrl,
  getDefaultEntraConfig,
  validateEntraConfig,
} from "./entra-config";
import { getDefaultIntegrationConfig } from "./ai-config";
import { parseDelimitedTextToTable } from "./image-crop";
import {
  hasPermission,
  LOCAL_ACCOUNTS,
  mapEntraClaimsToAccount,
} from "./rbac";
import {
  canUserEditSet,
  createBlankWorkspaceState,
  filterVisibleWorkpaperSets,
  parseSharedPackage,
  serializeSharedPackage,
  WorkpaperSetRecord,
} from "./workpaper-sets";
import { runSmartAuditAnalysis } from "./audit-intelligence";
import { CellData } from "@/types/datasnipper";

describe("Excel Formula Engine", () => {
  it("converts column indices and expands ranges", () => {
    expect(colIndexToLetter(0)).toBe("A");
    expect(colIndexToLetter(25)).toBe("Z");
    expect(colIndexToLetter(26)).toBe("AA");
    expect(letterToColIndex("AA")).toBe(26);
    expect(expandRange("A1:B2")).toEqual(["A1", "B1", "A2", "B2"]);
  });

  it("parses currency, accounting negatives, and percentages", () => {
    expect(parseLocaleNumber("฿44,940.00")).toBe(44940);
    expect(parseLocaleNumber("THB 1,250.50")).toBe(1250.5);
    expect(parseLocaleNumber("(1,500.00)")).toBe(-1500);
    expect(parseLocaleNumber("7%")).toBeCloseTo(0.07);
    expect(parseLocaleNumber("INV-2026-001")).toBeNull();
  });

  it("evaluates SUM, IF, arithmetic, and detects circular references", () => {
    const cells: Record<string, CellData> = {
      A1: { raw: "100" },
      A2: { raw: "250.50" },
      A3: { raw: "=SUM(A1:A2)" },
      B1: { raw: "=A3*0.07" },
      C1: { raw: '=IF(A3>300,"High","Low")' },
      D1: { raw: "=E1+1" },
      E1: { raw: "=D1+1" },
      F1: { raw: "=10/0" },
    };

    expect(evaluateCell("A3", cells).numericValue).toBeCloseTo(350.5);
    expect(evaluateCell("B1", cells).numericValue).toBeCloseTo(24.535);
    expect(evaluateCell("C1", cells).value).toBe("High");
    expect(evaluateCell("D1", cells).error).toBe("#CIRC!");
    expect(evaluateCell("F1", cells).error).toBe("#DIV/0!");
  });
});

describe("Snip Spatial Extraction Engine", () => {
  const state = createInitialWorkspaceState();
  const inv1Page = state.documents[0].pages[0];

  it("extracts exact text and number inside dragged Text Snip rect", () => {
    const result = extractTextInRect(inv1Page, {
      x: 0.75,
      y: 0.61,
      width: 0.2,
      height: 0.05,
    });
    expect(result.text).toBe("44,940.00");
    expect(result.numericValue).toBe(44940);
  });

  it("clusters rows and columns cleanly on Table Snip", () => {
    const table = extractTableInRect(inv1Page, {
      x: 0.05,
      y: 0.28,
      width: 0.9,
      height: 0.22,
    });
    // Header + 3 line items
    expect(table.rows.length).toBe(4);
    expect(table.rows[0].map((c) => c.text)).toEqual([
      "Code",
      "Description",
      "Qty",
      "Unit Price",
      "Amount (THB)",
    ]);
    expect(table.rows[1][0].text).toBe("SVC-101");
    expect(table.rows[1][4].numericValue).toBe(24000);
    expect(table.rows[3][4].numericValue).toBe(5000);
  });

  it("builds Sum Snip formula across multiple regions", () => {
    const { formula, total } = buildSumSnipFormula([
      {
        id: "r1",
        documentId: "d1",
        pageIndex: 0,
        rect: { x: 0, y: 0, width: 0.1, height: 0.02 },
        extractedText: "24,000.00",
        numericValue: 24000,
      },
      {
        id: "r2",
        documentId: "d1",
        pageIndex: 0,
        rect: { x: 0, y: 0.05, width: 0.1, height: 0.02 },
        extractedText: "13,000.00",
        numericValue: 13000,
      },
      {
        id: "r3",
        documentId: "d1",
        pageIndex: 0,
        rect: { x: 0, y: 0.1, width: 0.1, height: 0.02 },
        extractedText: "5,000.00",
        numericValue: 5000,
      },
    ]);
    expect(formula).toBe("=24000+13000+5000");
    expect(total).toBe(42000);
  });
});

describe("Document Matching & DocuMine AI Extraction", () => {
  const state = createInitialWorkspaceState();
  const sampleSheet = state.sheets[0];

  it("matches exact invoices, flags discrepancy on INV-2026-003, and flags missing INV-2026-004", () => {
    const results = runDocumentMatching(
      sampleSheet,
      state.documents,
      [
        { colIndex: 0, label: "Invoice No", kind: "text" },
        { colIndex: 2, label: "Invoice Date", kind: "date" },
        { colIndex: 3, label: "GL Amount", kind: "number" },
      ],
      1,
      4
    );

    expect(results).toHaveLength(4);
    expect(results[0].status).toBe("Matched");
    expect(results[0].documentId).toBe("doc-inv-001");

    expect(results[1].status).toBe("Matched");
    expect(results[1].documentId).toBe("doc-inv-002");

    // GL has 32530 while invoice total is 31030
    expect(results[2].status).toBe("Mismatch");
    expect(results[2].documentId).toBe("doc-inv-003");

    expect(results[3].status).toBe("Missing");
    expect(results[3].documentId).toBeNull();
  });

  it("extracts structured invoice fields with DocuMine", () => {
    const invoices = state.documents.filter((d) => d.category === "invoice");
    const rows = runDocuMineExtraction(invoices, DOCUMINE_PRESETS.invoice);
    expect(rows).toHaveLength(3);
    expect(rows[0].values.invoice_no.text).toBe("INV-2026-001");
    expect(rows[0].values.grand_total.numericValue).toBe(44940);
    expect(rows[1].values.invoice_no.text).toBe("INV-2026-002");
    expect(rows[1].values.grand_total.numericValue).toBe(19795);
    expect(rows[2].values.grand_total.numericValue).toBe(31030);
  });
});

describe("XLSX Export & Import Round-Trip", () => {
  it("exports sheets + Audit_Trail and re-imports workbook cleanly", () => {
    const state = createInitialWorkspaceState();
    const buf = exportWorkbookToBuffer(state);
    expect(buf.byteLength).toBeGreaterThan(2000);

    const imported = importXlsxBufferToSheets(buf);
    expect(imported.length).toBe(2);
    expect(imported[0].name).toBe("Testing Sample");
    expect(imported[0].cells.A2.raw).toBe("INV-2026-001");
    expect(imported[0].cells.D7.raw).toBe("=SUM(D2:D5)");
  });
});

describe("Entra ID, OpenThai OCR 2.1.4 & Manual Crop Table Parsing", () => {
  it("keeps Microsoft Entra ID disabled by default and builds valid OAuth2 PKCE URL", () => {
    const def = getDefaultEntraConfig();
    expect(def.enabled).toBe(false);
    expect(validateEntraConfig(def).ready).toBe(false);

    const configured = {
      ...def,
      enabled: true,
      tenantId: "contoso-tenant-id",
      clientId: "app-client-123",
      redirectUri: "http://localhost:3050/api/auth/callback/entra",
    };
    expect(validateEntraConfig(configured).ready).toBe(true);
    const url = buildEntraAuthorizeUrl(configured, {
      state: "st-1",
      codeChallenge: "ch-abc",
    });
    expect(url).toContain("https://login.microsoftonline.com/contoso-tenant-id/oauth2/v2.0/authorize");
    expect(url).toContain("client_id=app-client-123");
    expect(url).toContain("code_challenge_method=S256");
  });

  it("initializes OpenThai OCR 2.1.4 defaults and includes a no-text-layer Thai scan sample", () => {
    const cfg = getDefaultIntegrationConfig();
    expect(cfg.ocr.version).toBe("2.1.4");
    expect(cfg.ocr.language).toBe("th+en");
    expect(cfg.entra.enabled).toBe(false);

    const state = createInitialWorkspaceState();
    const scanDoc = state.documents.find((d) => d.id === "doc-scan-thai-001");
    expect(scanDoc).toBeDefined();
    expect(scanDoc?.pages[0].tokens.length).toBe(0);
    expect(scanDoc?.pages[0].imageDataUrl).toContain("data:image/svg+xml");
  });

  it("parses OpenThai OCR Markdown/TSV table output into linked cells", () => {
    const md = [
      "| รายการสินค้า | จำนวน | จำนวนเงิน |",
      "|---|---|---|",
      "| กระดาษ A4 | 10 | 5,500.00 |",
      "| หมึกพิมพ์ | 1 | 2,350.47 |",
    ].join("\n");
    const parsed = parseDelimitedTextToTable(md, {
      x: 0.1,
      y: 0.3,
      width: 0.8,
      height: 0.24,
    });
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[1][0].text).toBe("กระดาษ A4");
    expect(parsed.rows[1][2].numericValue).toBe(5500);
    expect(parsed.rows[2][2].numericValue).toBe(2350.47);
  });
});

describe("RBAC, User-Scoped Sets & Smart Audit Intelligence", () => {
  it("enforces Admin vs Auditor vs Reviewer permissions and maps Entra claims", () => {
    expect(hasPermission("admin", "manage_system_settings")).toBe(true);
    expect(hasPermission("auditor", "manage_system_settings")).toBe(false);
    expect(hasPermission("reviewer", "manage_system_settings")).toBe(false);
    expect(hasPermission("reviewer", "sign_off_review")).toBe(true);
    expect(hasPermission("auditor", "create_snip")).toBe(true);

    const mapped = mapEntraClaimsToAccount({
      oid: "entra-oid-99",
      name: "Somchai Audit",
      preferred_username: "somchai@corp.co.th",
      roles: ["DataSnipper.Admin"],
    });
    expect(mapped.role).toBe("admin");
    expect(mapped.authProvider).toBe("entra-id");
  });

  it("isolates workpaper sets by owner/share and round-trips shared packages", () => {
    const auditor = LOCAL_ACCOUNTS[0];
    const reviewer = LOCAL_ACCOUNTS[1];
    const admin = LOCAL_ACCOUNTS[2];

    const blank = createBlankWorkspaceState("Blank_Q2.xlsx", auditor.displayName);
    expect(blank.documents).toHaveLength(0);
    expect(Object.keys(blank.sheets[0].cells)).toHaveLength(0);

    const set1: WorkpaperSetRecord = {
      id: "set-private",
      name: "Private Auditor Set",
      ownerId: auditor.id,
      ownerName: auditor.displayName,
      updatedAt: new Date().toISOString(),
      sharedWith: [],
      state: blank,
    };
    const set2: WorkpaperSetRecord = {
      id: "set-shared",
      name: "Shared Review Set",
      ownerId: auditor.id,
      ownerName: auditor.displayName,
      updatedAt: new Date().toISOString(),
      sharedWith: [
        {
          userId: reviewer.id,
          email: reviewer.email,
          displayName: reviewer.displayName,
          access: "review",
          sharedAt: new Date().toISOString(),
        },
      ],
      state: blank,
    };

    expect(filterVisibleWorkpaperSets([set1, set2], auditor)).toHaveLength(2);
    expect(filterVisibleWorkpaperSets([set1, set2], reviewer)).toHaveLength(1);
    expect(filterVisibleWorkpaperSets([set1, set2], admin)).toHaveLength(2);
    expect(canUserEditSet(set2, reviewer)).toBe(false);
    expect(canUserEditSet(set2, auditor)).toBe(true);

    const pkg = serializeSharedPackage(set2);
    const parsed = parseSharedPackage(pkg);
    expect(parsed?.id).toBe("set-shared");
  });

  it("runs Smart Audit 3-Way Match and VAT 7% recalculation", () => {
    const state = createInitialWorkspaceState();
    const report = runSmartAuditAnalysis(state);
    expect(report.threeWayRows.length).toBeGreaterThanOrEqual(3);
    expect(report.threeWayRows[0].status).toBe("3-Way Matched");
    expect(report.threeWayRows[2].status).toBe("Amount Discrepancy");
    expect(report.findings.some((f) => f.category === "vat-math" && f.severity === "pass")).toBe(true);
    expect(report.summary.highCount).toBeGreaterThan(0);
  });
});
