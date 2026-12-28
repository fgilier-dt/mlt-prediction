import React, { useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Button } from "@dynatrace/strato-components/buttons";
import { DecimalField } from "../ui";
import { DEFAULT_RATES, RateCard } from "../lib/pricing";
import { saveSharedRates } from "../lib/sharedRates";
import { useT, sourceLabel } from "../i18n";

export function RatesTab(p: { rates: RateCard; setRates: (r: RateCard) => void; source: string; setSource: (s: string) => void; onOpenSettings: () => void }) {
  const { t } = useT();
  const { rates, setRates, source, setSource } = p;
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const shareRates = async () => {
    setShareMsg(null);
    try {
      const src = source.replace(/^team rates · /, "");
      await saveSharedRates(rates, src);
      setSource(`team rates · ${src}`);
      setShareMsg(t("Saved for all users of this tenant."));
    } catch (e) { setShareMsg(`${t("Could not save team rates:")} ${e instanceof Error ? e.message : e} ${t("(only the user who first saved them, or an admin, can change them)")}`); }
  };


  const f = (k: keyof Omit<RateCard, "currency">, label: string, unit: string, scale = 1) => (
    <DecimalField label={label} unit={unit} scale={scale} value={rates[k]} onChange={(n) => { setRates({ ...rates, [k]: n }); setSource("edited manually"); }} />
  );

  return (
    <section>
      <h3>{t("Your rate card")}</h3>
      <p className="note">{t("Current rates:")} <strong>{sourceLabel(t, source)}</strong> ({rates.currency}). {t("Kept in this browser between visits; “Save as team rates” shares them with every user of the app. Defaults are public list prices: replace them with your contract rates.")}</p>
      <h4>{t("Metrics")}</h4>
      <div className="grid">
        {f("metricsIngestPerDataPoint", t("Ingest & Process"), t("per 100,000 data points"), 1e5)}
        {f("metricsRetainPerGiBDay", t("Retain"), t("per GiB-day"))}
      </div>
      <h4>{t("Logs")}</h4>
      <div className="grid">
        {f("ingestPerGiB", t("Ingest & Process"), t("per GiB"))}
        {f("retainPerGiBDay", t("Retain"), t("per GiB-day"))}
        {f("queryPerGiBScanned", t("Query"), t("per GiB scanned"))}
        {f("retainIncludedQueriesPerGiBDay", t("Retain with included queries"), t("per GiB-day"))}
      </div>
      <h4>{t("Traces")}</h4>
      <div className="grid">
        {f("tracesIngestPerGiB", t("Ingest & Process"), t("per GiB"))}
        {f("tracesRetainPerGiBDay", t("Retain"), t("per GiB-day"))}
        {f("tracesQueryPerGiBScanned", t("Query"), t("per GiB scanned"))}
        <label className="field"><span>{t("Currency")}</span>
          <input value={rates.currency} maxLength={3} onChange={(e) => setRates({ ...rates, currency: e.target.value.toUpperCase() })} /></label>
      </div>
      <Flex gap={8} alignItems="center">
        <Button onClick={() => { setRates(DEFAULT_RATES); setSource("list prices"); }}>{t("Reset to list prices")}</Button>
        <Button variant="emphasized" onClick={shareRates}>{t("Save as team rates")}</Button>
        {shareMsg && <span className="note">{shareMsg}</span>}
      </Flex>
      <p className="note">{t("To fetch or import the rate card of your contract, use the Settings tab.")} <button className="link" onClick={p.onOpenSettings}>{t("Open Settings")}</button></p>
    </section>
  );
}
