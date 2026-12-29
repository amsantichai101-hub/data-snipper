"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AuditDocument,
  CellData,
  CellStyle,
  DocuMineFieldDef,
  DocuMineRowResult,
  DocumentMatchRowResult,
  NormalizedRect,
  SheetData,
  SNIP_META,
  SnipLink,
  SnipRegion,
  SnipType,
  WorkspaceState,
} from "@/types/datasnipper";
import { createInitialWorkspaceState } from "@/lib/sample-data";
import { makeCellKey, parseCellKey } from "@/lib/formula";
import { buildSumSnipFormula, TableExtractionResult } from "@/lib/snip-engine";
import {
  loadImageFileAsAuditDocument,
  loadPdfFileAsAuditDocument,
} from "@/lib/pdf-loader";
import {
  downloadWorkbookAsXlsx,
  importXlsxBufferToSheets,
} from "@/lib/xlsx-io";
import { ExcelRibbon, RibbonTab } from "./ExcelRibbon";
import { SpreadsheetGrid } from "./SpreadsheetGrid";
import { DocumentViewer } from "./DocumentViewer";
import { DocumentMatchingModal, DocuMineModal } from "./AutomationModals";
import { AuditTrailDrawer } from "./AuditTrailDrawer";
import { WelcomeSplash } from "./WelcomeSplash";
import { SettingsModal, SettingsTab } from "./SettingsModal";
import { PwaInstallBanner } from "./PwaInstallBanner";
import {
  AppIntegrationConfig,
  getDefaultIntegrationConfig,
  loadIntegrationConfig,
  saveIntegrationConfig,
} from "@/lib/ai-config";

const STORAGE_KEY = "datasnipper_excel_workspace_v1";

