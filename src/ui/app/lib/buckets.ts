export interface LogBucket {
  name: string;
  retentionDays: number;
}

/**
 * Lists Grail buckets holding logs, with their configured retention.
 * Uses the Grail bucket management REST API (scope: storage:bucket-definitions:read).
 */
export async function loadLogBuckets(): Promise<LogBucket[]> {
  const out: LogBucket[] = [];
  let pageKey: string | undefined;
  do {
    const qs = pageKey ? `?page-key=${encodeURIComponent(pageKey)}` : "";
    const res = await fetch(`/platform/storage/management/v1/bucket-definitions${qs}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Bucket API returned ${res.status}${res.status === 403 ? " (missing storage:bucket-definitions:read)" : ""}`);
    const body = await res.json();
    for (const b of body.buckets ?? []) {
      if (b.table === "logs" && b.status !== "deleting") out.push({ name: b.bucketName, retentionDays: Number(b.retentionDays) });
    }
    pageKey = body.nextPageKey;
  } while (pageKey);
  return out;
}

/** Retention to pre-fill: default_logs if present, else the longest one. */
export function pickRetention(buckets: LogBucket[]): number | null {
  if (!buckets.length) return null;
  return (buckets.find((b) => b.name === "default_logs") ?? buckets.reduce((a, b) => (b.retentionDays > a.retentionDays ? b : a))).retentionDays;
}
