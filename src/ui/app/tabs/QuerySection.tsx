import React, { useMemo, useState } from "react";
import { Field, Result, useDelta, fmtNum, OnDelta } from "../ui";
import type { SignalId } from "../lib/signals";
import { useT } from "../i18n";

/** "I will run queries scanning X GiB, N times a month." */
export function QuerySection(p: { signal: SignalId; ratePerGiB: number; money: (n: number) => string; onDelta: OnDelta }) {
  const { t } = useT();
  const [scanned, setScanned] = useState(0);
  const [runs, setRuns] = useState(0);
  const monthly = useMemo(() => scanned * runs * p.ratePerGiB, [scanned, runs, p.ratePerGiB]);
  useDelta(p.onDelta, `${p.signal}.query`, p.signal, { ingest: 0, retain: 0, query: monthly });
  return (
    <section>
      <h3>{t("Additional queries")}</h3>
      <div className="grid">
        <Field label={t("Data scanned per run")} unit="GiB" step={0.5} value={scanned} onChange={setScanned} />
        <Field label={t("Runs per month")} value={runs} onChange={setRuns} />
      </div>
      <div className="results">
        <Result big label={t("Extra query cost per month")} value={p.money(monthly)} hint={t("{n} GiB scanned", { n: fmtNum(scanned * runs, 1) })} />
      </div>
      <p className="note">{t("Billed per GiB scanned, not per record returned. For a dashboard, use the Dashboards tab.")}</p>
    </section>
  );
}
