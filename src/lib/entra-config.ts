export interface EntraIdConfig {
  /** Strictly false by default until IT/Admin activates SSO */
  enabled: boolean;
  tenantId: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
  authorityHost: string;
  requireVerifiedDomain: boolean;
}

export interface EntraValidationResult {
  ready: boolean;
  missingFields: string[];
}

export function getDefaultEntraConfig(): EntraIdConfig {
  const envEnabled = process.env.NEXT_PUBLIC_ENTRA_ENABLED === "true";
  const rawScopes =
    process.env.NEXT_PUBLIC_ENTRA_SCOPES ?? "openid profile email User.Read";

  return {
    enabled: envEnabled,
    tenantId: process.env.NEXT_PUBLIC_ENTRA_TENANT_ID ?? "",
    clientId: process.env.NEXT_PUBLIC_ENTRA_CLIENT_ID ?? "",
    redirectUri:
      process.env.NEXT_PUBLIC_ENTRA_REDIRECT_URI ??
      "http://localhost:3050/api/auth/callback/entra",
    scopes: rawScopes
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean),
    authorityHost: "https://login.microsoftonline.com",
    requireVerifiedDomain: false,
  };
}

export function validateEntraConfig(
  cfg: EntraIdConfig
): EntraValidationResult {
  const missingFields: string[] = [];
  if (!cfg.tenantId.trim()) missingFields.push("Tenant ID");
  if (!cfg.clientId.trim()) missingFields.push("Client ID (Application ID)");
  if (!cfg.redirectUri.trim()) missingFields.push("Redirect URI");
  return {
    ready: missingFields.length === 0,
    missingFields,
  };
}

/**
 * Builds a standards-compliant Microsoft Entra ID OAuth 2.0 / OIDC PKCE
 * authorization URL. Kept dormant while `cfg.enabled` is false.
 */
export function buildEntraAuthorizeUrl(
  cfg: EntraIdConfig,
  params: { state: string; codeChallenge?: string; nonce?: string }
): string {
  const tenant = encodeURIComponent(cfg.tenantId.trim() || "common");
  const base = `${cfg.authorityHost.replace(/\/+$/, "")}/${tenant}/oauth2/v2.0/authorize`;
  const qs = new URLSearchParams({
    client_id: cfg.clientId.trim(),
    response_type: "code",
    redirect_uri: cfg.redirectUri.trim(),
    response_mode: "query",
    scope: (cfg.scopes.length > 0 ? cfg.scopes : ["openid", "profile", "email"]).join(" "),
    state: params.state,
  });
  if (params.codeChallenge) {
    qs.set("code_challenge", params.codeChallenge);
    qs.set("code_challenge_method", "S256");
  }
  if (params.nonce) {
    qs.set("nonce", params.nonce);
  }
  return `${base}?${qs.toString()}`;
}
