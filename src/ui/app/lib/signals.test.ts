import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBillingUsage, currentMonthly, T } from "./signals.ts";
import { DEFAULT_RATES as R, DAYS_PER_MONTH } from "./pricing.ts";

const GiB = 1024 ** 3;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("retain is divided by 24 GiB, ingest by 1 GiB, metrics stay in data points", () => {
  const rec = (type: string, day: string, total: number) => ({ type, day, total });
  const u = buildBillingUsage([
    rec(T.logsIngest, "d1", 100 * GiB), rec(T.logsIngest, "d2", 200 * GiB),
    rec(T.logsRetain, "d1", 24 * 3500 * GiB), rec(T.logsRetain, "d2", 24 * 3500 * GiB),
    rec(T.metricsIngest, "d1", 2e9), rec(T.metricsIngest, "d2", 4e9),
    rec(T.tracesQuery, "d1", 10 * GiB),
  ]);
  assert.equal(u.days, 2);
  close(u.logs.ingestPerDay, 150);
  close(u.logs.storedGiB, 3500);          // 35 days x 100 GiB/day, not 24x that
  close(u.metrics.ingestPerDay, 3e9);
  close(u.traces.queryGiBPerDay, 5);      // 10 GiB seen on 1 of 2 days
});

test("current monthly cost per capability", () => {
  const c = currentMonthly("logs", { ingestPerDay: 100, storedGiB: 3500, storedInclGiB: 0, queryGiBPerDay: 50 }, R);
  close(c.ingest, 100 * DAYS_PER_MONTH * 0.2);
  close(c.retain, 3500 * 0.0007 * DAYS_PER_MONTH);
  close(c.query, 50 * DAYS_PER_MONTH * 0.0035);
  const m = currentMonthly("metrics", { ingestPerDay: 1e9, storedGiB: 100, storedInclGiB: 0, queryGiBPerDay: 5 }, R);
  assert.equal(m.query, 0); // metrics queries are not billed
});

test("no records is an error", () => assert.throws(() => buildBillingUsage([])));
