import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { Button } from "@dynatrace/strato-components/buttons";
import { DEFAULT_RATES, RateCard, fmtMoney } from "./lib/pricing";
import { loadTenantUsage, loadBillingUsage } from "./lib/usage";
import { loadLogBuckets, pickRetention, LogBucket } from "./lib/buckets";
import { buildBucketRows, BucketRow } from "./lib/split";
import { loadSharedRates } from "./lib/sharedRates";
import type { BillingUsage, Costs, SignalId } from "./lib/signals";
import { Overview, Deltas } from "./tabs/Overview";
import { LogsTab } from "./tabs/LogsTab";
import { SignalTab } from "./tabs/SignalTab";
import { DashboardTab } from "./tabs/DashboardTab";
import { RatesTab } from "./tabs/RatesTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { DocView } from "./tabs/DocView";
import { Logo } from "./Logo";
import { themeFromTextColor } from "./lib/theme";
import { useT, sourceLabel } from "./i18n";

type TabId = "overview" | "logs" | "metrics" | "traces" | "dashboards" | "rates" | "settings";
const TAB_IDS: TabId[] = ["overview", "metrics", "logs", "traces", "dashboards", "rates", "settings"];
export const APP_TITLE = "Metrics, Logs, Traces Prediction";

const RATES_KEY = "rates.v1";
function loadSavedRates(): { rates: RateCard; source: string } | null {
  try {
    const o = JSON.parse(localStorage.getItem(RATES_KEY) ?? "null");
    const keys = ["ingestPerGiB", "retainPerGiBDay", "queryPerGiBScanned", "retainIncludedQueriesPerGiBDay"] as const;
    if (o && keys.every((k) => Number.isFinite(o.rates?.[k]) && o.rates[k] >= 0) && /^[A-Z]{3}$/.test(o.rates.currency)) {
      const merged: RateCard = { ...DEFAULT_RATES };
      for (const k of Object.keys(DEFAULT_RATES) as (keyof RateCard)[]) {
        const v = o.rates[k];
        if (k === "currency") merged.currency = v; else if (Number.isFinite(v) && v >= 0) (merged[k] as number) = v;
      }
      return { rates: merged, source: String(o.source ?? "saved") };
    }
  } catch { /* ignore corrupt value */ }
  return null;
}

