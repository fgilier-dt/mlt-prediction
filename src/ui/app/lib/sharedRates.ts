import { appSettingsObjectsClient } from "@dynatrace-sdk/client-app-settings-v2";
import { DEFAULT_RATES, type RateCard } from "./pricing";

const SCHEMA_ID = "team-rates";
export interface SharedRates { rates: RateCard; source: string }

const EXTRA_KEYS = ["metricsIngestPerDataPoint", "metricsRetainPerGiBDay", "tracesIngestPerGiB", "tracesRetainPerGiBDay", "tracesQueryPerGiBScanned"] as const;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

/** Reads the team rates (one object per tenant). Returns null when none were saved yet. */
export async function loadSharedRates(): Promise<SharedRates | null> {
  const { items } = await appSettingsObjectsClient.getAppSettingsObjects({ schemaId: SCHEMA_ID, addFields: "value" });
  const v: any = items?.[0]?.value;
  if (!v) return null;
  const rates = {
    ingestPerGiB: num(v.ingestPerGiB), retainPerGiBDay: num(v.retainPerGiBDay),
    queryPerGiBScanned: num(v.queryPerGiBScanned), retainIncludedQueriesPerGiBDay: num(v.retainIncludedQueriesPerGiBDay),
  };
  if (Object.values(rates).some((x) => x === null) || !/^[A-Z]{3}$/.test(String(v.currency))) return null;
  let extra: Partial<RateCard> = {};
  try { extra = JSON.parse(String(v.extra ?? "{}")); } catch { /* ignore */ }
  const merged: RateCard = { ...DEFAULT_RATES, ...(rates as Omit<RateCard, "currency">), currency: String(v.currency) };
  for (const k of EXTRA_KEYS) { const n = num(extra[k]); if (n !== null) merged[k] = n; }
  return { rates: merged, source: String(v.source ?? "team rates") };
}

/** Creates or updates the team rates, readable by all users of the tenant. */
export async function saveSharedRates(rates: RateCard, source: string): Promise<void> {
  const value = {
    ingestPerGiB: String(rates.ingestPerGiB), retainPerGiBDay: String(rates.retainPerGiBDay),
    queryPerGiBScanned: String(rates.queryPerGiBScanned), retainIncludedQueriesPerGiBDay: String(rates.retainIncludedQueriesPerGiBDay),
    currency: rates.currency, source,
    extra: JSON.stringify(Object.fromEntries(EXTRA_KEYS.map((k) => [k, rates[k]]))),
  };
  const { items } = await appSettingsObjectsClient.getAppSettingsObjects({ schemaId: SCHEMA_ID, addFields: "objectId,version" });
  const existing = items?.[0];
  if (existing) {
    await appSettingsObjectsClient.putAppSettingsObjectByObjectId({ objectId: existing.objectId, optimisticLockingVersion: existing.version ?? "", body: { value } });
    return;
  }
  await appSettingsObjectsClient.postAppSettingsObject({ body: { schemaId: SCHEMA_ID, value } });
  // the response may be empty, so look the new object up to set its permissions
  const { items: after } = await appSettingsObjectsClient.getAppSettingsObjects({ schemaId: SCHEMA_ID, addFields: "objectId" });
  if (!after?.[0]) throw new Error("Rates were saved but the object could not be found to share it");
  // read-only for everyone else: only the owner (and admins) can change the rates
  await appSettingsObjectsClient.putAppSettingsAllUsersPermissionByObjectId({ objectId: after[0].objectId, body: { permissions: ["r"] } });
}
