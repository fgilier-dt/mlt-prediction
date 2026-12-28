import type { RateCard } from "./pricing";

/** One capability line of GET https://api.dynatrace.com/sub/v1/accounts/{account-uuid}/rate-cards */
export interface RcCapability { key?: string; name?: string; quotedPrice?: string; quotedUnitOfMeasure?: string; price?: string }
export interface RcSummary { quoteNumber?: string; startTime?: string; endTime?: string; currencyCode?: string; capabilities?: RcCapability[] }

export interface ImportedLine { field: keyof Omit<RateCard, "currency">; capability: string; price: number; quotedPrice?: string; unit?: string }
export interface ImportedRateCard {
  quote?: string;
  validFrom?: string;
  validTo?: string;
  currency: string;
  lines: ImportedLine[];
  missing: string[];
}

const norm = (s = "") => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
const WANTED: [ImportedLine["field"], string][] = [
  ["metricsIngestPerDataPoint", "metrics ingest and process"],
  ["metricsRetainPerGiBDay", "metrics retain"],
  ["ingestPerGiB", "log management and analytics ingest and process"],
  ["retainPerGiBDay", "log management and analytics retain"],
  ["queryPerGiBScanned", "log management and analytics query"],
  ["retainIncludedQueriesPerGiBDay", "log management and analytics retain with included queries"],
  ["tracesIngestPerGiB", "traces ingest and process"],
  ["tracesRetainPerGiBDay", "traces retain"],
  ["tracesQueryPerGiBScanned", "traces query"],
];

/** Picks the rate card valid at `now` (else the latest) and maps the log capabilities by name. */
export function parseRateCard(json: unknown, now = new Date()): ImportedRateCard {
  const cards: RcSummary[] = Array.isArray(json) ? json : Array.isArray((json as any)?.rateCards) ? (json as any).rateCards : [json as RcSummary];
  if (!cards.length || !cards.every((c) => c && typeof c === "object" && Array.isArray(c.capabilities)))
    throw new Error("Not a rate-card response: expected an array of objects with a `capabilities` list");
  const t = (s?: string) => (s ? Date.parse(s) : NaN);
  const valid = cards.filter((c) => (isNaN(t(c.startTime)) || t(c.startTime) <= +now) && (isNaN(t(c.endTime)) || +now < t(c.endTime)));
  const card = (valid.length ? valid : cards).reduce((a, b) => (t(b.startTime) > t(a.startTime) ? b : a));

  const lines: ImportedLine[] = [];
  const missing: string[] = [];
  for (const [field, wanted] of WANTED) {
    const cap = card.capabilities!.find((c) => norm(c.name) === wanted);
    const price = cap ? Number(cap.price) : NaN;
    if (cap && Number.isFinite(price)) lines.push({ field, capability: cap.name!, price, quotedPrice: cap.quotedPrice, unit: cap.quotedUnitOfMeasure });
    else missing.push(wanted);
  }
  return { quote: card.quoteNumber, validFrom: card.startTime, validTo: card.endTime, currency: card.currencyCode ?? "USD", lines, missing };
}

export function applyImported(base: RateCard, imp: ImportedRateCard): RateCard {
  const next = { ...base, currency: imp.currency };
  for (const l of imp.lines) next[l.field] = l.price;
  return next;
}
