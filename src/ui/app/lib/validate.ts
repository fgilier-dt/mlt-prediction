export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const VAULT_ID_RE = /^CREDENTIALS_VAULT-[0-9A-F]+$/i;
export const isUuid = (s: string) => UUID_RE.test(s.trim());
export const isVaultId = (s: string) => VAULT_ID_RE.test(s.trim());
