import React, { useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Field, Result, useDelta, fmtBig, fmtNum, OnDelta } from "../ui";
import { DAYS_PER_MONTH, RateCard } from "../lib/pricing";
import { SignalUsage, signalRates } from "../lib/signals";
import { QuerySection } from "./QuerySection";
import { useT } from "../i18n";

/** Metrics and traces: extra ingest, retention (+ extra queries for traces). */
export function SignalTab(p: { signal: "metrics" | "traces"; usage: SignalUsage | null; rates: RateCard; money: (n: number) => string; onDelta: OnDelta }) {
  const { t } = useT();
  const { signal, usage, rates, money } = p;
  const isMetrics = signal === "metrics";
  const r = signalRates(signal, rates);
  const unitLabel = isMetrics ? t("million data points/day") : t("GiB/day");

  const [stored, setStored] = useState(0);
  const [curDays, setCurDays] = useState(0);
  const [newDays, setNewDays] = useState(0);
  useEffect(() => {
    if (!usage) return;
    setStored(+usage.storedGiB.toFixed(1));
    // traces are retained ~1:1 with ingest, so today's retention can be inferred from billing
    if (!isMetrics && usage.ingestPerDay > 0 && usage.storedGiB > 0) {
      const d = Math.round(usage.storedGiB / usage.ingestPerDay);
      setCurDays((c) => c || d); setNewDays((n) => n || d);
    }
  }, [usage, isMetrics]);
  const retMonthly = curDays > 0 ? stored * (newDays / curDays - 1) * r.retainPerGiBDay * DAYS_PER_MONTH : 0;
  useDelta(p.onDelta, `${signal}.retention`, signal, { ingest: 0, retain: retMonthly, query: 0 });

  const [extra, setExtra] = useState(0);
  const [keep, setKeep] = useState(0);
  const extraUnits = isMetrics ? extra * 1e6 : extra;
  // GiB retained per ingested unit: ~1 for traces; for metrics learned from the tenant's own billing
  const gibPerUnit = useMemo(() => {
    if (!isMetrics) return 1;
    return usage && usage.ingestPerDay > 0 && usage.storedGiB > 0 && curDays > 0 ? usage.storedGiB / (curDays * usage.ingestPerDay) : 0;
  }, [isMetrics, usage, curDays]);
  const ingMonthly = extraUnits * DAYS_PER_MONTH * r.ingestPerUnit;
  const retExtraMonthly = extraUnits * gibPerUnit * keep * r.retainPerGiBDay * DAYS_PER_MONTH;
  useDelta(p.onDelta, `${signal}.ingest`, signal, { ingest: ingMonthly, retain: retExtraMonthly, query: 0 });

  const name = isMetrics ? t("metrics") : t("traces");
  return (
    <Flex flexDirection="column" gap={8}>
      <section>
        <h3>{t("Ingest more {name}", { name })}</h3>
        <div className="grid">
          <Field label={t("Additional ingest")} unit={unitLabel} step={isMetrics ? 10 : 0.5} value={extra} onChange={setExtra} />
          <Field label={t("Retention of that data")} unit={t("days")} value={keep} onChange={setKeep} />
        </div>
        <div className="results">
          <Result big label={t("Extra cost per month")} value={money(ingMonthly + retExtraMonthly)} hint={isMetrics ? t("{n} data points per month", { n: fmtBig(extraUnits * DAYS_PER_MONTH) }) : t("{n} GiB per month", { n: fmtBig(extraUnits * DAYS_PER_MONTH) })} />
          <Result label={t("Ingest & Process")} value={money(ingMonthly)} />
          <Result label={t("Retain ({n} days, steady state)", { n: keep })} value={money(retExtraMonthly)} />
        </div>
        {isMetrics && <p className="note">{gibPerUnit > 0
          ? t("Retained size per data point learned from your billing: {n} bytes.", { n: fmtNum(gibPerUnit * 1024 ** 3, 1) })
          : t("No billing data to estimate the retained size of a data point: the retention part of this cost is not included. Click “Load my current usage”.")}</p>}
      </section>

      <section>
        <h3>{t("Increase {name} retention", { name })}</h3>
        <div className="grid">
          <Field label={t("Currently retained")} unit="GiB" step={1} value={stored} onChange={setStored} />
          <Field label={t("Retention now")} unit={t("days")} value={curDays} onChange={setCurDays} />
          <Field label={t("New retention")} unit={t("days")} value={newDays} onChange={setNewDays} />
        </div>
        <div className="results">
          <Result big label={t("Extra retention cost per month (steady state)")} value={money(retMonthly)} hint={t("{x} per year", { x: money(retMonthly * 12) })} />
        </div>
        <p className="note">{usage ? t("Retained volume comes from your billed Retain usage.") : t("Retained volume comes from your billed Retain usage (click “Load my current usage”).")} {t("Retention is assumed to scale volume linearly.")}
          {isMetrics && " " + t("Enter your metrics retention in days (15 months = 462).")}</p>
      </section>

      {!isMetrics && <QuerySection signal="traces" ratePerGiB={rates.tracesQueryPerGiBScanned} money={money} onDelta={p.onDelta} />}
      {isMetrics && <p className="note">{t("Metric queries are not billed, so there is no query cost for metrics.")}</p>}
    </Flex>
  );
}
