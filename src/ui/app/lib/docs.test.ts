import { test } from "node:test";
import assert from "node:assert/strict";
import { DOCS, renderDocHtml } from "./docs.ts";

const shape = (d: typeof DOCS.en) => d.sections.map((s) => s.blocks.map((b) => "table" in b ? `table${b.table.head.length}x${b.table.rows.length}` : "ul" in b ? `ul${b.ul.length}` : Object.keys(b)[0]).join(","));

test("French and English guides have the same structure", () => {
  assert.deepEqual(shape(DOCS.fr), shape(DOCS.en));
});

test("guide HTML escapes markup and renders inline styles", () => {
  const html = renderDocHtml(DOCS.en);
  assert.ok(html.includes("<strong>"));
  assert.ok(html.includes("<code>dt.system.events</code>"));
  assert.ok(!html.includes("<tenant>"));
});
