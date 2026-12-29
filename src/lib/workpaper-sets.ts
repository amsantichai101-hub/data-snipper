import { WorkspaceState } from "@/types/datasnipper";
import { UserAccount } from "./rbac";

export type ShareAccess = "edit" | "review" | "view";

export interface ShareEntry {
  userId: string;
  email: string;
  displayName: string;
  access: ShareAccess;
  sharedAt: string;
}

export interface WorkpaperSetRecord {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  updatedAt: string;
  isDemo?: boolean;
  sharedWith: ShareEntry[];
  state: WorkspaceState;
}

export const SETS_STORAGE_KEY = "datasnipper_workpaper_sets_v1";

export function createBlankWorkspaceState(
  workbookName = "Untitled_Workpaper.xlsx",
  preparedBy = "Auditor"
): WorkspaceState {
  const sheetId = `sheet-blank-${Date.now()}`;
  return {
    workbookName,
    sheets: [
      {
        id: sheetId,
        name: "Sheet1",
        rowCount: 40,
        colCount: 14,
        colWidths: { 0: 130, 1: 180, 2: 120, 3: 120, 4: 120 },
        cells: {},
      },
    ],
    activeSheetId: sheetId,
    documents: [],
    activeDocumentId: "",
    activePageIndex: 0,
    snips: [],
    signOff: {
      preparedBy,
      reviewedBy: "",
      status: "Draft",
      notes: "",
    },
  };
}

/**
 * Returns only workpaper sets the current user is authorized to see:
 * - Owned by user
 * - Explicitly shared with user (by id or email)
 * - Or all sets if Admin (for support/governance)
 */
export function filterVisibleWorkpaperSets(
  sets: WorkpaperSetRecord[],
  user: UserAccount
): WorkpaperSetRecord[] {
  if (user.role === "admin") return sets;
  return sets.filter(
    (set) =>
      set.ownerId === user.id ||
      set.sharedWith.some(
        (sh) =>
          sh.userId === user.id ||
          (user.email && sh.email.toLowerCase() === user.email.toLowerCase())
      )
  );
}

export function canUserEditSet(
  set: WorkpaperSetRecord,
  user: UserAccount
): boolean {
  if (user.role === "admin") return true;
  if (set.ownerId === user.id && user.role !== "reviewer") return true;
  const share = set.sharedWith.find(
    (sh) =>
      sh.userId === user.id ||
      (user.email && sh.email.toLowerCase() === user.email.toLowerCase())
  );
  return share?.access === "edit";
}

export function loadWorkpaperSets(): WorkpaperSetRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkpaperSetRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkpaperSets(sets: WorkpaperSetRecord[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    const serialized = JSON.stringify(sets);
    if (serialized.length > 4_500_000) return false;
    window.localStorage.setItem(SETS_STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function serializeSharedPackage(set: WorkpaperSetRecord): string {
  return JSON.stringify(
    {
      format: "datasnipper-collab-package-v1",
      exportedAt: new Date().toISOString(),
      set,
    },
    null,
    2
  );
}

export function parseSharedPackage(rawJson: string): WorkpaperSetRecord | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      format?: string;
      set?: WorkpaperSetRecord;
    };
    if (
      parsed.format === "datasnipper-collab-package-v1" &&
      parsed.set &&
      parsed.set.state &&
      Array.isArray(parsed.set.state.sheets)
    ) {
      return parsed.set;
    }
    return null;
  } catch {
    return null;
  }
}
