import React, { useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Button } from "@dynatrace/strato-components/buttons";
import { Field, Result, useDelta, fmtNum, OnDelta } from "../ui";
import { RateCard } from "../lib/pricing";
import { measureScannedGiB } from "../lib/measure";
import { DashInfo, listDashboards, loadDashboardHistory, loadDashboardTiles } from "../lib/dashboards";
import type { DashTile, TileSignal } from "../lib/tiles";
import { useT } from "../i18n";

type TileState = DashTile & { error?: string };

export function DashboardTab(p: { rates: RateCard; money: (n: number) => string; onDelta: OnDelta }) {
  const { t } = useT();
  const { rates, money } = p;
  const SIGNAL_LABEL: Record<TileSignal, string> = { logs: t("Logs"), traces: t("Traces"), none: t("Not billed (metrics)"), other: t("Other (logs rate used)") };
  const [dashboards, setDashboards] = useState<DashInfo[]>([]);
  const [listErr, setListErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [tiles, setTiles] = useState<TileState[]>([]);
  const [loading, setLoading] = useState(false);
  const [runs, setRuns] = useState(0);
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<{ logsGiB: number; tracesGiB: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { listDashboards().then(setDashboards).catch((e) => setListErr(e instanceof Error ? e.message : String(e))); }, []);

  const choose = async (id: string) => {
    setSelected(id); setTiles([]); setHistory(null); setErr(null);
    if (!id) return;
    setLoading(true);
    try {
      const [tl, h] = await Promise.allSettled([loadDashboardTiles(id), loadDashboardHistory(id)]);
      if (tl.status === "fulfilled") setTiles(tl.value); else setErr(`${t("Dashboard")}: ${tl.reason instanceof Error ? tl.reason.message : tl.reason}`);
      if (h.status === "fulfilled") setHistory(h.value);
    } finally { setLoading(false); }
  };

  const setTile = (id: string, patch: Partial<TileState>) => setTiles((x) => x.map((y) => (y.id === id ? { ...y, ...patch } : y)));
  const measure = async (tile: TileState) => {
    setBusy(tile.id); setTile(tile.id, { error: undefined });
    try { setTile(tile.id, { scannedGiB: +(await measureScannedGiB(tile.dql, hours)).toFixed(4) }); }
    catch (e) { setTile(tile.id, { error: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(null); }
  };
  const measureAll = async () => { for (const tile of tiles) if (tile.signal !== "none") await measure(tile); };

  const rateOf = (s: TileSignal) => (s === "traces" ? rates.tracesQueryPerGiBScanned : s === "none" ? 0 : rates.queryPerGiBScanned);
  const calc = useMemo(() => {
    const scan = (f: (x: TileState) => boolean) => tiles.filter(f).reduce((a, x) => a + x.scannedGiB, 0);
    const logsGiB = scan((x) => x.signal === "logs" || x.signal === "other");
    const tracesGiB = scan((x) => x.signal === "traces");
    const perRun = tiles.reduce((a, x) => a + x.scannedGiB * rateOf(x.signal), 0);
    return { logsGiB, tracesGiB, perRun, monthly: perRun * runs, logsMonthly: logsGiB * rates.queryPerGiBScanned * runs, tracesMonthly: tracesGiB * rates.tracesQueryPerGiBScanned * runs };
  }, [tiles, runs, rates]);
  useDelta(p.onDelta, "dashboard.logs", "logs", { ingest: 0, retain: 0, query: calc.logsMonthly });
  useDelta(p.onDelta, "dashboard.traces", "traces", { ingest: 0, retain: 0, query: calc.tracesMonthly });

  const shown = dashboards.filter((d) => d.name.toLowerCase().includes(filter.toLowerCase()));
  const measured = tiles.some((x) => x.scannedGiB > 0);

  return (
    <Flex flexDirection="column" gap={8}>
      <section>
        <h3>{t("Query a dashboard N times a month")}</h3>
        <div className="grid">
          <label className="field">
            <span>{t("Search dashboards")}</span>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("filter by name…")} />
          </label>
          <label className="field">
            <span>{t("Dashboard ({n})", { n: shown.length })}</span>
            <select value={selected} onChange={(e) => choose(e.target.value)}>
              <option value="">{t("Select a dashboard…")}</option>
              {shown.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <Field label={t("Runs per month (extra)")} value={runs} onChange={setRuns} />
        </div>
        {listErr && <p className="error">{t("Could not list dashboards:")} {listErr}</p>}
        {loading && <p className="note">{t("Loading dashboard…")}</p>}
        {err && <p className="error">{err}</p>}

        {selected && !loading && (
          <>
            <Flex gap={8} alignItems="center">
              <Button variant="emphasized" disabled={busy !== null || !tiles.length} onClick={measureAll}>
                {busy ? t("Measuring…") : t("Measure scanned data ({n} tiles)", { n: tiles.filter((x) => x.signal !== "none").length })}
              </Button>
              <span className="note">{t("Runs each tile's query once to read the GiB scanned. These runs are billed like normal queries.")}</span>
            </Flex>
            <div className="results">
              <Result big label={t("Cost for {n} runs per month", { n: runs })} value={money(calc.monthly)}
                hint={measured ? t("{x} per run · {a} GiB logs, {b} GiB traces per run", { x: money(calc.perRun), a: fmtNum(calc.logsGiB, 2), b: fmtNum(calc.tracesGiB, 2) }) : t("Measure the tiles to get a figure")} />
              {history && (history.logsGiB > 0 || history.tracesGiB > 0) && (
                <Result label={t("Already billed to this dashboard (last 30 days)")} value={t("{n} GiB scanned", { n: fmtNum(history.logsGiB + history.tracesGiB, 1) })}
                  hint={t("≈ {x} · best-effort attribution", { x: money(history.logsGiB * rates.queryPerGiBScanned + history.tracesGiB * rates.tracesQueryPerGiBScanned) })} />
              )}
            </div>
          </>
        )}
        {!selected && <p className="note">{t("Pick one of your dashboards, then measure what its tiles scan. The result is added to the Overview.")}</p>}
      </section>

      {selected && !loading && (
        <details className="advanced">
          <summary>{t("Advanced: tiles and DQL")}</summary>
          <div className="grid">
            <Field label={t("Timeframe used to measure")} unit={t("hours")} value={hours} onChange={setHours} />
          </div>
          <p className="note">{t("Edit a tile's DQL, change which data it is priced as, or type the scanned volume yourself. Tiles using dashboard variables ($Var) must have them replaced by a value before measuring.")}</p>
          {tiles.map((x) => (
            <div className="tile" key={x.id}>
              <Flex gap={8} alignItems="center">
                <strong>{x.name}</strong>
                <select value={x.signal} onChange={(e) => setTile(x.id, { signal: e.target.value as TileSignal })}>
                  {(Object.keys(SIGNAL_LABEL) as TileSignal[]).map((s) => <option key={s} value={s}>{SIGNAL_LABEL[s]}</option>)}
                </select>
                {x.hasVariables && <span className="warn">{t("uses variables")}</span>}
              </Flex>
              <textarea value={x.dql} onChange={(e) => setTile(x.id, { dql: e.target.value })} />
              <Flex gap={8} alignItems="center">
                <Field label={t("Scanned per run")} unit="GiB" step={0.1} value={x.scannedGiB} onChange={(n) => setTile(x.id, { scannedGiB: n })} />
                <Button disabled={!x.dql.trim() || busy !== null} onClick={() => measure(x)}>{busy === x.id ? t("Measuring…") : t("Measure with Grail")}</Button>
                <span className="note">{t("{x} per run", { x: money(x.scannedGiB * rateOf(x.signal)) })}</span>
              </Flex>
              {x.error && <p className="error">{x.error}</p>}
            </div>
          ))}
          <Button onClick={() => setTiles([...tiles, { id: `custom-${tiles.length + 1}`, name: t("Custom tile {n}", { n: tiles.length + 1 }), dql: "", signal: "logs", scannedGiB: 1, hasVariables: false }])}>{t("+ Add tile")}</Button>
        </details>
      )}
    </Flex>
  );
}