export function DataSnipperWorkspace() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    createInitialWorkspaceState()
  );
  const [hydrated, setHydrated] = useState(false);

  const [ribbonTab, setRibbonTab] = useState<RibbonTab>("datasnipper");
  const [activeSnipTool, setActiveSnipTool] = useState<SnipType | null>(null);
  const [selectedCell, setSelectedCell] = useState<string>("E3");
  const [activeSnipId, setActiveSnipId] = useState<string | null>(null);

  const [splitPercent, setSplitPercent] = useState<number>(54);
  const [docMatchingOpen, setDocMatchingOpen] = useState(false);
  const [docuMineOpen, setDocuMineOpen] = useState(false);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [showWelcome, setShowWelcome] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("ai");
  const [integrations, setIntegrations] = useState<AppIntegrationConfig>(() =>
    getDefaultIntegrationConfig()
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3400);
  }, []);

  // Hydrate persisted state & integration configs from localStorage once on mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("skipWelcome") === "1") {
        setShowWelcome(false);
      }
      setIntegrations(loadIntegrationConfig());

      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkspaceState;
        if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
          setWorkspace(parsed);
        }
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist lightweight state updates to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const serialized = JSON.stringify(workspace);
      if (serialized.length < 4_200_000) {
        window.localStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Quota exceeded (e.g. large uploaded PDFs) - keep in memory safely
    }
  }, [workspace, hydrated]);

  // Global keyboard shortcuts (1-5 Snip tools, Escape to exit Snip mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        setActiveSnipTool(null);
        return;
      }
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;

      const shortcutMap: Record<string, SnipType> = {
        "1": "text",
        "2": "sum",
        "3": "validation",
        "4": "exception",
        "5": "table",
      };
      if (shortcutMap[e.key]) {
        const tool = shortcutMap[e.key];
        setActiveSnipTool((prev) => (prev === tool ? null : tool));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeSheet = useMemo(
    () =>
      workspace.sheets.find((s) => s.id === workspace.activeSheetId) ??
      workspace.sheets[0],
    [workspace.sheets, workspace.activeSheetId]
  );

  const snipCounts = useMemo(() => {
    const counts: Record<SnipType, number> = {
      text: 0,
      sum: 0,
      validation: 0,
      exception: 0,
      table: 0,
    };
    for (const s of workspace.snips) {
      counts[s.type]++;
    }
    return counts;
  }, [workspace.snips]);

  const selectedCellSnips = useMemo(
    () =>
      workspace.snips.filter(
        (s) => s.sheetId === activeSheet.id && s.cellKey === selectedCell
      ),
    [workspace.snips, activeSheet.id, selectedCell]
  );

  const updateActiveSheet = useCallback(
    (updater: (sheet: SheetData) => SheetData) => {
      setWorkspace((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) =>
          s.id === prev.activeSheetId ? updater(s) : s
        ),
      }));
    },
    []
  );

  const handleUpdateCellRaw = useCallback(
    (cellKey: string, raw: string) => {
      updateActiveSheet((sheet) => {
        const existing = sheet.cells[cellKey] ?? { raw: "" };
        return {
          ...sheet,
          cells: {
            ...sheet.cells,
            [cellKey]: { ...existing, raw },
          },
        };
      });
    },
    [updateActiveSheet]
  );

  const handleApplyCellStyle = useCallback(
    (patch: Partial<CellStyle>) => {
      updateActiveSheet((sheet) => {
        const existing = sheet.cells[selectedCell] ?? { raw: "" };
        return {
          ...sheet,
          cells: {
            ...sheet.cells,
            [selectedCell]: {
              ...existing,
              style: { ...existing.style, ...patch },
            },
          },
        };
      });
    },
    [updateActiveSheet, selectedCell]
  );

  const handleResizeColumn = useCallback(
    (colIndex: number, width: number) => {
      updateActiveSheet((sheet) => ({
        ...sheet,
        colWidths: { ...sheet.colWidths, [colIndex]: width },
      }));
    },
    [updateActiveSheet]
  );

  const handleAddSheet = useCallback(() => {
    const newId = `sheet-${Date.now()}`;
    const newSheet: SheetData = {
      id: newId,
      name: `Sheet${workspace.sheets.length + 1}`,
      rowCount: 40,
      colCount: 14,
      colWidths: { 0: 140, 1: 180, 2: 120, 3: 120 },
      cells: {},
    };
    setWorkspace((prev) => ({
      ...prev,
      sheets: [...prev.sheets, newSheet],
      activeSheetId: newId,
    }));
    setSelectedCell("A1");
    showToast(`เพิ่มชีตใหม่ "${newSheet.name}" แล้ว`);
  }, [workspace.sheets.length, showToast]);

  const handleFocusSnip = useCallback((snip: SnipLink) => {
    setActiveSnipId(snip.id);
    const first = snip.regions[0];
    if (first) {
      setWorkspace((prev) => ({
        ...prev,
        activeDocumentId: first.documentId,
        activePageIndex: first.pageIndex,
      }));
    }
  }, []);

  const handleSelectSnipFromDocument = useCallback((snip: SnipLink) => {
    setActiveSnipId(snip.id);
    setSelectedCell(snip.cellKey);
    setWorkspace((prev) => ({
      ...prev,
      activeSheetId: snip.sheetId,
    }));
  }, []);

  const handleDeleteSnip = useCallback(
    (snipId: string) => {
      setWorkspace((prev) => {
        const target = prev.snips.find((s) => s.id === snipId);
        const nextSnips = prev.snips.filter((s) => s.id !== snipId);
        const nextSheets = prev.sheets.map((sheet) => {
          if (!target || sheet.id !== target.sheetId) return sheet;
          const cell = sheet.cells[target.cellKey];
          if (!cell) return sheet;
          return {
            ...sheet,
            cells: {
              ...sheet.cells,
              [target.cellKey]: {
                ...cell,
                snipIds: (cell.snipIds ?? []).filter((id) => id !== snipId),
              },
            },
          };
        });
        return { ...prev, snips: nextSnips, sheets: nextSheets };
      });
      if (activeSnipId === snipId) setActiveSnipId(null);
      showToast("ลบ Snip ออกจากเซลล์แล้ว");
    },
    [activeSnipId, showToast]
  );

  const handleUpdateSnipNote = useCallback((snipId: string, note: string) => {
    setWorkspace((prev) => ({
      ...prev,
      snips: prev.snips.map((s) => (s.id === snipId ? { ...s, note } : s)),
    }));
  }, []);

  const handleCreateSnipFromRect = useCallback(
    (
      type: SnipType,
      documentId: string,
      pageIndex: number,
      rect: NormalizedRect,
      extractedText: string,
      numericValue: number | null,
      note?: string
    ) => {
      const region: SnipRegion = {
        id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        documentId,
        pageIndex,
        rect,
        extractedText,
        numericValue,
      };

      const targetSheetId = workspace.activeSheetId;
      const targetCellKey = selectedCell;

      let createdOrUpdatedId = "";

      setWorkspace((prev) => {
        const existingSum =
          type === "sum"
            ? prev.snips.find(
                (s) =>
                  s.sheetId === targetSheetId &&
                  s.cellKey === targetCellKey &&
                  s.type === "sum"
              )
            : undefined;

        let nextSnips: SnipLink[];
        let newCellRaw: string;
        let stylePatch: Partial<CellStyle> = {};

        if (existingSum) {
          createdOrUpdatedId = existingSum.id;
          const combinedRegions = [...existingSum.regions, region];
          const { formula } = buildSumSnipFormula(combinedRegions);
          newCellRaw = formula;
          stylePatch = { numFmt: "currency", align: "right" };
          nextSnips = prev.snips.map((s) =>
            s.id === existingSum.id
              ? { ...s, regions: combinedRegions }
              : s
          );
        } else {
          const snipId = `snip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          createdOrUpdatedId = snipId;
          const newSnip: SnipLink = {
            id: snipId,
            type,
            sheetId: targetSheetId,
            cellKey: targetCellKey,
            regions: [region],
            label: `${SNIP_META[type].label} (${extractedText.slice(0, 28)})`,
            note,
            createdAt: new Date().toISOString(),
            createdBy: prev.signOff.preparedBy || "Auditor",
            source: "manual",
          };

          // Replace previous snip on same cell so each cell has a clean primary link
          nextSnips = [
            ...prev.snips.filter(
              (s) =>
                !(s.sheetId === targetSheetId && s.cellKey === targetCellKey)
            ),
            newSnip,
          ];

          const currentSheet = prev.sheets.find((s) => s.id === targetSheetId);
          const currentRaw = currentSheet?.cells[targetCellKey]?.raw ?? "";

          if (type === "sum") {
            const { formula } = buildSumSnipFormula([region]);
            newCellRaw = formula;
            stylePatch = { numFmt: "currency", align: "right" };
          } else if (type === "validation") {
            newCellRaw = currentRaw || "Verified";
            stylePatch = { bold: true, textColor: "#15803D" };
          } else if (type === "exception") {
            newCellRaw = currentRaw || extractedText || "Exception";
            stylePatch = { bold: true, textColor: "#B91C1C" };
          } else {
            // Text Snip
            if (numericValue !== null) {
              newCellRaw = String(numericValue);
              stylePatch = {
                numFmt: /[.,]\d{2}$/.test(extractedText.trim())
                  ? "currency"
                  : "general",
                align: "right",
              };
            } else {
              newCellRaw = extractedText;
            }
          }
        }

        const nextSheets = prev.sheets.map((sheet) => {
          if (sheet.id !== targetSheetId) return sheet;
          const prevCell = sheet.cells[targetCellKey] ?? { raw: "" };
          return {
            ...sheet,
            cells: {
              ...sheet.cells,
              [targetCellKey]: {
                ...prevCell,
                raw: newCellRaw,
                style: { ...prevCell.style, ...stylePatch },
                snipIds: [createdOrUpdatedId],
              },
            },
          };
        });

        return {
          ...prev,
          sheets: nextSheets,
          snips: nextSnips,
        };
      });

      setActiveSnipId(createdOrUpdatedId);
      showToast(
        `${SNIP_META[type].label} → ${targetCellKey}: ${extractedText}`
      );
    },
    [workspace.activeSheetId, selectedCell, showToast]
  );

  const handleApplyTableSnip = useCallback(
    (
      documentId: string,
      pageIndex: number,
      table: TableExtractionResult
    ) => {
      const anchor = parseCellKey(selectedCell) ?? { col: 0, row: 0 };
      const targetSheetId = workspace.activeSheetId;
      const now = new Date().toISOString();

      let createdCount = 0;

      setWorkspace((prev) => {
        const addedSnips: SnipLink[] = [];
        const newCellsPatch: Record<string, CellData> = {};
        const replacedKeys = new Set<string>();

        table.rows.forEach((row, rOffset) => {
          row.forEach((cellVal, cOffset) => {
            if (!cellVal.text) return;
            const cellKey = makeCellKey(anchor.col + cOffset, anchor.row + rOffset);
            replacedKeys.add(cellKey);
            const snipId = `snip-tbl-${Date.now()}-${rOffset}-${cOffset}-${Math.random()
              .toString(36)
              .slice(2, 5)}`;

            addedSnips.push({
              id: snipId,
              type: "table",
              sheetId: targetSheetId,
              cellKey,
              label: `Table Snip [${rOffset + 1},${cOffset + 1}]`,
              createdAt: now,
              createdBy: prev.signOff.preparedBy || "Auditor",
              source: "table-snip",
              regions: [
                {
                  id: `reg-${snipId}`,
                  documentId,
                  pageIndex,
                  rect: cellVal.rect,
                  extractedText: cellVal.text,
                  numericValue: cellVal.numericValue,
                },
              ],
            });

            newCellsPatch[cellKey] = {
              raw:
                cellVal.numericValue !== null
                  ? String(cellVal.numericValue)
                  : cellVal.text,
              style:
                rOffset === 0
                  ? { bold: true, bgColor: "#CCFBF1", textColor: "#115E59" }
                  : cellVal.numericValue !== null
                  ? { numFmt: "currency", align: "right" }
                  : undefined,
              snipIds: [snipId],
            };
            createdCount++;
          });
        });

        const nextSnips = [
          ...prev.snips.filter(
            (s) => !(s.sheetId === targetSheetId && replacedKeys.has(s.cellKey))
          ),
          ...addedSnips,
        ];

        const nextSheets = prev.sheets.map((sheet) => {
          if (sheet.id !== targetSheetId) return sheet;
          return {
            ...sheet,
            rowCount: Math.max(sheet.rowCount, anchor.row + table.rows.length + 10),
            colCount: Math.max(
              sheet.colCount,
              anchor.col + (table.rows[0]?.length ?? 1) + 4
            ),
            cells: {
              ...sheet.cells,
              ...newCellsPatch,
            },
          };
        });

        return {
          ...prev,
          sheets: nextSheets,
          snips: nextSnips,
        };
      });

      showToast(
        `Table Snip วางข้อมูล ${table.rows.length} แถว (${createdCount} เซลล์พร้อมลิงก์หลักฐาน)`
      );
    },
    [selectedCell, workspace.activeSheetId, showToast]
  );

  const handleApplyDocumentMatches = useCallback(
    (results: DocumentMatchRowResult[]) => {
      const targetSheetId = workspace.activeSheetId;
      const now = new Date().toISOString();

      setWorkspace((prev) => {
        const addedSnips: SnipLink[] = [];
        const replacedKeys = new Set<string>();
        const cellsPatch: Record<string, CellData> = {};

        for (const r of results) {
          const evKey = makeCellKey(4, r.rowIndex); // Col E: Snipped Evidence
          const statusKey = makeCellKey(6, r.rowIndex); // Col G: Audit Status
          const noteKey = makeCellKey(7, r.rowIndex); // Col H: Auditor Notes

          const amountField = r.matchedFields.find((f) =>
            /amount|total|gl|ยอด/i.test(f.label)
          );
          const anchorField = r.matchedFields[0];

          if (amountField?.region) {
            replacedKeys.add(evKey);
            const snipId = `snip-dm-ev-${Date.now()}-${r.rowIndex}`;
            addedSnips.push({
              id: snipId,
              type: r.status === "Mismatch" ? "exception" : "text",
              sheetId: targetSheetId,
              cellKey: evKey,
              label: `Matched ${r.documentName}`,
              note:
                r.status === "Mismatch"
                  ? `GL ${amountField.expected} vs Doc ${amountField.found}`
                  : undefined,
              createdAt: now,
              createdBy: "Document Matching",
              source: "document-matching",
              confidence: r.confidence,
              regions: [amountField.region],
            });
            cellsPatch[evKey] = {
              raw:
                amountField.region.numericValue !== null
                  ? String(amountField.region.numericValue)
                  : amountField.found,
              style: { numFmt: "currency", align: "right" },
              snipIds: [snipId],
            };
          }

          const statusRegion =
            (r.status === "Mismatch" ? amountField?.region : anchorField?.region) ??
            r.matchedFields.find((f) => f.region)?.region ??
            null;

          if (statusRegion) {
            replacedKeys.add(statusKey);
            const stSnipId = `snip-dm-st-${Date.now()}-${r.rowIndex}`;
            const stType: SnipType =
              r.status === "Matched" ? "validation" : "exception";
            addedSnips.push({
              id: stSnipId,
              type: stType,
              sheetId: targetSheetId,
              cellKey: statusKey,
              label: `${r.status} (${r.documentName})`,
              note:
                r.status === "Matched"
                  ? `Auto-matched to ${r.documentName}`
                  : `Discrepancy found on ${r.documentName}`,
              createdAt: now,
              createdBy: "Document Matching",
              source: "document-matching",
              confidence: r.confidence,
              regions: [statusRegion],
            });
            cellsPatch[statusKey] = {
              raw: r.status === "Matched" ? "Verified" : r.status,
              style: {
                align: "center",
                bold: true,
                textColor: r.status === "Matched" ? "#15803D" : "#B91C1C",
              },
              snipIds: [stSnipId],
            };
          } else {
            cellsPatch[statusKey] = {
              raw: "Missing",
              style: { align: "center", bold: true, textColor: "#9A3412", bgColor: "#FFEDD5" },
            };
          }

          cellsPatch[noteKey] = {
            raw:
              r.status === "Matched"
                ? `Auto-matched: ${r.documentName}`
                : r.status === "Mismatch"
                ? `Exception: Doc shows ${amountField?.found || "?"} (${r.documentName})`
                : "No supporting document found in pack",
          };
        }

        const nextSnips = [
          ...prev.snips.filter(
            (s) => !(s.sheetId === targetSheetId && replacedKeys.has(s.cellKey))
          ),
          ...addedSnips,
        ];

        const nextSheets = prev.sheets.map((sheet) =>
          sheet.id === targetSheetId
            ? { ...sheet, cells: { ...sheet.cells, ...cellsPatch } }
            : sheet
        );

        return { ...prev, sheets: nextSheets, snips: nextSnips };
      });

      const matchedCnt = results.filter((r) => r.status === "Matched").length;
      const mismatchCnt = results.filter((r) => r.status === "Mismatch").length;
      showToast(
        `Document Matching เสร็จสิ้น: Matched ${matchedCnt}, Mismatch ${mismatchCnt} (คลิกเซลล์เพื่อดูหลักฐาน)`
      );
    },
    [workspace.activeSheetId, showToast]
  );

  const handleApplyDocuMine = useCallback(
    (fields: DocuMineFieldDef[], rows: DocuMineRowResult[]) => {
      const sheetId = `sheet-documine-${Date.now()}`;
      const now = new Date().toISOString();
      const cells: Record<string, CellData> = {};
      const newSnips: SnipLink[] = [];

      const headerStyle: CellStyle = {
        bold: true,
        bgColor: "#EDE9FE",
        textColor: "#4C1D95",
        align: "center",
      };

      cells["A1"] = { raw: "Source Document", style: headerStyle };
      fields.forEach((f, idx) => {
        cells[makeCellKey(idx + 1, 0)] = { raw: f.name, style: headerStyle };
      });

      rows.forEach((row, rIdx) => {
        const excelRow = rIdx + 1;
        cells[makeCellKey(0, excelRow)] = { raw: row.documentName };

        fields.forEach((f, fIdx) => {
          const cellKey = makeCellKey(fIdx + 1, excelRow);
          const item = row.values[f.id];
          if (!item || !item.text) return;

          const snipId = `snip-dmine-${Date.now()}-${rIdx}-${fIdx}`;
          if (item.region) {
            newSnips.push({
              id: snipId,
              type: "text",
              sheetId,
              cellKey,
              label: `DocuMine: ${f.name}`,
              createdAt: now,
              createdBy: "DocuMine AI",
              source: "documine",
              confidence: item.confidence,
              regions: [item.region],
            });
          }

          cells[cellKey] = {
            raw:
              item.numericValue !== null
                ? String(item.numericValue)
                : item.text,
            style:
              item.numericValue !== null
                ? { numFmt: "currency", align: "right" }
                : undefined,
            snipIds: item.region ? [snipId] : undefined,
          };
        });
      });

      // Add TOTAL row for numeric currency columns
      const totalRow = rows.length + 2;
      cells[makeCellKey(0, totalRow)] = {
        raw: "TOTAL EXTRACTED",
        style: { bold: true, bgColor: "#F8FAFC" },
      };
      fields.forEach((f, fIdx) => {
        if (f.kind === "currency") {
          const colLetter = makeCellKey(fIdx + 1, 0).replace(/\d+$/, "");
          cells[makeCellKey(fIdx + 1, totalRow)] = {
            raw: `=SUM(${colLetter}2:${colLetter}${rows.length + 1})`,
            style: { bold: true, numFmt: "currency", align: "right", bgColor: "#F8FAFC" },
          };
        }
      });

      const newSheet: SheetData = {
        id: sheetId,
        name: "DocuMine_Extract",
        rowCount: Math.max(35, rows.length + 15),
        colCount: Math.max(12, fields.length + 4),
        colWidths: { 0: 210, 1: 130, 2: 115, 3: 220, 4: 120, 5: 110, 6: 130 },
        cells,
      };

      setWorkspace((prev) => ({
        ...prev,
        sheets: [...prev.sheets, newSheet],
        activeSheetId: sheetId,
        snips: [...prev.snips, ...newSnips],
      }));
      setSelectedCell("B2");
      showToast(
        `DocuMine สร้างชีตใหม่พร้อมดึงข้อมูล ${rows.length} เอกสาร (${newSnips.length} linked snips)`
      );
    },
    [showToast]
  );

  const handleImportDocuments = useCallback(
    async (files: FileList) => {
      setIsUploading(true);
      try {
        const addedDocs: AuditDocument[] = [];
        for (const file of Array.from(files)) {
          if (
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf")
          ) {
            const pdfDoc = await loadPdfFileAsAuditDocument(file);
            addedDocs.push(pdfDoc);
          } else if (file.type.startsWith("image/")) {
            const imgDoc = await loadImageFileAsAuditDocument(file);
            addedDocs.push(imgDoc);
          }
        }

        if (addedDocs.length > 0) {
          setWorkspace((prev) => ({
            ...prev,
            documents: [...prev.documents, ...addedDocs],
            activeDocumentId: addedDocs[0].id,
            activePageIndex: 0,
          }));
          showToast(
            `อัปโหลดเอกสารสำเร็จ ${addedDocs.length} ไฟล์ (พร้อมลาก Snip ทันที)`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load file";
        showToast(`ไม่สามารถโหลดเอกสารได้: ${msg}`);
      } finally {
        setIsUploading(false);
      }
    },
    [showToast]
  );

  const handleImportExcel = useCallback(
    async (file: File) => {
      try {
        const buf = await file.arrayBuffer();
        const importedSheets = importXlsxBufferToSheets(buf);
        if (importedSheets.length === 0) {
          showToast("ไม่พบชีตข้อมูลในไฟล์ Excel ที่อัปโหลด");
          return;
        }
        setWorkspace((prev) => ({
          ...prev,
          workbookName: file.name,
          sheets: importedSheets,
          activeSheetId: importedSheets[0].id,
          snips: [],
        }));
        setSelectedCell("A1");
        showToast(`นำเข้าไฟล์ "${file.name}" (${importedSheets.length} ชีต) สำเร็จ`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Import error";
        showToast(`นำเข้า Excel ไม่สำเร็จ: ${msg}`);
      }
    },
    [showToast]
  );

  const handleExportExcel = useCallback(() => {
    downloadWorkbookAsXlsx(workspace);
    showToast(`Export "${workspace.workbookName}" พร้อมชีต Audit_Trail แล้ว`);
  }, [workspace, showToast]);

  const handleResetWorkspace = useCallback(() => {
    const fresh = createInitialWorkspaceState();
    setWorkspace(fresh);
    setActiveSnipTool(null);
    setActiveSnipId(null);
    setSelectedCell("E3");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast("รีเซ็ตกลับเป็นชุดข้อมูลตัวอย่าง Q1 2026 แล้ว");
  }, [showToast]);

  // Split pane horizontal drag
  const handleDividerMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      const box = containerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const pct = ((ev.clientX - box.left) / box.width) * 100;
      setSplitPercent(Math.max(30, Math.min(72, pct)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F3F2F1]">
      {/* Top Excel Ribbon */}
      <ExcelRibbon
        workbookName={workspace.workbookName}
        activeTab={ribbonTab}
        onTabChange={setRibbonTab}
        activeSnipTool={activeSnipTool}
        onSelectSnipTool={setActiveSnipTool}
        onImportDocuments={handleImportDocuments}
        onImportExcel={handleImportExcel}
        onExportExcel={handleExportExcel}
        onOpenDocMatching={() => setDocMatchingOpen(true)}
        onOpenDocuMine={() => setDocuMineOpen(true)}
        onToggleAuditDrawer={() => setAuditDrawerOpen((v) => !v)}
        auditDrawerOpen={auditDrawerOpen}
        onResetWorkspace={handleResetWorkspace}
        onApplyCellStyle={handleApplyCellStyle}
        onClearSelectedCell={() => handleUpdateCellRaw(selectedCell, "")}
        onUnlinkSelectedSnip={() => {
          if (selectedCellSnips[0]) handleDeleteSnip(selectedCellSnips[0].id);
        }}
        activeCellStyle={activeSheet.cells[selectedCell]?.style}
        hasSelectedSnip={selectedCellSnips.length > 0}
        snipCounts={snipCounts}
        signOff={workspace.signOff}
        isUploading={isUploading}
        integrations={integrations}
        onOpenSettings={(tab = "ai") => {
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        onShowWelcome={() => setShowWelcome(true)}
      />

      {/* Split Workspace: Left = Excel Grid, Right = Document Viewer */}
      <div
        ref={containerRef}
        className="flex flex-1 min-h-0 w-full overflow-hidden"
      >
        <div
          style={{ width: `${splitPercent}%` }}
          className="h-full min-w-[280px] overflow-hidden"
        >
          <SpreadsheetGrid
            sheets={workspace.sheets}
            activeSheet={activeSheet}
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
            onUpdateCellRaw={handleUpdateCellRaw}
            onSelectSheet={(id) => {
              setWorkspace((prev) => ({ ...prev, activeSheetId: id }));
              setSelectedCell("A1");
            }}
            onAddSheet={handleAddSheet}
            onResizeColumn={handleResizeColumn}
            snips={workspace.snips}
            documents={workspace.documents}
            activeSnipId={activeSnipId}
            activeSnipTool={activeSnipTool}
            onFocusSnip={handleFocusSnip}
          />
        </div>

        {/* Draggable Split Handle */}
        <div
          onMouseDown={handleDividerMouseDown}
          className="group relative z-20 flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-[#D4D4D4] hover:bg-[#217346] transition-colors"
          title="ลากเพื่อปรับขนาดหน้าต่าง Excel และเอกสาร"
        >
          <div className="h-10 w-0.5 rounded bg-slate-500 group-hover:bg-white" />
        </div>

        <div
          style={{ width: `${100 - splitPercent}%` }}
          className="h-full min-w-[280px] overflow-hidden"
        >
          <DocumentViewer
            documents={workspace.documents}
            activeDocumentId={workspace.activeDocumentId}
            activePageIndex={workspace.activePageIndex}
            onSelectDocument={(docId, pageIdx = 0) =>
              setWorkspace((prev) => ({
                ...prev,
                activeDocumentId: docId,
                activePageIndex: pageIdx,
              }))
            }
            onChangePage={(pageIdx) =>
              setWorkspace((prev) => ({ ...prev, activePageIndex: pageIdx }))
            }
            onImportDocuments={handleImportDocuments}
            activeSnipTool={activeSnipTool}
            selectedCell={selectedCell}
            snips={workspace.snips}
            activeSnipId={activeSnipId}
            ocrConfig={integrations.ocr}
            onOpenOcrSettings={() => {
              setSettingsTab("ocr");
              setSettingsOpen(true);
            }}
            onCreateSnipFromRect={handleCreateSnipFromRect}
            onApplyTableSnip={handleApplyTableSnip}
            onSelectSnipFromDocument={handleSelectSnipFromDocument}
            onDeleteSnip={handleDeleteSnip}
            onUpdateSnipNote={handleUpdateSnipNote}
          />
        </div>
      </div>

      {/* Automation Modals */}
      <DocumentMatchingModal
        open={docMatchingOpen}
        onClose={() => setDocMatchingOpen(false)}
        activeSheet={activeSheet}
        documents={workspace.documents}
        onApplyMatches={handleApplyDocumentMatches}
      />

      <DocuMineModal
        open={docuMineOpen}
        onClose={() => setDocuMineOpen(false)}
        documents={workspace.documents}
        aiConfig={integrations.ai}
        onOpenAiSettings={() => {
          setSettingsTab("ai");
          setSettingsOpen(true);
        }}
        onApplyExtraction={handleApplyDocuMine}
      />

      {/* Animated App Launch Welcome & Prepared Entra ID Screen */}
      {showWelcome && (
        <WelcomeSplash
          config={integrations}
          onEnterWorkspace={() => setShowWelcome(false)}
          onOpenSettings={(tab = "ai") => {
            setSettingsTab(tab);
            setSettingsOpen(true);
          }}
        />
      )}

      {/* AI Provider, OpenThai OCR 2.1.4 & Microsoft Entra ID Settings */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        config={integrations}
        onSave={(next) => {
          setIntegrations(next);
          saveIntegrationConfig(next);
          showToast(
            `บันทึกการตั้งค่าแล้ว (AI: ${next.ai.provider} · OpenThai OCR ${next.ocr.version})`
          );
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Audit Trail & Sign-Off Drawer */}
      <AuditTrailDrawer
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        snips={workspace.snips}
        sheets={workspace.sheets}
        documents={workspace.documents}
        activeSnipId={activeSnipId}
        onJumpToSnip={(snip) => {
          setSelectedCell(snip.cellKey);
          setActiveSnipId(snip.id);
          const first = snip.regions[0];
          setWorkspace((prev) => ({
            ...prev,
            activeSheetId: snip.sheetId,
            activeDocumentId: first?.documentId ?? prev.activeDocumentId,
            activePageIndex: first?.pageIndex ?? 0,
          }));
        }}
        onDeleteSnip={handleDeleteSnip}
        signOff={workspace.signOff}
        onUpdateSignOff={(signOff) =>
          setWorkspace((prev) => ({ ...prev, signOff }))
        }
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-10 left-4 z-50 rounded-lg bg-slate-900/92 px-3.5 py-2 text-xs font-medium text-white shadow-xl border border-slate-700">
          {toast}
        </div>
      )}

      {/* PWA Auto Install Prompt */}
      <PwaInstallBanner />
    </div>
  );
}
