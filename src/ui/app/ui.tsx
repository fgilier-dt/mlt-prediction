import React, { useEffect } from "react";
import type { Costs, SignalId } from "./lib/signals";
import { numberLocale, plainNumber } from "./lib/pricing";

export const num = (v: string) => (Number.isFinite(parseFloat(v)) ? Math.max(0, parseFloat(v)) : 0);

export function Field(p: { label: string; value: number; onChange: (n: number) => void; unit?: string; step?: number }) {
  return (
    <label className="field">
      <span>{p.label}</span>
      <span className="input-row">
        <input type="number" min={0} step={p.step ?? 1} value={p.value} onChange={(e) => p.onChange(num(e.target.value))} />
        {p.unit && <em>{p.unit}</em>}
      </span>
    </label>
  );
}

/** Decimal input that always shows the full number (no 2.5e-7), for tiny unit prices. */
export function DecimalField(p: { label: string; value: number; onChange: (n: number) => void; unit?: string; scale?: number }) {
  // `scale` shows a price per bundle of units (e.g. 1e5 = per 100,000) while the value stays per unit
  const scale = p.scale ?? 1;
  const [text, setText] = React.useState(plainNumber(p.value * scale));
  useEffect(() => {
    const shown = p.value * scale;
    if (Math.abs(Number(text.replace(",", ".")) - shown) > 1e-9 * Math.max(1, Math.abs(shown))) setText(plainNumber(shown));
  }, [p.value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="field">
      <span>{p.label}</span>
      <span className="input-row">
        <input type="text" inputMode="decimal" value={text} onChange={(e) => {
          const raw = e.target.value;
          if (!/^\d*[.,]?\d*$/.test(raw)) return;
          setText(raw);
          const n = Number(raw.replace(",", "."));
          if (raw !== "" && Number.isFinite(n)) p.onChange(n / scale);
        }} onBlur={() => setText(plainNumber(p.value * scale))} />
        {p.unit && <em>{p.unit}</em>}
      </span>
    </label>
  );
}

export function Result(p: { label: string; value: string; big?: boolean; hint?: React.ReactNode; tone?: "current" | "predicted" | "delta" }) {
  return (
    <div className={["result", p.big ? "big" : "", p.tone ?? ""].join(" ").trim()}>
      <span>{p.label}</span>
      <strong>{p.value}</strong>
      {p.hint && <small>{p.hint}</small>}
    </div>
  );
}

/** A scenario reports its monthly cost change; the Overview adds them all up. */
export type OnDelta = (key: string, signal: SignalId, d: Costs) => void;

export function useDelta(onDelta: OnDelta, key: string, signal: SignalId, d: Costs) {
  const sig = JSON.stringify(d);
  useEffect(() => { onDelta(key, signal, d); }, [sig, key, signal]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const fmtNum = (n: number, digits = 1) => n.toLocaleString(numberLocale(), { maximumFractionDigits: digits });
export function fmtBig(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `${fmtNum(n / 1e9, 2)} B`;
  if (a >= 1e6) return `${fmtNum(n / 1e6, 2)} M`;
  return fmtNum(n, 0);
}