export function App() {
  const { t, lang, setLang } = useT();
  const TAB_LABEL: Record<TabId, string> = { overview: t("Overview"), logs: t("Logs"), metrics: t("Metrics"), traces: t("Traces"), dashboards: t("Dashboards"), rates: t("Rate card"), settings: t("Settings") };
  const [tab, setTab] = useState<TabId>("overview");
  const [showDoc, setShowDoc] = useState(false);
  // native controls (dropdown lists…) need to know the host theme, or they show light text on a white popup
  const [theme, setTheme] = useState<"dark" | "light">("light");
  useEffect(() => {
    const detect = () => { const el = document.querySelector(".app"); if (el) setTheme(themeFromTextColor(getComputedStyle(el).color)); };
    detect();
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    mq?.addEventListener("change", detect);
    const mo = new MutationObserver(detect);
    for (const n of [document.documentElement, document.body]) mo.observe(n, { attributes: true });
    return () => { mq?.removeEventListener("change", detect); mo.disconnect(); };
  }, [showDoc]);
  const appClass = `app theme-${theme}`;

  // ---- rates: team rates > this browser's copy > list prices
  const saved = useMemo(loadSavedRates, []);
  const [rates, setRates] = useState<RateCard>(saved?.rates ?? DEFAULT_RATES);
  const [ratesSource, setRatesSource] = useState(saved?.source ?? "list prices");
  useEffect(() => {
    if (ratesSource === "list prices" && JSON.stringify(rates) === JSON.stringify(DEFAULT_RATES)) localStorage.removeItem(RATES_KEY);
    else localStorage.setItem(RATES_KEY, JSON.stringify({ rates, source: ratesSource }));
  }, [rates, ratesSource]);
  useEffect(() => {
    loadSharedRates().then((sr) => { if (sr) { setRates(sr.rates); setRatesSource(`team rates · ${sr.source}`); } }).catch(() => { /* no read access: keep local */ });
  }, []);
  // ---- rate-card access (settings): kept in this browser, the secret itself stays in the vault
  const [acct, setAcct] = useState(() => localStorage.getItem("rc.acct") ?? "");
  const [vault, setVault] = useState(() => localStorage.getItem("rc.vault") ?? "");
  useEffect(() => { localStorage.setItem("rc.acct", acct.trim()); localStorage.setItem("rc.vault", vault.trim()); }, [acct, vault]);
  const money = useCallback((v: number) => fmtMoney(v, rates.currency), [rates.currency]);

  // ---- scenarios report their monthly change here; the Overview adds them up
  const [deltas, setDeltas] = useState<Deltas>({});
  const onDelta = useCallback((key: string, signal: SignalId, d: Costs) => {
    setDeltas((prev) => {
      const old = prev[key];
      if (old && old.signal === signal && old.d.ingest === d.ingest && old.d.retain === d.retain && old.d.query === d.query) return prev;
      return { ...prev, [key]: { signal, d } };
    });
  }, []);

  // ---- current usage from billing events + bucket settings
  const [rows, setRows] = useState<BucketRow[]>([{ name: "All logs", dailyGiB: 0, currentDays: 0, newDays: 0, source: "unattributed" }]);
  const [billing, setBilling] = useState<BillingUsage | null>(null);
  const [buckets, setBuckets] = useState<LogBucket[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const prefill = async () => {
    setLoading(true); setLoadErr(null);
    const [all, logs, b] = await Promise.allSettled([loadBillingUsage(7), loadTenantUsage(7), loadLogBuckets()]);
    const errs: string[] = [];
    const msg = (r: PromiseRejectedResult) => (r.reason instanceof Error ? r.reason.message : String(r.reason));
    const defs = b.status === "fulfilled" ? b.value : [];
    let ret: number | null = null;
    if (b.status === "fulfilled") { setBuckets(b.value); ret = pickRetention(b.value); } else errs.push(`${t("Buckets")}: ${msg(b)}`);
    if (all.status === "fulfilled") setBilling(all.value); else errs.push(`${t("Billing")}: ${msg(all)}`);
    if (logs.status === "fulfilled") {
      ret = ret ?? logs.value.impliedRetentionDays;
      setRows(buildBucketRows(logs.value.dailyIngestGiB, logs.value.byBucket, defs, ret ?? 35));
    } else if (all.status === "fulfilled") errs.push(`${t("Log buckets")}: ${msg(logs as PromiseRejectedResult)}`);
    setLoadErr(errs.length ? errs.join(" · ") : null);
    setLoading(false);
  };

  if (showDoc) return <Flex flexDirection="column" gap={16} padding={24} className={appClass}><DocView onBack={() => setShowDoc(false)} /></Flex>;

  return (
    <Flex flexDirection="column" gap={16} padding={24} className={appClass}>
      <header className="hero">
        <Logo size={64} />
        <div className="hero-text">
          <Heading level={1}>{APP_TITLE}</Heading>
          <Paragraph>{t("See what metrics, logs and traces cost today, and what a change would cost before you make it. Rates in use: {rates}.", { rates: sourceLabel(t, ratesSource) })}</Paragraph>
        </div>
        <button className="doc-btn" onClick={() => setShowDoc(true)}>📄 {t("Documentation")}</button>
        <div className="lang" role="group" aria-label={t("Language")}>
          <button className={lang === "fr" ? "active" : ""} onClick={() => setLang("fr")}>FR</button>
          <button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>EN</button>
        </div>
      </header>

      <div className={"step " + (billing ? "done" : "todo")}>
        <span className="badge">{billing ? "✓" : "1"}</span>
        <div className="step-body">
          <strong>{billing ? t("Step 1 done: your current usage is loaded") : t("Step 1 (required): load your current usage")}</strong>
          <span className="note">
            {billing
              ? t("Averages over the last {n} full days of billing events.", { n: billing.days }) + (buckets.length ? " " + t("Log buckets: {list}.", { list: buckets.map((b) => `${b.name} ${b.retentionDays}${t("d")}`).join(", ") }) : "")
              : t("Without it the Overview shows no current cost and the scenarios start from zero. It reads your billing events and bucket settings.")}
          </span>
          {loadErr && <span className="error">{loadErr}</span>}
        </div>
        <button className="cta cta1" disabled={loading} onClick={prefill}>{loading ? t("Loading…") : billing ? t("Reload") : t("Load my current usage")}</button>
      </div>

      <div className={"step step2 " + (ratesSource === "list prices" ? "todo" : "done")}>
        <span className="badge">{ratesSource === "list prices" ? "2" : "✓"}</span>
        <div className="step-body">
          <strong>{ratesSource === "list prices" ? t("Step 2: check your rate card") : t("Step 2 done: your contract rates are in use")}</strong>
          <span className="note">
            {ratesSource === "list prices"
              ? t("You are using public list prices. Fetch or import the rate card of your contract so that every cost reflects what you really pay.")
              : t("Rates in use: {rates}.", { rates: sourceLabel(t, ratesSource) })}
          </span>
        </div>
        <button className="cta cta2" onClick={() => setTab(ratesSource === "list prices" ? "settings" : "rates")}>{ratesSource === "list prices" ? t("Set my rates") : t("View rates")}</button>
      </div>

      <div className={"step step3 " + (billing ? "active" : "waiting")}>
        <span className="badge">3</span>
        <div className="step-body">
          <strong>{t("Step 3: enter your scenarios and read the Overview")}</strong>
          <span className="note">{t("Use Metrics, Logs, Traces and Dashboards to enter a change (more ingest, more retention, more queries): each one is added to the prediction. The Overview then shows today's cost and the prediction.")}{!billing && " " + t("Do step 1 first for meaningful results.")}</span>
        </div>
        <button className="cta cta3" onClick={() => setTab("overview")}>{t("Open Overview")}</button>
      </div>

      <nav className="tabs">
        {TAB_IDS.map((id) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{TAB_LABEL[id]}</button>)}
      </nav>

      {/* every tab stays mounted so scenarios keep their inputs and feed the Overview */}
      <div hidden={tab !== "overview"}><Overview usage={billing} rates={rates} money={money} deltas={deltas} onLoad={prefill} /></div>
      <div hidden={tab !== "logs"}><LogsTab rates={rates} money={money} rows={rows} setRows={setRows} onDelta={onDelta} /></div>
      <div hidden={tab !== "metrics"}><SignalTab signal="metrics" usage={billing?.metrics ?? null} rates={rates} money={money} onDelta={onDelta} /></div>
      <div hidden={tab !== "traces"}><SignalTab signal="traces" usage={billing?.traces ?? null} rates={rates} money={money} onDelta={onDelta} /></div>
      <div hidden={tab !== "dashboards"}><DashboardTab rates={rates} money={money} onDelta={onDelta} /></div>
      <div hidden={tab !== "rates"}><RatesTab rates={rates} setRates={setRates} source={ratesSource} setSource={setRatesSource} onOpenSettings={() => setTab("settings")} /></div>
      <div hidden={tab !== "settings"}><SettingsTab acct={acct} setAcct={setAcct} vault={vault} setVault={setVault} onOpenRates={() => setTab("rates")} rates={rates} setRates={setRates} setSource={setRatesSource} /></div>
    </Flex>
  );
}
