import React from "react";
import { Result, fmtBig, fmtNum } from "../ui";
import { RateCard } from "../lib/pricing";
import { BillingUsage, Costs, SignalId, ZERO, addCosts, currentMonthly, totalOf } from "../lib/signals";
import { useT } from "../i18n";

export type Deltas = Record<string, { signal: SignalId; d: Costs }>;
const CAPS: ("ingest" | "retain" | "query")[] = ["ingest", "retain", "query"];

export function Overview(p: { usage: BillingUsage | null; rates: RateCard; money: (n: number) => string; deltas: Deltas; onLoad: () => void }) {
  const { t } = useT();
  const { usage, rates, money } = p;
  const signals: SignalId[] = ["metrics", "logs", "traces"];
  const NAMES: Record<SignalId, string> = { logs: t("Logs"), metrics: t("Metrics"), traces: t("Traces") };
  const CAP_NAME = { ingest: t("Ingest & Process"), retain: t("Retain"), query: t("Query") };
  const cur = Object.fromEntries(signals.map((s) => [s, usage ? currentMonthly(s, usage[s], rates) : ZERO])) as Record<SignalId, Costs>;
  const chg = Object.fromEntries(signals.map((s) => [s, Object.values(p.deltas).filter((x) => x.signal === s).reduce((a, x) => addCosts(a, x.d), ZERO)])) as Record<SignalId, Costs>;
  const sum = (f: (s: SignalId) => Costs) => signals.reduce((a, s) => addCosts(a, f(s)), ZERO);
  const curTotal = totalOf(sum((s) => cur[s]));
  const chgTotal = totalOf(sum((s) => chg[s]));

  const usageText = (s: SignalId, c: (typeof CAPS)[number]) => {
    if (!usage) return "–";
    const u = usage[s];
    if (c === "ingest") return s === "metrics" ? t("{n} data points/day", { n: fmtBig(u.ingestPerDay) }) : t("{n} GiB/day", { n: fmtNum(u.ingestPerDay) });
    if (c === "retain") return t("{n} GiB stored", { n: fmtNum(u.storedGiB + (s === "logs" ? u.storedInclGiB : 0)) });
    return t("{n} GiB scanned/day", { n: fmtNum(u.queryGiBPerDay) });
  };
  const sign = (n: number) => (n > 0 ? "+" : "") + p.money(n);
  const perYear = (n: number) => t("{x} per year", { x: n === 0 ? money(0) : sign(n) });

  return (
    <section>
      <h3>{t("Current cost and prediction")}</h3>
      {!usage && <p className="note">{t("No usage loaded yet.")} <button className="link" onClick={p.onLoad}>{t("Load my current usage")}</button> {t("to see what you pay today; scenarios you fill in the other tabs are added below.")}</p>}
      <div className="results row3">
        <Result tone="current" label={t("Current cost / month")} value={money(curTotal)} hint={<>{t("{x} per year", { x: money(curTotal * 12) })}<br />{usage ? t("from the last {n} full days of billing events", { n: usage.days }) : t("load usage first")}</>} />
        <Result tone="predicted" label={t("Predicted cost / month")} value={money(curTotal + chgTotal)} hint={<>{t("{x} per year", { x: money((curTotal + chgTotal) * 12) })}<br />{t("{x} per month vs today", { x: sign(chgTotal) })}</>} />
        <Result tone="delta" label={t("Change per month")} value={sign(chgTotal)} hint={<>{perYear(chgTotal * 12)}<br />{t("sum of every scenario entered in the Metrics, Logs, Traces and Dashboards tabs")}</>} />
      </div>
      <table className="buckets overview">
        <thead><tr><th>{t("Capability")}</th><th>{t("Today (usage)")}</th><th className="n col-cur">{t("Today / month")}</th><th className="n">{t("Change")}</th><th className="n col-pred">{t("Predicted / month")}</th></tr></thead>
        <tbody>
          {signals.map((s) => (
            <React.Fragment key={s}>
              <tr className="group"><td colSpan={5}>{NAMES[s]}</td></tr>
              {CAPS.filter((c) => !(s === "metrics" && c === "query")).map((c) => (
                <tr key={c}>
                  <td>{CAP_NAME[c]}</td>
                  <td>{usageText(s, c)}</td>
                  <td className="n col-cur">{money(cur[s][c])}</td>
                  <td className={"n " + (chg[s][c] > 0 ? "up" : chg[s][c] < 0 ? "down" : "")}>{chg[s][c] === 0 ? "–" : sign(chg[s][c])}</td>
                  <td className="n col-pred"><strong>{money(cur[s][c] + chg[s][c])}</strong></td>
                </tr>
              ))}
              <tr className="sub">
                <td>{t("Subtotal {name}", { name: NAMES[s].toLowerCase() })}</td><td></td>
                <td className="n col-cur">{money(totalOf(cur[s]))}</td>
                <td className={"n " + (totalOf(chg[s]) > 0 ? "up" : totalOf(chg[s]) < 0 ? "down" : "")}>{totalOf(chg[s]) === 0 ? "–" : sign(totalOf(chg[s]))}</td>
                <td className="n col-pred"><strong>{money(totalOf(cur[s]) + totalOf(chg[s]))}</strong></td>
              </tr>
            </React.Fragment>
          ))}
          <tr className="total"><td>{t("Total")}</td><td></td><td className="n col-cur">{money(curTotal)}</td><td className="n">{chgTotal === 0 ? "–" : sign(chgTotal)}</td><td className="n col-pred"><strong>{money(curTotal + chgTotal)}</strong></td></tr>
        </tbody>
      </table>
      <p className="note">{t("Costs are estimated from your billing events and the rates in use, not an invoice. Metrics and traces ingest are shown before the included volume granted with host monitoring is deducted, so the real figure can be lower. Logs retained with included queries are priced at their own rate. Events, RUM, hosts and the other capabilities are not covered.")}</p>
    </section>
  );
}
