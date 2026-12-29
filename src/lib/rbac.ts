export type UserRole = "admin" | "auditor" | "reviewer";

export type Permission =
  | "edit_workpaper"
  | "create_snip"
  | "run_automation"
  | "export_xlsx"
  | "share_workpaper"
  | "sign_off_review"
  | "manage_system_settings"
  | "manage_feature_flags";

export interface UserAccount {
  id: string;
  displayName: string;
  title: string;
  email: string;
  role: UserRole;
  authProvider: "local" | "entra-id";
  initials: string;
}

export interface FeatureFlags {
  enableDocumentMatching: boolean;
  enableDocuMine: boolean;
  enableSmartAudit: boolean;
  enableCollaboration: boolean;
  enableExternalOcr: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  enableDocumentMatching: true,
  enableDocuMine: true,
  enableSmartAudit: true,
  enableCollaboration: true,
  enableExternalOcr: true,
};

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    "edit_workpaper",
    "create_snip",
    "run_automation",
    "export_xlsx",
    "share_workpaper",
    "sign_off_review",
    "manage_system_settings",
    "manage_feature_flags",
  ],
  auditor: [
    "edit_workpaper",
    "create_snip",
    "run_automation",
    "export_xlsx",
    "share_workpaper",
  ],
  reviewer: [
    "export_xlsx",
    "share_workpaper",
    "sign_off_review",
  ],
};

export const ROLE_META: Record<
  UserRole,
  { label: string; badgeClass: string; summary: string }
> = {
  auditor: {
    label: "ผู้ตรวจสอบ (Auditor)",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    summary: "ทำงานบน Excel, สร้าง Snip, ใช้ AI ช่วยตรวจ และแชร์ชุดงาน (ไม่เห็นตั้งค่าระบบ)",
  },
  reviewer: {
    label: "ผู้สอบทาน (Reviewer)",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    summary: "ตรวจสอบหลักฐาน, ใส่ความเห็นสอบทาน และลงนามรับรอง Sign-Off",
  },
  admin: {
    label: "ผู้ดูแลระบบ (Admin)",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    summary: "จัดการการตั้งค่า AI / OCR / Entra ID, เปิด-ปิดฟีเจอร์ และสิทธิ์ทั้งหมด",
  },
};

/**
 * Pre-Entra ID local workspace accounts.
 * Once Microsoft Entra ID is activated, `mapEntraClaimsToAccount` maps Entra App Roles
 * onto this exact same UserAccount contract without changing UI permission checks.
 */
export const LOCAL_ACCOUNTS: UserAccount[] = [
  {
    id: "usr-auditor-01",
    displayName: "นภัสสร วงศ์สุวรรณ",
    title: "Senior Auditor",
    email: "napassorn@company.co.th",
    role: "auditor",
    authProvider: "local",
    initials: "นส",
  },
  {
    id: "usr-reviewer-01",
    displayName: "ธนกฤต พิพัฒน์",
    title: "Audit Manager",
    email: "thanakrit@company.co.th",
    role: "reviewer",
    authProvider: "local",
    initials: "ธก",
  },
  {
    id: "usr-admin-01",
    displayName: "ผู้ดูแลระบบ",
    title: "IT & Audit Systems Admin",
    email: "admin@company.co.th",
    role: "admin",
    authProvider: "local",
    initials: "AD",
  },
];

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * Maps Microsoft Entra ID ID-token claims (`oid`, `name`, `preferred_username`, `roles`)
 * into the unified local RBAC UserAccount model.
 */
export function mapEntraClaimsToAccount(claims: {
  oid: string;
  name?: string;
  preferred_username?: string;
  roles?: string[];
}): UserAccount {
  const roles = (claims.roles ?? []).map((r) => r.toLowerCase());
  let role: UserRole = "auditor";
  if (roles.some((r) => r.includes("admin"))) {
    role = "admin";
  } else if (roles.some((r) => r.includes("reviewer") || r.includes("manager"))) {
    role = "reviewer";
  }

  const displayName = claims.name?.trim() || claims.preferred_username || "Enterprise User";
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return {
    id: `entra-${claims.oid}`,
    displayName,
    title: ROLE_META[role].label,
    email: claims.preferred_username || "",
    role,
    authProvider: "entra-id",
    initials: initials || "EN",
  };
}

const SESSION_KEY = "datasnipper_user_session_v1";
const FLAGS_KEY = "datasnipper_feature_flags_v1";

export function loadUserSession(): UserAccount {
  if (typeof window === "undefined") return LOCAL_ACCOUNTS[0];
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return LOCAL_ACCOUNTS[0];
    const parsed = JSON.parse(raw) as UserAccount;
    if (parsed && parsed.id && parsed.role) return parsed;
  } catch {
    // ignore
  }
  return LOCAL_ACCOUNTS[0];
}

export function saveUserSession(user: UserAccount): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function loadFeatureFlags(): FeatureFlags {
  if (typeof window === "undefined") return DEFAULT_FEATURE_FLAGS;
  try {
    const raw = window.localStorage.getItem(FLAGS_KEY);
    if (!raw) return DEFAULT_FEATURE_FLAGS;
    return { ...DEFAULT_FEATURE_FLAGS, ...(JSON.parse(raw) as Partial<FeatureFlags>) };
  } catch {
    return DEFAULT_FEATURE_FLAGS;
  }
}

export function saveFeatureFlags(flags: FeatureFlags): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FLAGS_KEY, JSON.stringify(flags));
  } catch {
    // ignore
  }
}
