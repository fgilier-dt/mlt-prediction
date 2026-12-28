import { DAYS_PER_MONTH, type RateCard } from "./pricing.ts";

export type SignalId = "logs" | "metrics" | "traces";
export interface Costs { ingest: number; retain: number; query: number }
export const ZERO: Costs = { ingest: 0, retain: 0, query: 0 };
export const addCosts = (a: Costs, b: Costs): Costs => ({ ingest: a.ingest + b.ingest, retain: a.retain + b.retain, query: a.query + b.query });
export const totalOf = (c: Costs) => c.ingest + c.retain + c.query;

/** Averages per day over the observed period. Ingest is in GiB, except metrics (data points). */
export interface SignalUsage { ingestPerDay: number; storedGiB: number; storedInclGiB: number; queryGiBPerDay: number }
export interface BillingUsage { days: number; logs: SignalUsage; metrics: SignalUsage; traces: SignalUsage }

export interface SignalRates { ingestPerUnit: number; retainPerGiBDay: number; queryPerGiB: number }
export function signalRates(s: SignalId, r: RateCard): SignalRates {
  if (s === "logs") return { ingestPerUnit: r.ingestPerGiB, retainPerGiBDay: r.retainPerGiBDay, queryPerGiB: r.queryPerGiBScanned };
  if (s === "metrics") return { ingestPerUnit: r.metricsIngestPerDataPoint, retainPerGiBDay: r.metricsRetainPerGiBDay, queryPerGiB: 0 };
  return { ingestPerUnit: r.tracesIngestPerGiB, retainPerGiBDay: r.tracesRetainPerGiBDay, queryPerGiB: r.tracesQueryPerGiBScanned };
}

/** Monthly cost of what the tenant uses today. */
export function currentMonthly(s: SignalId, u: SignalUsage, r: RateCard): Costs {
  const x = signalRates(s, r);
  return {
    ingest: u.ingestPerDay * DAYS_PER_MONTH * x.ingestPerUnit,
    retain: (u.storedGiB * x.retainPerGiBDay + (s === "logs" ? u.storedInclGiB * r.retainIncludedQueriesPerGiBDay : 0)) * DAYS_PER_MONTH,
    query: u.queryGiBPerDay * DAYS_PER_MONTH * x.queryPerGiB,
  };
}

// ---------------------------------------------------------------- billing events
const GiB = 1024 ** 3;
export const T = {
  logsIngest: "Log Management & Analytics - Ingest & Process",
  logsRetain: "Log Management & Analytics - Retain",
  logsRetainIncl: "Log Management & Analytics - Retain with Included Queries",
  logsQuery: "Log Management & Analytics - Query",
  metricsIngest: "Metrics - Ingest & Process",
  metricsRetain: "Metrics - Retain",
  tracesIngest: "Traces - Ingest & Process",
  tracesRetain: "Traces - Retain",
  tracesQuery: "Traces - Query",
} as const;
export const BILLING_TYPES: string[] = Object.values(T);

export interface BillingRecord { type: string; day: string; total: number }

/**
 * Turns per-day billing sums into per-day averages.
 * Retain events are hourly and billed in "bytes x 1/24 day", so the average stored
 * volume is (sum of a day's events) / 24 GiB, not the raw sum.
 */
export function buildBillingUsage(records: BillingRecord[]): BillingUsage {
  const days = new Set(records.map((r) => r.day)).size;
  if (!days) throw new Error("No billing events found for the selected days");
  const avg = (...types: string[]) => records.filter((r) => types.includes(r.type)).reduce((a, r) => a + r.total, 0) / days;
  const usage = (ingest: string, retain: string, query?: string, retainIncl?: string, ingestInGiB = true): SignalUsage => ({
    ingestPerDay: ingestInGiB ? avg(ingest) / GiB : avg(ingest),
    storedGiB: avg(retain) / (24 * GiB),
    storedInclGiB: retainIncl ? avg(retainIncl) / (24 * GiB) : 0,
    queryGiBPerDay: query ? avg(query) / GiB : 0,
  });
  return {
    days,
    logs: usage(T.logsIngest, T.logsRetain, T.logsQuery, T.logsRetainIncl),
    metrics: usage(T.metricsIngest, T.metricsRetain, undefined, undefined, false),
    traces: usage(T.tracesIngest, T.tracesRetain, T.tracesQuery),
  };
}
