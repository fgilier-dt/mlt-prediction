import { bytesToGiB } from "./pricing";
import { executeDql } from "./dql";
import { BILLING_TYPES, buildBillingUsage, type BillingUsage } from "./signals";

const INGEST = "Log Management & Analytics - Ingest & Process";
const RETAIN = ["Log Management & Analytics - Retain", "Log Management & Analytics - Retain with Included Queries"];

export interface TenantUsage {
  days: number;
  dailyIngestGiB: number;
  /** Average GiB retained per day (billed Retain GiB-days / day). */
  storedGiB: number;
  /** storedGiB / dailyIngestGiB: an estimate, not the configured bucket retention. */
  impliedRetentionDays: number | null;
  /** Per-bucket averages, from `usage.bucket`. Empty bucket name = events without a bucket. */
  byBucket: BucketUsage[];
}

export interface BucketUsage {
  bucket: string;
  dailyIngestGiB: number;
  storedGiB: number;
}

/** Reads the last `days` full UTC days of log billing events from dt.system.events. */
export async function loadTenantUsage(days = 7): Promise<TenantUsage> {
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end.getTime() - days * 86_400_000);
  const endPlus2h = new Date(end.getTime() + 2 * 3_600_000);
  const types = [INGEST, ...RETAIN].map((t) => `"${t}"`).join(", ");
  const query = `fetch dt.system.events, from: "${start.toISOString()}", to: "${endPlus2h.toISOString()}"
| filter event.kind == "BILLING_USAGE_EVENT"
| filter in(event.type, {${types}})
| dedup {event.id, event.type}
| fieldsAdd effective_start = coalesce(usage.start, timestamp)
| filter effective_start >= toTimestamp("${start.toISOString()}") and effective_start < toTimestamp("${end.toISOString()}")
| summarize bytes = sum(billed_bytes), by: {event.type, bucket = usage.bucket, day = bin(effective_start, 24h)}`;

  const result = await executeDql({ query, maxResultRecords: 1000 });
  const perDay = (match: (t: string) => boolean, bucket?: string) => {
    const byDay = new Map<string, number>();
    for (const r of result?.records ?? []) {
      if (!match(String(r?.["event.type"]))) continue;
      if (bucket !== undefined && String(r?.bucket ?? "") !== bucket) continue;
      const d = String(r?.day);
      byDay.set(d, (byDay.get(d) ?? 0) + Number(r?.bytes ?? 0));
    }
    return byDay;
  };
  // average over the days the *type* was seen, so a bucket missing a day is not diluted
  const ndays = perDay((t) => t === INGEST).size;
  const avg = (m: Map<string, number>) => (ndays ? bytesToGiB([...m.values()].reduce((a, b) => a + b, 0) / ndays) : 0);
  const ingest = perDay((t) => t === INGEST);
  const dailyIngestGiB = avg(ingest);
  const storedGiB = avg(perDay((t) => RETAIN.includes(t))) / 24; // hourly events: GiB-days = bytes / 24 GiB
  if (dailyIngestGiB === 0) throw new Error("No log ingest billing events found for the last full days (is this a DPS tenant, and do you have storage:system:read?)");
  const names = new Set<string>();
  for (const r of result?.records ?? []) names.add(String(r?.bucket ?? ""));
  const byBucket = [...names].map((bucket) => ({
    bucket,
    dailyIngestGiB: +avg(perDay((t) => t === INGEST, bucket)).toFixed(3),
    storedGiB: +(avg(perDay((t) => RETAIN.includes(t), bucket)) / 24).toFixed(2),
  }));
  return {
    days: ingest.size,
    dailyIngestGiB: +dailyIngestGiB.toFixed(2),
    storedGiB: +storedGiB.toFixed(1),
    impliedRetentionDays: storedGiB > 0 ? Math.round(storedGiB / dailyIngestGiB) : null,
    byBucket,
  };
}

/** Average daily billing usage of logs, metrics and traces over the last `days` full UTC days. */
export async function loadBillingUsage(days = 7): Promise<BillingUsage> {
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end.getTime() - days * 86_400_000);
  const endPlus2h = new Date(end.getTime() + 2 * 3_600_000);
  const types = BILLING_TYPES.map((t) => `"${t}"`).join(", ");
  const result = await executeDql({
    query: `fetch dt.system.events, from: "${start.toISOString()}", to: "${endPlus2h.toISOString()}"
| filter event.kind == "BILLING_USAGE_EVENT"
| filter in(event.type, {${types}})
| dedup {event.id, event.type}
| fieldsAdd effective_start = coalesce(usage.start, timestamp)
| filter effective_start >= toTimestamp("${start.toISOString()}") and effective_start < toTimestamp("${end.toISOString()}")
| fieldsAdd amount = if(event.type == "Metrics - Ingest & Process", toDouble(data_points), else: if(event.type == "Traces - Ingest & Process", toDouble(ingested_bytes), else: toDouble(billed_bytes)))
| summarize total = sum(amount), by: {event.type, day = bin(effective_start, 24h)}`,
    maxResultRecords: 1000,
  });
  return buildBillingUsage(result.records.map((r) => ({ type: String(r?.["event.type"]), day: String(r?.day), total: Number(r?.total ?? 0) })));
}
