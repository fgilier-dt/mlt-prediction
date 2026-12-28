/**
 * Grail log cost model (Dynatrace Platform Subscription, "DPS").
 * Default rates are PUBLIC LIST PRICES in USD and must be replaced by the
 * customer's own rate card (contracts differ). All rates are editable in the UI.
 *
 *  - Ingest & Process : per GiB ingested (one-off, at ingestion time)
 *  - Retain           : per GiB per day of data kept in Grail
 *  - Query            : per GiB of data scanned by DQL
 *
 * Billing details: https://docs.dynatrace.com/docs/license/capabilities/log-analytics
 */
export interface RateCard {
  ingestPerGiB: number;
  retainPerGiBDay: number;
  queryPerGiBScanned: number;
  /** Alternative retention model that bundles queries. */
  retainIncludedQueriesPerGiBDay: number;
  /** Metrics: no query charge exists. */
  metricsIngestPerDataPoint: number;
  metricsRetainPerGiBDay: number;
  tracesIngestPerGiB: number;
  tracesRetainPerGiBDay: number;
  tracesQueryPerGiBScanned: number;
  currency: string;
}

export const DEFAULT_RATES: RateCard = {
  ingestPerGiB: 0.2,
  retainPerGiBDay: 0.0007,
  queryPerGiBScanned: 0.0035,
  retainIncludedQueriesPerGiBDay: 0.02,
  metricsIngestPerDataPoint: 0.0000015,
  metricsRetainPerGiBDay: 0.0007,
  tracesIngestPerGiB: 0.2,
  tracesRetainPerGiBDay: 0.0007,
  tracesQueryPerGiBScanned: 0.0035,
  currency: "USD",
};

export const DAYS_PER_MONTH = 30.4375;

// ---------------------------------------------------------------- retention
export interface RetentionInput {
  dailyIngestGiB: number;
  currentDays: number;
  newDays: number;
}
export interface RetentionResult {
  storedGiBCurrent: number;
  storedGiBNew: number;
  monthlyCurrent: number;
  monthlyNew: number;
  monthlyDelta: number;
  yearlyDelta: number;
  /** Months until the new retention is fully "filled" and the delta reaches steady state. */
  monthsToSteadyState: number;
}

/** Steady-state cost of keeping `days` of data: stored volume = daily ingest x days. */
export function retentionCost(i: RetentionInput, r: RateCard): RetentionResult {
  const storedGiBCurrent = i.dailyIngestGiB * i.currentDays;
  const storedGiBNew = i.dailyIngestGiB * i.newDays;
  const monthlyCurrent = storedGiBCurrent * r.retainPerGiBDay * DAYS_PER_MONTH;
  const monthlyNew = storedGiBNew * r.retainPerGiBDay * DAYS_PER_MONTH;
  return {
    storedGiBCurrent,
    storedGiBNew,
    monthlyCurrent,
    monthlyNew,
    monthlyDelta: monthlyNew - monthlyCurrent,
    yearlyDelta: (monthlyNew - monthlyCurrent) * 12,
    monthsToSteadyState: Math.max(0, i.newDays - i.currentDays) / DAYS_PER_MONTH,
  };
}

// ------------------------------------------------------------------- ingest
export interface IngestInput {
  /** Extra volume ingested, in GiB, over `periodDays`. */
  extraGiB: number;
  periodDays: number;
  retentionDays: number;
}
export interface IngestResult {
  ingestOnce: number;
  /** Retention cost of this extra volume, for the period it is kept. */
  retainCost: number;
  total: number;
  /** Extrapolated to a month if the volume repeats every `periodDays`. */
  monthlyIfRecurring: number;
  /** The two parts of monthlyIfRecurring (steady state). */
  ingestMonthly: number;
  retainMonthly: number;
}

/** One-off ingest charge + the cost of keeping that data for `retentionDays`. */
export function ingestCost(i: IngestInput, r: RateCard): IngestResult {
  const ingestOnce = i.extraGiB * r.ingestPerGiB;
  const retainCost = i.extraGiB * i.retentionDays * r.retainPerGiBDay;
  const perMonth = (v: number) => (i.periodDays > 0 ? (v / i.periodDays) * DAYS_PER_MONTH : 0);
  return {
    ingestOnce, retainCost, total: ingestOnce + retainCost,
    monthlyIfRecurring: perMonth(ingestOnce + retainCost),
    ingestMonthly: perMonth(ingestOnce), retainMonthly: perMonth(retainCost),
  };
}

// -------------------------------------------------------------------- query
export interface QueryTile {
  name: string;
  scannedGiB: number;
}
export interface QueryInput {
  tiles: QueryTile[];
  runs: number;
}
export interface QueryResult {
  scannedPerRunGiB: number;
  costPerRun: number;
  totalScannedGiB: number;
  total: number;
}

/** A dashboard run executes every tile once; cost = scanned GiB x rate. */
export function queryCost(i: QueryInput, r: RateCard): QueryResult {
  const scannedPerRunGiB = i.tiles.reduce((s, t) => s + t.scannedGiB, 0);
  const costPerRun = scannedPerRunGiB * r.queryPerGiBScanned;
  return {
    scannedPerRunGiB,
    costPerRun,
    totalScannedGiB: scannedPerRunGiB * i.runs,
    total: costPerRun * i.runs,
  };
}

export const BYTES_PER_GIB = 1024 ** 3;
export const bytesToGiB = (b: number) => b / BYTES_PER_GIB;

/** Full decimal text of a number, never in exponent notation (0.00000025, not 2.5e-7). */
export function plainNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const s = n.toFixed(12);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

let LOCALE = "en-US";
export const setNumberLocale = (l: string) => { LOCALE = l; };
export const numberLocale = () => LOCALE;

export function fmtMoney(v: number, currency: string): string {
  const digits = Math.abs(v) < 1 ? 4 : 2;
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(v);
}
