import type { BucketUsage } from "./usage";
import type { LogBucket } from "./buckets";

export interface BucketRow {
  name: string;
  dailyGiB: number;
  currentDays: number;
  newDays: number;
  /** How the daily volume was obtained. */
  source: "billing" | "derived-from-retain" | "unattributed";
}

const DEFAULT_BUCKET = "default_logs";

/**
 * Combines billing usage per bucket with configured bucket retention.
 *  - ingest volume per bucket comes from `usage.bucket` on ingest events;
 *  - if ingest events carry no bucket, it is derived as stored GiB / retention days;
 *  - whatever part of the total ingest cannot be attributed goes to the default bucket.
 */
export function buildBucketRows(
  totalDailyGiB: number,
  usage: BucketUsage[],
  defs: LogBucket[],
  fallbackDays: number,
): BucketRow[] {
  const retention = new Map(defs.map((b) => [b.name, b.retentionDays]));
  const defaultDays = retention.get(DEFAULT_BUCKET) ?? fallbackDays;
  const rows = new Map<string, BucketRow>();
  const set = (name: string, dailyGiB: number, source: BucketRow["source"]) => {
    const days = retention.get(name) ?? defaultDays;
    rows.set(name, { name, dailyGiB: +dailyGiB.toFixed(3), currentDays: days, newDays: days, source });
  };

  const named = usage.filter((u) => u.bucket !== "");
  const hasIngestByBucket = named.some((u) => u.dailyIngestGiB > 0);
  for (const u of named) {
    if (hasIngestByBucket) {
      if (u.dailyIngestGiB > 0) set(u.bucket, u.dailyIngestGiB, "billing");
    } else if (u.storedGiB > 0) {
      const d = retention.get(u.bucket);
      if (d) set(u.bucket, u.storedGiB / d, "derived-from-retain");
    }
  }
  if (!rows.size) {
    set("All logs", totalDailyGiB, "unattributed");
    return [...rows.values()];
  }
  const attributed = [...rows.values()].reduce((s, r) => s + r.dailyGiB, 0);
  const rest = totalDailyGiB - attributed;
  if (rest > Math.max(0.01, totalDailyGiB * 0.02)) {
    const existing = rows.get(DEFAULT_BUCKET);
    if (existing) existing.dailyGiB = +(existing.dailyGiB + rest).toFixed(3);
    else set(DEFAULT_BUCKET, rest, "unattributed");
  }
  return [...rows.values()].sort((a, b) => b.dailyGiB - a.dailyGiB);
}
