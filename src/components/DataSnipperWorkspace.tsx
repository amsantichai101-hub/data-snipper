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
import {
  AppIntegrationConfig,
  getDefaultIntegrationConfig,
  loadIntegrationConfig,
  saveIntegrationConfig,
} from "@/lib/ai-config";
import {
  DEFAULT_FEATURE_FLAGS,
  FeatureFlags,
  hasPermission,
  loadFeatureFlags,
  loadUserSession,
  LOCAL_ACCOUNTS,
  saveFeatureFlags,
  saveUserSession,
  UserAccount,
} from "@/lib/rbac";
import {
  canUserEditSet,
  createBlankWorkspaceState,
  filterVisibleWorkpaperSets,
  loadWorkpaperSets,
  parseSharedPackage,
  saveWorkpaperSets,
  ShareEntry,
  WorkpaperSetRecord,
} from "@/lib/workpaper-sets";
import {
  AuditFinding,
  runSmartAuditAnalysis,
  SmartAuditReport,
} from "@/lib/audit-intelligence";
import { ExcelRibbon, RibbonTab } from "./ExcelRibbon";
import { SpreadsheetGrid } from "./SpreadsheetGrid";
import { DocumentViewer } from "./DocumentViewer";
import { DocumentMatchingModal, DocuMineModal } from "./AutomationModals";
import { AuditTrailDrawer } from "./AuditTrailDrawer";
import { WelcomeSplash } from "./WelcomeSplash";
import { SettingsModal, SettingsTab } from "./SettingsModal";
import { PwaInstallBanner } from "./PwaInstallBanner";
import { WorkpaperSetsModal } from "./WorkpaperSetsModal";
import { ShareModal } from "./ShareModal";
import { SmartAuditDrawer } from "./SmartAuditDrawer";
import { UserManualModal } from "./UserManualModal";
import { UserTourOverlay } from "./UserTourOverlay";
import { QuickGuideBar } from "./QuickGuideBar";

const COLLAB_CHANNEL = "datasnipper_collab_sync_v1";

function createDefaultDemoSet(owner: UserAccount): WorkpaperSetRecord {
  const demoState = createInitialWorkspaceState();
  return {
    id: "set-demo-q1-2026",
    name: "Q1_2026_Audit_Workpaper.xlsx",
    ownerId: owner.id,
    ownerName: owner.displayName,
    updatedAt: new Date().toISOString(),
    isDemo: true,
    sharedWith: [
      {
        userId: LOCAL_ACCOUNTS[1].id,
        email: LOCAL_ACCOUNTS[1].email,
        displayName: LOCAL_ACCOUNTS[1].displayName,
        access: "review",
        sharedAt: new Date().toISOString(),
      },
    ],
    state: demoState,
  };
}

