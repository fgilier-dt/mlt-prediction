import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRateCard, applyImported } from "./ratecard.ts";
import { DEFAULT_RATES } from "./pricing.ts";
const WANTED_COUNT = 9;

const cap = (name: string, price: string) => ({ name, price, quotedPrice: price, quotedUnitOfMeasure: "GiB" });
const card = (start: string, end: string, price: string) => ({
  quoteNumber: "Q", startTime: start, endTime: end, currencyCode: "EUR",
  capabilities: [cap("Log Management & Analytics - Ingest & Process", price), cap("Log Management & Analytics - Query", "0.003"), cap("Full-Stack Monitoring", "9")],
});

test("picks the currently valid card, maps by name, reports missing", () => {
  const r = parseRateCard([card("2020-01-01T00:00:00Z", "2021-01-01T00:00:00Z", "0.5"), card("2026-01-01T00:00:00Z", "2027-01-01T00:00:00Z", "0.17")], new Date("2026-12-28"));
  assert.equal(r.currency, "EUR");
  assert.equal(r.lines.find((l) => l.field === "ingestPerGiB")!.price, 0.17);
  assert.equal(r.lines.length, 2);
  assert.equal(r.missing.length, WANTED_COUNT - 2);
  const rates = applyImported(DEFAULT_RATES, r);
  assert.equal(rates.queryPerGiBScanned, 0.003);
  assert.equal(rates.retainPerGiBDay, DEFAULT_RATES.retainPerGiBDay); // untouched when missing
});

test("rejects other JSON", () => {
  assert.throws(() => parseRateCard({ foo: 1 }));
});
