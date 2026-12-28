import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBucketRows } from "./split.ts";

const defs = [{ name: "default_logs", retentionDays: 35 }, { name: "audit", retentionDays: 365 }];

test("uses ingest per bucket when billing carries usage.bucket", () => {
  const r = buildBucketRows(100, [
    { bucket: "default_logs", dailyIngestGiB: 80, storedGiB: 2800 },
    { bucket: "audit", dailyIngestGiB: 20, storedGiB: 7300 },
  ], defs, 35);
  assert.deepEqual(r.map((x) => [x.name, x.dailyGiB, x.currentDays]), [["default_logs", 80, 35], ["audit", 20, 365]]);
});

test("derives ingest from retained volume when ingest has no bucket", () => {
  const r = buildBucketRows(100, [
    { bucket: "", dailyIngestGiB: 100, storedGiB: 0 },
    { bucket: "default_logs", dailyIngestGiB: 0, storedGiB: 2800 },
    { bucket: "audit", dailyIngestGiB: 0, storedGiB: 7300 },
  ], defs, 35);
  assert.equal(r.find((x) => x.name === "audit")!.dailyGiB, 20);
  assert.equal(r.find((x) => x.name === "default_logs")!.dailyGiB, 80);
});

test("unattributed remainder goes to default bucket; no data gives single row", () => {
  const r = buildBucketRows(100, [{ bucket: "audit", dailyIngestGiB: 10, storedGiB: 0 }], defs, 35);
  assert.equal(r.find((x) => x.name === "default_logs")!.dailyGiB, 90);
  assert.equal(buildBucketRows(50, [], [], 30)[0].name, "All logs");
});