export function DataSnipperWorkspace() {
  const [currentUser, setCurrentUser] = useState<UserAccount>(LOCAL_ACCOUNTS[0]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [integrations, setIntegrations] = useState<AppIntegrationConfig>(() =>
    getDefaultIntegrationConfig()
  );

  const [sets, setSets] = useState<WorkpaperSetRecord[]>(() => [
    createDefaultDemoSet(LOCAL_ACCOUNTS[0]),
  ]);
  const [activeSetId, setActiveSetId] = useState<string>("set-demo-q1-2026");
  const [hydrated, setHydrated] = useState(false);

  const [ribbonTab, setRibbonTab] = useState<RibbonTab>("datasnipper");
  const [activeSnipTool, setActiveSnipTool] = useState<SnipType | null>("text");
  const [selectedCell, setSelectedCell] = useState<string>("E3");
  const [activeSnipId, setActiveSnipId] = useState<string | null>(null);

  const [splitPercent, setSplitPercent] = useState<number>(54);
  const [docMatchingOpen, setDocMatchingOpen] = useState(false);
  const [docuMineOpen, setDocuMineOpen] = useState(false);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [smartAuditOpen, setSmartAuditOpen] = useState(false);
  const [setsModalOpen, setSetsModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [guideVisible, setGuideVisible] = useState(true);

  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [showWelcome, setShowWelcome] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("ai");

  const containerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const collabChannelRef = useRef<BroadcastChannel | null>(null);
  const tabInstanceIdRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 9)}`
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Hydrate persisted user, configs, flags, and user-scoped workpaper sets
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("skipWelcome") === "1") {
        setShowWelcome(false);
      }
      const savedUser = loadUserSession();
      setCurrentUser(savedUser);
      setIntegrations(loadIntegrationConfig());
      setFeatureFlags(loadFeatureFlags());

      const storedSets = loadWorkpaperSets();
      if (storedSets.length > 0) {
        setSets(storedSets);
        const requestedSetId = params.get("set");
        const visible = filterVisibleWorkpaperSets(storedSets, savedUser);
        const target =
          (requestedSetId && visible.find((s) => s.id === requestedSetId)) ||
          visible[0] ||
          storedSets[0];
        if (target) setActiveSetId(target.id);
      } else {
        const initialDemo = createDefaultDemoSet(LOCAL_ACCOUNTS[0]);
        setSets([initialDemo]);
        setActiveSetId(initialDemo.id);
      }
    } catch {
      // keep defaults safely
    } finally {
      setHydrated(true);
    }
  }, []);

  // Real-time Cross-Tab Collaboration via BroadcastChannel
  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const ch = new BroadcastChannel(COLLAB_CHANNEL);
    collabChannelRef.current = ch;

    ch.onmessage = (event: MessageEvent) => {
      const payload = event.data as {
        senderId?: string;
        type?: "set-updated" | "sets-replaced";
        set?: WorkpaperSetRecord;
        updatedBy?: string;
      };
      if (!payload || payload.senderId === tabInstanceIdRef.current) return;

      if (payload.type === "set-updated" && payload.set) {
        const incoming = payload.set;
        setSets((prev) => {
          const exists = prev.some((s) => s.id === incoming.id);
          return exists
            ? prev.map((s) => (s.id === incoming.id ? incoming : s))
            : [...prev, incoming];
        });
        showToast(`ซิงก์การแก้ไขล่าสุดจาก ${payload.updatedBy ?? "เพื่อนร่วมทีม"}`);
      }
    };

    return () => {
      ch.close();
      collabChannelRef.current = null;
    };
  }, [showToast]);

  // Persist sets to localStorage
  useEffect(() => {
    if (!hydrated) return;
    saveWorkpaperSets(sets);
  }, [sets, hydrated]);

  const activeSet = useMemo(() => {
    const visible = filterVisibleWorkpaperSets(sets, currentUser);
    return (
      visible.find((s) => s.id === activeSetId) ??
      visible[0] ??
      sets[0]
    );
  }, [sets, activeSetId, currentUser]);

  const workspace = activeSet.state;
  const isAdmin = hasPermission(currentUser.role, "manage_system_settings");
  const canEdit =
    hasPermission(currentUser.role, "edit_workpaper") &&
    canUserEditSet(activeSet, currentUser);

  // Mutator that updates active set state + broadcasts live update to collaborating tabs
  const setWorkspace = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      setSets((prevSets) => {
        let updatedRecord: WorkpaperSetRecord | null = null;
        const nextSets = prevSets.map((s) => {
          if (s.id !== activeSet.id) return s;
          const nextState = updater(s.state);
          updatedRecord = {
            ...s,
            name: nextState.workbookName || s.name,
            updatedAt: new Date().toISOString(),
            state: nextState,
          };
          return updatedRecord;
        });

        if (updatedRecord && collabChannelRef.current) {
          try {
            collabChannelRef.current.postMessage({
              senderId: tabInstanceIdRef.current,
              type: "set-updated",
              set: updatedRecord,
              updatedBy: currentUser.displayName,
            });
          } catch {
            // ignore broadcast errors
          }
        }
        return nextSets;
      });
    },
    [activeSet.id, currentUser.displayName]
  );

  // Keep activeSnipTool aligned with edit permission (Reviewer = Select mode, Auditor/Admin = ready to snip)
  useEffect(() => {
    if (!canEdit) {
      setActiveSnipTool(null);
    } else if (activeSnipTool === null) {
      setActiveSnipTool("text");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, currentUser.role]);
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
      if (!canEdit || isInput || e.ctrlKey || e.metaKey || e.altKey) return;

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
  }, [canEdit]);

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

  const smartReport: SmartAuditReport = useMemo(
    () => runSmartAuditAnalysis(workspace),
    [workspace]
  );

  const selectedCellSnips = useMemo(
    () =>
      workspace.snips.filter(
        (s) => s.sheetId === activeSheet.id && s.cellKey === selectedCell
      ),
    [workspace.snips, activeSheet.id, selectedCell]
  );

  const activeSumInfo = useMemo(() => {
    const sumSnip = selectedCellSnips.find((s) => s.type === "sum");
    if (!sumSnip) return null;
    const { total } = buildSumSnipFormula(sumSnip.regions);
    return { count: sumSnip.regions.length, total };
  }, [selectedCellSnips]);

  const updateActiveSheet = useCallback(
    (updater: (sheet: SheetData) => SheetData) => {
      if (!canEdit) return;
      setWorkspace((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) =>
          s.id === prev.activeSheetId ? updater(s) : s
        ),
      }));
    },
    [canEdit, setWorkspace]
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
      setWorkspace((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) =>
          s.id === prev.activeSheetId
            ? { ...s, colWidths: { ...s.colWidths, [colIndex]: width } }
            : s
        ),
      }));
    },
    [setWorkspace]
  );

  const handleAddSheet = useCallback(() => {
    if (!canEdit) return;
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
  }, [canEdit, workspace.sheets.length, setWorkspace, showToast]);

  const handleFocusSnip = useCallback(
    (snip: SnipLink) => {
      setActiveSnipId(snip.id);
      const first = snip.regions[0];
      if (first) {
        setWorkspace((prev) => ({
          ...prev,
          activeDocumentId: first.documentId,
          activePageIndex: first.pageIndex,
        }));
      }
    },
    [setWorkspace]
  );

  const handleSelectSnipFromDocument = useCallback(
    (snip: SnipLink) => {
      setActiveSnipId(snip.id);
      setSelectedCell(snip.cellKey);
      setWorkspace((prev) => ({
        ...prev,
        activeSheetId: snip.sheetId,
      }));
    },
    [setWorkspace]
  );

  const handleDeleteSnip = useCallback(
    (snipId: string) => {
      if (!canEdit) return;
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
    [canEdit, activeSnipId, setWorkspace, showToast]
  );

  const handleUpdateSnipNote = useCallback(
    (snipId: string, note: string) => {
      setWorkspace((prev) => ({
        ...prev,
        snips: prev.snips.map((s) => (s.id === snipId ? { ...s, note } : s)),
      }));
    },
    [setWorkspace]
  );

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
      if (!canEdit) return;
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
            s.id === existingSum.id ? { ...s, regions: combinedRegions } : s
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
            createdBy: currentUser.displayName,
            source: "manual",
          };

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

        return { ...prev, sheets: nextSheets, snips: nextSnips };
      });

      setActiveSnipId(createdOrUpdatedId);
      showToast(`${SNIP_META[type].label} → ${targetCellKey}: ${extractedText}`);
    },
    [
      canEdit,
      workspace.activeSheetId,
      selectedCell,
      currentUser.displayName,
      setWorkspace,
      showToast,
    ]
  );

  const handleApplyTableSnip = useCallback(
    (documentId: string, pageIndex: number, table: TableExtractionResult) => {
      if (!canEdit) return;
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
              createdBy: currentUser.displayName,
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
            cells: { ...sheet.cells, ...newCellsPatch },
          };
        });

        return { ...prev, sheets: nextSheets, snips: nextSnips };
      });

      showToast(`วางตารางลง Excel แล้ว ${table.rows.length} แถว (${createdCount} เซลล์)`);
    },
    [
      canEdit,
      selectedCell,
      workspace.activeSheetId,
      currentUser.displayName,
      setWorkspace,
      showToast,
    ]
  );

  const handleApplyDocumentMatches = useCallback(
    (results: DocumentMatchRowResult[]) => {
      if (!canEdit) return;
      const targetSheetId = workspace.activeSheetId;
      const now = new Date().toISOString();

      setWorkspace((prev) => {
        const addedSnips: SnipLink[] = [];
        const replacedKeys = new Set<string>();
        const cellsPatch: Record<string, CellData> = {};

        for (const r of results) {
          const evKey = makeCellKey(4, r.rowIndex);
          const statusKey = makeCellKey(6, r.rowIndex);
          const noteKey = makeCellKey(7, r.rowIndex);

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
              style: {
                align: "center",
                bold: true,
                textColor: "#9A3412",
                bgColor: "#FFEDD5",
              },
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
      showToast(`จับคู่เอกสารเสร็จสิ้น: ตรงกัน ${matchedCnt}, พบผลต่าง ${mismatchCnt}`);
    },
    [canEdit, workspace.activeSheetId, setWorkspace, showToast]
  );

  const handleApplyDocuMine = useCallback(
    (fields: DocuMineFieldDef[], rows: DocuMineRowResult[]) => {
      if (!canEdit) return;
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
              createdBy: "DocuMine",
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
            style: {
              bold: true,
              numFmt: "currency",
              align: "right",
              bgColor: "#F8FAFC",
            },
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
      showToast(`สร้างชีต DocuMine_Extract สำเร็จ (${rows.length} เอกสาร)`);
    },
    [canEdit, setWorkspace, showToast]
  );

  const handleGenerateAuditSummarySheet = useCallback(
    (report: SmartAuditReport) => {
      if (!canEdit) return;
      const sheetId = `sheet-audit-sum-${Date.now()}`;
      const hStyle: CellStyle = {
        bold: true,
        bgColor: "#E6F4EA",
        textColor: "#14532D",
      };
      const cells: Record<string, CellData> = {
        A1: { raw: "SMART AUDIT EXECUTIVE SUMMARY", style: { bold: true, textColor: "#14532D" } },
        A2: { raw: "Prepared By", style: { bold: true } },
        B2: { raw: currentUser.displayName },
        A3: { raw: "Risk Score", style: { bold: true } },
        B3: { raw: `${report.riskScore} / 100` },
        A4: { raw: "Evidence Coverage", style: { bold: true } },
        B4: { raw: `${report.summary.evidenceCoveragePct}%` },
        A5: { raw: "High-Risk Findings", style: { bold: true } },
        B5: { raw: String(report.summary.highCount) },

        A7: { raw: "Severity", style: hStyle },
        B7: { raw: "Category", style: hStyle },
        C7: { raw: "Finding", style: hStyle },
        D7: { raw: "Detail", style: hStyle },
        E7: { raw: "Amount Impact", style: hStyle },
      };

      report.findings.forEach((f, idx) => {
        const r = 7 + idx + 1;
        cells[makeCellKey(0, r)] = {
          raw: f.severity.toUpperCase(),
          style: {
            bold: true,
            textColor:
              f.severity === "high"
                ? "#B91C1C"
                : f.severity === "pass"
                ? "#15803D"
                : "#B45309",
          },
        };
        cells[makeCellKey(1, r)] = { raw: f.category };
        cells[makeCellKey(2, r)] = { raw: f.title };
        cells[makeCellKey(3, r)] = { raw: f.detail };
        if (f.amountImpact !== undefined) {
          cells[makeCellKey(4, r)] = {
            raw: String(f.amountImpact),
            style: { numFmt: "currency", align: "right" },
          };
        }
      });

      const newSheet: SheetData = {
        id: sheetId,
        name: "Audit_Summary",
        rowCount: Math.max(35, report.findings.length + 14),
        colCount: 10,
        colWidths: { 0: 110, 1: 130, 2: 260, 3: 320, 4: 130 },
        cells,
      };

      setWorkspace((prev) => ({
        ...prev,
        sheets: [...prev.sheets.filter((s) => s.name !== "Audit_Summary"), newSheet],
        activeSheetId: sheetId,
      }));
      setSelectedCell("A1");
      showToast("สร้างชีต Audit_Summary เรียบร้อยแล้ว");
    },
    [canEdit, currentUser.displayName, setWorkspace, showToast]
  );

  const handleImportDocuments = useCallback(
    async (files: FileList) => {
      if (!canEdit) return;
      setIsUploading(true);
      try {
        const addedDocs: AuditDocument[] = [];
        for (const file of Array.from(files)) {
          if (
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf")
          ) {
            addedDocs.push(await loadPdfFileAsAuditDocument(file));
          } else if (file.type.startsWith("image/")) {
            addedDocs.push(await loadImageFileAsAuditDocument(file));
          }
        }

        if (addedDocs.length > 0) {
          setWorkspace((prev) => ({
            ...prev,
            documents: [...prev.documents, ...addedDocs],
            activeDocumentId: addedDocs[0].id,
            activePageIndex: 0,
          }));
          showToast(`นำเข้าเอกสารสำเร็จ ${addedDocs.length} ไฟล์`);
        }
      } catch (err) {
        showToast(
          `ไม่สามารถโหลดเอกสารได้: ${err instanceof Error ? err.message : "Error"}`
        );
      } finally {
        setIsUploading(false);
      }
    },
    [canEdit, setWorkspace, showToast]
  );

  const handleImportExcel = useCallback(
    async (file: File) => {
      if (!canEdit) return;
      try {
        const buf = await file.arrayBuffer();
        const importedSheets = importXlsxBufferToSheets(buf);
        if (importedSheets.length === 0) {
          showToast("ไม่พบชีตข้อมูลในไฟล์ Excel ที่เลือก");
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
        showToast(`นำเข้า "${file.name}" (${importedSheets.length} ชีต) สำเร็จ`);
      } catch {
        showToast("ไม่สามารถอ่านไฟล์ Excel นี้ได้");
      }
    },
    [canEdit, setWorkspace, showToast]
  );

  const handleCreateBlankSet = useCallback(
    (name: string) => {
      const cleanName = name.endsWith(".xlsx") ? name : `${name}.xlsx`;
      const id = `set-blank-${Date.now()}`;
      const newSet: WorkpaperSetRecord = {
        id,
        name: cleanName,
        ownerId: currentUser.id,
        ownerName: currentUser.displayName,
        updatedAt: new Date().toISOString(),
        sharedWith: [],
        state: createBlankWorkspaceState(cleanName, currentUser.displayName),
      };
      setSets((prev) => [newSet, ...prev]);
      setActiveSetId(id);
      setSelectedCell("A1");
      setActiveSnipId(null);
      showToast(`สร้างกระดาษทำการเปล่า "${cleanName}" แล้ว`);
    },
    [currentUser, showToast]
  );

  const handleCreateDemoSet = useCallback(() => {
    const id = `set-demo-${Date.now()}`;
    const demo: WorkpaperSetRecord = {
      ...createDefaultDemoSet(currentUser),
      id,
      name: `Demo_Audit_${new Date().toISOString().slice(11, 16).replace(":", "")}.xlsx`,
    };
    setSets((prev) => [demo, ...prev]);
    setActiveSetId(id);
    setSelectedCell("E3");
    showToast("สร้างชุดข้อมูลตัวอย่างใหม่แล้ว");
  }, [currentUser, showToast]);

  const handleSaveAsNewSet = useCallback(
    (name: string) => {
      const cleanName = name.endsWith(".xlsx") ? name : `${name}.xlsx`;
      const id = `set-saved-${Date.now()}`;
      const cloned: WorkpaperSetRecord = {
        id,
        name: cleanName,
        ownerId: currentUser.id,
        ownerName: currentUser.displayName,
        updatedAt: new Date().toISOString(),
        sharedWith: [],
        state: {
          ...workspace,
          workbookName: cleanName,
        },
      };
      setSets((prev) => [cloned, ...prev]);
      setActiveSetId(id);
      showToast(`บันทึกชุดงาน "${cleanName}" เรียบร้อยแล้ว`);
    },
    [currentUser, workspace, showToast]
  );

  const handleImportSharedPackage = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const pkg = parseSharedPackage(text);
        if (!pkg) {
          showToast("รูปแบบไฟล์ชุดงานไม่ถูกต้อง (.dsx.json)");
          return;
        }
        const importedId = `set-imp-${Date.now()}`;
        const rec: WorkpaperSetRecord = {
          ...pkg,
          id: importedId,
          sharedWith: [
            ...pkg.sharedWith.filter((s) => s.userId !== currentUser.id),
            {
              userId: currentUser.id,
              email: currentUser.email,
              displayName: currentUser.displayName,
              access: "edit",
              sharedAt: new Date().toISOString(),
            },
          ],
          updatedAt: new Date().toISOString(),
        };
        setSets((prev) => [rec, ...prev]);
        setActiveSetId(importedId);
        showToast(`นำเข้าชุดงาน "${rec.name}" สำเร็จ`);
      } catch {
        showToast("ไม่สามารถเปิดไฟล์ชุดงานได้");
      }
    },
    [currentUser, showToast]
  );

  const handleJumpToFinding = useCallback(
    (f: AuditFinding) => {
      if (f.sheetId) {
        setWorkspace((prev) => ({
          ...prev,
          activeSheetId: f.sheetId ?? prev.activeSheetId,
          activeDocumentId: f.documentId ?? prev.activeDocumentId,
          activePageIndex: f.pageIndex ?? prev.activePageIndex,
        }));
      } else if (f.documentId) {
        setWorkspace((prev) => ({
          ...prev,
          activeDocumentId: f.documentId!,
          activePageIndex: f.pageIndex ?? 0,
        }));
      }
      if (f.cellKey) setSelectedCell(f.cellKey);
    },
    [setWorkspace]
  );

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
      <ExcelRibbon
        workbookName={workspace.workbookName}
        activeTab={ribbonTab}
        onTabChange={setRibbonTab}
        activeSnipTool={activeSnipTool}
        onSelectSnipTool={setActiveSnipTool}
        onImportDocuments={handleImportDocuments}
        onImportExcel={handleImportExcel}
        onExportExcel={() => {
          downloadWorkbookAsXlsx(workspace);
          showToast(`ส่งออก "${workspace.workbookName}" พร้อมชีต Audit_Trail แล้ว`);
        }}
        onOpenDocMatching={() => setDocMatchingOpen(true)}
        onOpenDocuMine={() => setDocuMineOpen(true)}
        onOpenSmartAudit={() => setSmartAuditOpen(true)}
        onToggleAuditDrawer={() => setAuditDrawerOpen((v) => !v)}
        auditDrawerOpen={auditDrawerOpen}
        onResetWorkspace={() => {
          setWorkspace(() => createInitialWorkspaceState());
          setActiveSnipTool(null);
          setActiveSnipId(null);
          setSelectedCell("E3");
          showToast("โหลดชุดข้อมูลตัวอย่าง Q1 2026 แล้ว");
        }}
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
        currentUser={currentUser}
        featureFlags={featureFlags}
        canEdit={canEdit}
        onOpenSettings={(tab = "ai") => {
          if (!isAdmin) return;
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        onShowWelcome={() => setShowWelcome(true)}
        onOpenSetsDrawer={() => setSetsModalOpen(true)}
        onQuickSaveSet={() => {
          saveWorkpaperSets(sets);
          showToast(`บันทึกชุดงาน "${activeSet.name}" แล้ว`);
        }}
        onOpenShareModal={() => setShareModalOpen(true)}
        onOpenManual={() => setManualOpen(true)}
        onStartTour={() => setTourActive(true)}
        smartAnomalyCount={smartReport.summary.highCount}
        collaboratorCount={activeSet.sharedWith.length}
      />

      <QuickGuideBar
        visible={guideVisible}
        onDismiss={() => setGuideVisible(false)}
        selectedCell={selectedCell}
        activeSnipTool={activeSnipTool}
        canEdit={canEdit}
        sumInfo={activeSumInfo}
        onOpenDocMatching={() => setDocMatchingOpen(true)}
        onOpenSmartAudit={() => setSmartAuditOpen(true)}
        onFinishSum={() => {
          setActiveSnipTool("text");
          showToast(`บันทึกยอดรวมลงเซลล์ ${selectedCell} เรียบร้อยแล้ว`);
        }}
      />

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

        <div
          onMouseDown={handleDividerMouseDown}
          className="group relative z-20 flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-[#D4D4D4] hover:bg-[#217346] transition-colors"
          title="ลากเพื่อปรับขนาดหน้าต่าง Excel และเอกสาร"
        >
          <div className="h-10 w-0.5 rounded bg-slate-500 group-hover:bg-white" />
        </div>

        <div
          data-tour="document-pane"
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
            isAdmin={isAdmin}
            onOpenOcrSettings={() => {
              if (!isAdmin) return;
              setSettingsTab("ocr");
              setSettingsOpen(true);
            }}
            onCreateSnipFromRect={handleCreateSnipFromRect}
            onApplyTableSnip={handleApplyTableSnip}
            onSelectSnipFromDocument={handleSelectSnipFromDocument}
            onDeleteSnip={handleDeleteSnip}
            onUpdateSnipNote={handleUpdateSnipNote}
            onUpdatePageTokens={(documentId, pageIndex, tokens) => {
              setWorkspace((prev) => ({
                ...prev,
                documents: prev.documents.map((d) =>
                  d.id !== documentId
                    ? d
                    : {
                        ...d,
                        pages: d.pages.map((p) =>
                          p.pageIndex === pageIndex ? { ...p, tokens } : p
                        ),
                      }
                ),
              }));
              showToast(`สแกนข้อความทั้งหน้าสำเร็จ (${tokens.length} คำพร้อมทำ Snip ทันที)`);
            }}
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
        isAdmin={isAdmin}
        onOpenAiSettings={() => {
          if (!isAdmin) return;
          setSettingsTab("ai");
          setSettingsOpen(true);
        }}
        onApplyExtraction={handleApplyDocuMine}
      />

      {/* Smart Audit Intelligence Drawer */}
      <SmartAuditDrawer
        open={smartAuditOpen}
        onClose={() => setSmartAuditOpen(false)}
        report={smartReport}
        onJumpToFinding={handleJumpToFinding}
        onGenerateSummarySheet={handleGenerateAuditSummarySheet}
        canEdit={canEdit}
      />

      {/* Workpaper Sets (My Sets / Blank / Shared) */}
      <WorkpaperSetsModal
        open={setsModalOpen}
        onClose={() => setSetsModalOpen(false)}
        sets={sets}
        activeSetId={activeSet.id}
        currentUser={currentUser}
        currentWorkbookName={workspace.workbookName}
        onOpenSet={(id) => {
          setActiveSetId(id);
          setSelectedCell("A1");
          setActiveSnipId(null);
        }}
        onCreateBlankSet={handleCreateBlankSet}
        onCreateDemoSet={handleCreateDemoSet}
        onSaveAsNewSet={handleSaveAsNewSet}
        onDeleteSet={(id) => {
          setSets((prev) => {
            const next = prev.filter((s) => s.id !== id);
            if (activeSetId === id && next[0]) setActiveSetId(next[0].id);
            return next;
          });
          showToast("ลบชุดงานเรียบร้อยแล้ว");
        }}
        onImportSharedPackage={handleImportSharedPackage}
      />

      {/* Share & Real-Time Collaboration Modal */}
      <ShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        activeSet={activeSet}
        currentUser={currentUser}
        onUpdateShares={(nextShares: ShareEntry[]) => {
          setSets((prev) =>
            prev.map((s) =>
              s.id === activeSet.id
                ? { ...s, sharedWith: nextShares, updatedAt: new Date().toISOString() }
                : s
            )
          );
          showToast("อัปเดตสิทธิ์การแชร์เรียบร้อยแล้ว");
        }}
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

      {/* User Manual & Interactive Guided Tour */}
      <UserManualModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onStartTour={() => setTourActive(true)}
      />

      <UserTourOverlay
        active={tourActive}
        onClose={() => setTourActive(false)}
      />

      {/* Production-Lean Welcome & Role Entry */}
      {showWelcome && (
        <WelcomeSplash
          config={integrations}
          currentUser={currentUser}
          onSelectUser={(u) => {
            setCurrentUser(u);
            saveUserSession(u);
            const visible = filterVisibleWorkpaperSets(sets, u);
            if (visible[0]) setActiveSetId(visible[0].id);
          }}
          onEnterWorkspace={(mode, startTour) => {
            if (mode === "blank") {
              handleCreateBlankSet("Untitled_Workpaper.xlsx");
            }
            setShowWelcome(false);
            if (startTour) {
              setTimeout(() => setTourActive(true), 250);
            }
          }}
        />
      )}

      {/* Admin-Only System Settings */}
      {isAdmin && (
        <SettingsModal
          open={settingsOpen}
          initialTab={settingsTab}
          config={integrations}
          featureFlags={featureFlags}
          onSave={(nextCfg, nextFlags) => {
            setIntegrations(nextCfg);
            saveIntegrationConfig(nextCfg);
            setFeatureFlags(nextFlags);
            saveFeatureFlags(nextFlags);
            showToast("บันทึกการตั้งค่าระบบเรียบร้อยแล้ว");
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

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
