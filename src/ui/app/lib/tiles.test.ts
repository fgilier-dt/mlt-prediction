import { test } from "node:test";
import assert from "node:assert/strict";
import { detectSignal, extractTiles } from "./tiles.ts";

test("detects the data a tile scans", () => {
  assert.equal(detectSignal("fetch logs\n| limit 5"), "logs");
  assert.equal(detectSignal("// c\n  FETCH spans | summarize count()"), "traces");
  assert.equal(detectSignal("timeseries avg(dt.host.cpu.usage)"), "none");
  assert.equal(detectSignal("fetch bizevents"), "other");
});

test("extracts data tiles only and flags variables", () => {
  const t = extractTiles({ tiles: { "1": { type: "data", title: "Errors", query: "fetch logs | filter host == $Host" }, "2": { type: "markdown", content: "x" }, "3": { type: "data", query: "  " } } });
  assert.equal(t.length, 1);
  assert.equal(t[0].name, "Errors");
  assert.ok(t[0].hasVariables);
});
