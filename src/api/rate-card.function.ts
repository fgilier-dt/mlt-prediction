import { credentialVaultClient } from "@dynatrace-sdk/client-classic-environment-v2";
import { classifyVaultError } from "./vault-error";

/**
 * Server-side proxy for the DPS rate-card API.
 * The OAuth client id/secret never reach the browser: they live in the Dynatrace
 * credential vault (type USERNAME_PASSWORD, scope APP_ENGINE; username = client id,
 * password = client secret) and are read here.
 *
 * Needs these hosts in the tenant setting builtin:dt-javascript-runtime.allowed-outbound-connections:
 *   sso.dynatrace.com, api.dynatrace.com
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VAULT_ID = /^CREDENTIALS_VAULT-[0-9A-F]+$/i;

export default async function (payload: { accountUuid?: string; vaultId?: string; test?: boolean }) {
  try {
    return await run(payload);
  } catch (e: any) {
    // never crash: the UI shows this message (no secret is ever part of it)
    return { code: "crashed", error: "Rate-card function failed", detail: String(e?.message ?? e).slice(0, 300) };
  }
}

async function run(payload: { accountUuid?: string; vaultId?: string; test?: boolean }) {
  const accountUuid = payload?.accountUuid?.trim() ?? "";
  const vaultId = payload?.vaultId?.trim() ?? "";
  if (!UUID.test(accountUuid)) return { code: "bad_account", error: "accountUuid must be a UUID" };
  if (!VAULT_ID.test(vaultId)) return { code: "bad_vault", error: "vaultId must look like CREDENTIALS_VAULT-XXXXXXXXXXXXXXXX" };

  let creds: any;
  try {
    creds = await credentialVaultClient.getCredentialsDetails({ id: vaultId });
  } catch (e: any) {
    const code = classifyVaultError(e);
    if (code === "vault_not_found") return { code, error: "No credential vault entry has this ID" };
    if (code === "vault_scope") return { code, error: "The vault entry cannot be read by this app" };
    throw e;
  }
  if (!creds?.username || !creds?.password) return { code: "vault_type", error: "The vault entry must be of type Username/Password (client id / client secret)" };

  const tokenRes = await fetch("https://sso.dynatrace.com/sso/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: creds.username,
      client_secret: creds.password,
      scope: "account-uac-read",
      resource: `urn:dtaccount:${accountUuid}`,
    }).toString(),
  });
  if (!tokenRes.ok) return { code: "token_failed", status: tokenRes.status, error: `OAuth token request failed (HTTP ${tokenRes.status})` };
  const { access_token } = await tokenRes.json();

  const res = await fetch(`https://api.dynatrace.com/sub/v1/accounts/${accountUuid}/rate-cards`, {
    headers: { Authorization: `Bearer ${access_token}`, Accept: "application/json" },
  });
  if (!res.ok) return { code: "api_failed", status: res.status, error: `Rate-card API failed (HTTP ${res.status})` };
  const rateCards = await res.json();
  // test mode: prove the whole chain works without sending the rate card back
  if (payload?.test) return { ok: true, cards: Array.isArray(rateCards) ? rateCards.length : 0 };
  return { rateCards };
}
