import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FR } from "./fr.ts";

const root = new URL("..", import.meta.url).pathname;
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("every t(\"…\") text used in the UI has a French translation", () => {
  const missing: string[] = [];
  for (const f of walk(root).filter((f) => f.endsWith(".tsx") && !f.endsWith("i18n.tsx"))) {
    for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) if (!(m[1] in FR)) missing.push(m[1]);
  }
  assert.deepEqual([...new Set(missing)], []);
});

test("translations keep the same {placeholders} as the English text", () => {
  const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [en, fr] of Object.entries(FR)) assert.equal(ph(fr), ph(en), en);
});

test("dictionary has no stale entries except the rate-source labels", () => {
  const used = new Set<string>(["list prices", "edited manually", "team rates"]);
  for (const f of walk(root).filter((f) => f.endsWith(".tsx"))) for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) used.add(m[1]);
  assert.deepEqual(Object.keys(FR).filter((k) => !used.has(k)), []);
});
