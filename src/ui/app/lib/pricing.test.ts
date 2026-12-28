import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RATES as R, retentionCost, ingestCost, queryCost, DAYS_PER_MONTH } from "./pricing.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("retention 35 -> 90 days at 100 GiB/day", () => {
  const x = retentionCost({ dailyIngestGiB: 100, currentDays: 35, newDays: 90 }, R);
  close(x.storedGiBNew, 9000);
  close(x.monthlyDelta, 55 * 100 * 0.0007 * DAYS_PER_MONTH);
  close(x.yearlyDelta, x.monthlyDelta * 12);
});

test("5 GiB extra ingest, kept 35 days", () => {
  const x = ingestCost({ extraGiB: 5, periodDays: 1, retentionDays: 35 }, R);
  close(x.ingestOnce, 1.0);
  close(x.retainCost, 5 * 35 * 0.0007);
  close(x.total, 1.0 + 0.1225);
});

test("dashboard 30 runs, 2 tiles", () => {
  const x = queryCost({ tiles: [{ name: "a", scannedGiB: 10 }, { name: "b", scannedGiB: 2.5 }], runs: 30 }, R);
  close(x.scannedPerRunGiB, 12.5);
  close(x.total, 12.5 * 30 * 0.0035);
});

import { plainNumber } from "./pricing.ts";
test("plainNumber never uses exponent notation", () => {
  assert.equal(plainNumber(2.5e-7), "0.00000025");
  assert.equal(plainNumber(0.0000015), "0.0000015");
  assert.equal(plainNumber(0.12), "0.12");
  assert.equal(plainNumber(10), "10");
  assert.equal(plainNumber(0), "0");
});
