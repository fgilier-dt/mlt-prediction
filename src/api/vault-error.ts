/** Maps an error thrown while reading the credential vault to a stable code, or null if unknown. */
export function classifyVaultError(e: any): "vault_not_found" | "vault_scope" | null {
  const msg = String(e?.message ?? e);
  const status = e?.response?.status;
  if (status === 404 || /not found/i.test(msg)) return "vault_not_found";
  if (status === 403 || /scope|permission|belong to another user/i.test(msg)) return "vault_scope";
  return null;
}
