import React, { useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Button } from "@dynatrace/strato-components/buttons";
import { Field, Result, num, useDelta, fmtNum, OnDelta } from "../ui";
import { RateCard, ingestCost, retentionCost } from "../lib/pricing";
import type { BucketRow } from "../lib/split";
import { QuerySection } from "./QuerySection";
import { useT } from "../i18n";

export function LogsTab(p: { rates: RateCard; money: (n: number) => string; rows: BucketRow[]; setRows: React.Dispatch<React.SetStateAction<BucketRow[]>>; onDelta: OnDelta }) {
  const { t } = useT();
  const { rates, money, rows, setRows } = p;
  const setRow = (i: number, patch: Partial<BucketRow>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  // retention
  const ret = useMemo(() => {
    const parts = rows.map((r) => retentionCost({ dailyIngestGiB: r.dailyGiB, currentDays: r.currentDays, newDays: r.newDays }, rates));
    const sum = (f: (x: typeof parts[number]) => number) => parts.reduce((a, x) => a + f(x), 0);
    return {
      parts, storedGiBCurrent: sum((x) => x.storedGiBCurrent), storedGiBNew: sum((x) => x.storedGiBNew),
      monthlyCurrent: sum((x) => x.monthlyCurrent), monthlyNew: sum((x) => x.monthlyNew),
      monthlyDelta: sum((x) => x.monthlyDelta), yearlyDelta: sum((x) => x.yearlyDelta),
      monthsToSteadyState: Math.max(0, ...parts.map((x) => x.monthsToSteadyState)),
    };
  }, [rows, rates]);
  useDelta(p.onDelta, "logs.retention", "logs", { ingest: 0, retain: ret.monthlyDelta, query: 0 });

  // extra ingest
  const [extra, setExtra] = useState(0);
  const [period, setPeriod] = useState(1);
  const [keepManual, setKeep] = useState(0);
  const [target, setTarget] = useState("");
  const [custom, setCustom] = useState(false);
  useEffect(() => {
    if (!custom && !rows.some((r) => r.name === target)) setTarget(rows.find((r) => r.name === "default_logs")?.name ?? rows[0]?.name ?? "");
  }, [rows, custom, target]);
  const targetRow = rows.find((r) => r.name === target);
  const keep = !custom && targetRow ? targetRow.currentDays : keepManual;
  const ing = useMemo(() => ingestCost({ extraGiB: extra, periodDays: period, retentionDays: keep }, rates), [extra, period, keep, rates]);
  useDelta(p.onDelta, "logs.ingest", "logs", { ingest: ing.ingestMonthly, retain: ing.retainMonthly, query: 0 });

  return (
    <Flex flexDirection="column" gap={8}>
      <section>
        <h3>{t("Ingest more logs")}</h3>
        <div className="grid">
          <Field label={t("Additional volume")} unit="GiB" value={extra} onChange={setExtra} step={0.5} />
          <Field label={t("…per period of")} unit={t("days")} value={period} onChange={setPeriod} />
          <label className="field">
            <span>{t("Target bucket")}</span>
            <select value={custom ? "" : target} onChange={(e) => { setCustom(e.target.value === ""); if (e.target.value) setTarget(e.target.value); }}>
              <option value="">{t("Custom retention")}</option>
              {rows.map((r) => <option key={r.name} value={r.name}>{r.name} ({r.currentDays} {t("d")})</option>)}
            </select>
          </label>
          <Field label={t("Retention of that data")} unit={t("days")} value={keep} onChange={(n) => { setCustom(true); setKeep(n); }} />
        </div>
        <div className="results">
          <Result big label={t("Cost of this volume (ingest + retention)")} value={money(ing.total)} />
          <Result label={t("Ingest & Process (one-off)")} value={money(ing.ingestOnce)} />
          <Result label={t("Retain for {n} days", { n: keep })} value={money(ing.retainCost)} />
          <Result label={t("Per month if it repeats")} value={money(ing.monthlyIfRecurring)} hint={t("every {n} day(s)", { n: period })} />
        </div>
      </section>

      <section>
        <h3>{t("Increase retention")}</h3>
        <table className="buckets">
          <thead><tr><th>{t("Bucket")}</th><th>{t("Ingest (GiB/day)")}</th><th>{t("Retention now (days)")}</th><th>{t("New retention (days)")}</th><th>{t("Extra / month")}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name}>
                <td>{r.name}{r.source !== "billing" && r.source !== "unattributed" ? <em title={t("Derived from billed Retain volume ÷ retention")}> ({t("derived")})</em> : null}</td>
                <td><input type="number" min={0} step={0.1} value={r.dailyGiB} onChange={(e) => setRow(i, { dailyGiB: num(e.target.value) })} /></td>
                <td><input type="number" min={0} value={r.currentDays} onChange={(e) => setRow(i, { currentDays: num(e.target.value) })} /></td>
                <td><input type="number" min={0} value={r.newDays} onChange={(e) => setRow(i, { newDays: num(e.target.value) })} /></td>
                <td>{money(ret.parts[i].monthlyDelta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Flex gap={8} alignItems="center">
          <span className="note">{t("Set all new retentions to")}</span>
          <input className="mini" type="number" min={0} placeholder={t("days")} onChange={(e) => setRows((r) => r.map((x) => ({ ...x, newDays: num(e.target.value) })))} />
          <Button onClick={() => setRows([...rows, { name: `Bucket ${rows.length + 1}`, dailyGiB: 0, currentDays: 0, newDays: 0, source: "unattributed" }])}>{t("+ Add bucket")}</Button>
        </Flex>
        <div className="results">
          <Result big label={t("Extra retention cost per month (steady state)")} value={money(ret.monthlyDelta)} hint={t("{x} per year", { x: money(ret.yearlyDelta) })} />
          <Result label={t("Retain cost today / month")} value={money(ret.monthlyCurrent)} hint={t("{n} GiB stored", { n: fmtNum(ret.storedGiBCurrent, 0) })} />
          <Result label={t("Retain cost after / month")} value={money(ret.monthlyNew)} hint={t("{n} GiB stored", { n: fmtNum(ret.storedGiBNew, 0) })} />
        </div>
        <p className="note">{t("The extra storage builds up gradually: the full amount is reached after ~{n} months.", { n: ret.monthsToSteadyState.toFixed(1) })} {t("Bills are based on ingested (uncompressed) volume.")}</p>
      </section>

      <QuerySection signal="logs" ratePerGiB={rates.queryPerGiBScanned} money={money} onDelta={p.onDelta} />
    </Flex>
  );
}
