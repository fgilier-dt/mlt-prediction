/** Builds docs/guide.<lang>.html and .pdf from src/ui/app/lib/docs.ts (PDF needs Google Chrome). */
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { DOCS, renderDocHtml } from "../src/ui/app/lib/docs.ts";

const css = `body{font:14px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;margin:32px auto;max-width:900px;color:#111}
h1{margin:0}h2{margin-top:26px;border-bottom:1px solid #bbb;padding-bottom:4px;break-after:avoid}.doc-sub{color:#666}
table{border-collapse:collapse;width:100%;margin:10px 0;font-size:12.5px}th,td{border:1px solid #bbb;padding:5px 8px;text-align:left;vertical-align:top}th{background:#efe6f6}
tr{break-inside:avoid}code{background:#eee;padding:1px 4px;border-radius:4px;font-size:90%}pre{background:#eee;padding:10px;border-radius:6px;white-space:pre-wrap}
.doc-note{border-left:4px solid #6f2da8;padding:6px 12px;background:#f5eefa}@page{size:A4;margin:16mm}`;

for (const lang of ["fr", "en"] as const) {
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>${DOCS[lang].title} – ${DOCS[lang].subtitle}</title><style>${css}</style></head><body>${renderDocHtml(DOCS[lang])}</body></html>`;
  const file = resolve("docs", `guide.${lang}.html`);
  writeFileSync(file, html);
  execFileSync("google-chrome", ["--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${resolve("docs", `guide.${lang}.pdf`)}`, `file://${file}`], { stdio: "ignore" });
  console.log("built", `docs/guide.${lang}.pdf`);
}
