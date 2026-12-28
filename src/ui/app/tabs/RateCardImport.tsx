import React, { useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Button } from "@dynatrace/strato-components/buttons";
import { plainNumber, type RateCard } from "../lib/pricing";
import { parseRateCard, applyImported, ImportedRateCard } from "../lib/ratecard";
import { useT } from "../i18n";
import { isUuid, isVaultId } from "../lib/validate";

type Origin = "fetch" | "manual";

function Step(p: { n: number; title: string; state: "done" | "active" | "locked"; children: React.ReactNode }) {
  return (
    <div className={"sstep " + p.state}>
      <span className="sbadge">{p.state === "done" ? "✓" : p.n}</span>
      <div className="sbody">
        <strong>{p.title}</strong>
        {p.children}
      </div>
    </div>
  );
}

/** Rate-card access in three steps: 1 enter ids, 2 test the connection, 3 fetch the card (or import JSON by hand). */
export function RateCardImport(p: {
  acct: string; setAcct: (s: string) => void; vault: string; setVault: (s: string) => void;
  rates: RateCard; setRates: (r: RateCard) => void; setSource: (s: string) => void; onOpenRates: () => void;
}) {
  const { t } = useT();
  const { rates, setRates, setSource, acct, vault } = p;
  const acctOk = isUuid(acct);
  const vaultOk = isVaultId(vault);
  const ready = acctOk && vaultOk;

  const [rcText, setRcText] = useState("");
  const [rcImp, setRcImp] = useState<ImportedRateCard | null>(null);
  const [origin, setOrigin] = useState<Origin>("fetch");
  const [fetchErr, setFetchErr] = useState<string | null>(null);
  const [manualErr, setManualErr] = useState<string | null>(null);
  const [rcBusy, setRcBusy] = useState(false);
  const [applied, setApplied] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testBusy, setTestBusy] = useState(false);

  const fnError = (b: any): string => {
    switch (b.code) {
      case "bad_account": return t("The account UUID is not valid. Expected format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.");
      case "bad_vault": return t("The credential vault ID is not valid. Expected format: CREDENTIALS_VAULT-XXXXXXXXXXXXXXXX.");
      case "vault_not_found": return t("No credential vault entry has this ID. Check the ID in the Credential vault app.");
      case "vault_scope": return t("The vault entry cannot be read by this app. Check that its scope is set to APP_ENGINE.");
      case "vault_type": return t("The vault entry must be of type Username/Password (client id / client secret).");
      case "token_failed": return t("The OAuth token request failed (HTTP {status}). Check the client id and secret in the vault, and the account UUID.", { status: b.status });
      case "api_failed": return t("The rate-card API call failed (HTTP {status}). Check that the OAuth client has the account-viewer permission.", { status: b.status });
      case "crashed": return t("The rate-card function failed: {detail}", { detail: b.detail ?? "" });
      default: return t("Unexpected response from the rate-card function.");
    }
  };
  const callFunction = async (test: boolean) => {
    const res = await fetch("/api/rate-card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountUuid: acct.trim(), vaultId: vault.trim(), test }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.error || body.code) throw new Error(body.code ? fnError(body) : body.error ?? `HTTP ${res.status}`);
    return body;
  };
  const testConnection = async () => {
    setTestBusy(true); setTestMsg(null);
    try {
      const b = await callFunction(true);
      setTestMsg({ ok: true, text: t("Connection OK: vault entry read, OAuth token obtained, rate-card API reachable ({n} rate card(s) found).", { n: b.cards ?? 0 }) });
    } catch (e) { setTestMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }); }
    finally { setTestBusy(false); }
  };
  const fetchRc = async () => {
    setRcBusy(true); setFetchErr(null); setApplied(false);
    try {
      const body = await callFunction(false);
      setRcText(JSON.stringify(body.rateCards, null, 2));
      setRcImp(parseRateCard(body.rateCards)); setOrigin("fetch");
    } catch (e) { setRcImp(null); setFetchErr(e instanceof Error ? e.message : String(e)); }
    finally { setRcBusy(false); }
  };
  const previewRc = () => {
    setApplied(false);
    try { setRcImp(parseRateCard(JSON.parse(rcText))); setOrigin("manual"); setManualErr(null); }
    catch (e) { setRcImp(null); setManualErr(e instanceof Error ? e.message : String(e)); }
  };

  const preview = (o: Origin) => rcImp && origin === o && (
    <div>
      <p className="note">{t("Quote")} {rcImp.quote ?? "?"} · {rcImp.currency} · {t("valid")} {rcImp.validFrom?.slice(0, 10) ?? "?"} → {rcImp.validTo?.slice(0, 10) ?? "?"}</p>
      <table className="buckets"><thead><tr><th>{t("Capability")}</th><th>price</th><th>quotedPrice</th><th>{t("unit")}</th></tr></thead>
        <tbody>{rcImp.lines.map((l) => <tr key={l.field}><td>{l.capability}</td><td>{plainNumber(l.price)}</td><td>{l.quotedPrice}</td><td>{l.unit}</td></tr>)}</tbody></table>
      {rcImp.missing.length > 0 && <p className="note">{t("Not found (current rate kept):")} {rcImp.missing.join(", ")}</p>}
      <p className="note">{t("Check that the units are per GiB / per GiB-day / per GiB scanned (per data point for metrics ingest) before applying.")}</p>
      <Button variant="emphasized" disabled={!rcImp.lines.length} onClick={() => { setRates(applyImported(rates, rcImp)); setSource(`rate card ${rcImp.quote ?? ""} (${rcImp.validFrom?.slice(0, 10) ?? "?"} → ${rcImp.validTo?.slice(0, 10) ?? "?"})`); setRcImp(null); setApplied(true); }}>{t("Apply these rates")}</Button>
    </div>
  );

  return (
    <div className="ssteps">
      <p className="note">{t("Uses an OAuth client stored in the Dynatrace credential vault (type Username/Password: client id / client secret, scope APP_ENGINE). The secret stays on the server side.")}</p>

      <Step n={1} title={t("1. Enter your account UUID and vault ID")} state={ready ? "done" : "active"}>
        <div className="grid">
          <label className="field"><span>{t("Account UUID")}</span>
            <input className={acct && !acctOk ? "invalid" : ""} aria-invalid={!!acct && !acctOk} value={acct} onChange={(e) => p.setAcct(e.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
            {acct && !acctOk && <small className="error">{t("The account UUID is not valid. Expected format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.")}</small>}
            <small className="note">{t("Account Management > Identity & access management > OAuth clients.")}</small>
          </label>
          <label className="field"><span>{t("Credential vault ID")}</span>
            <input className={vault && !vaultOk ? "invalid" : ""} aria-invalid={!!vault && !vaultOk} value={vault} onChange={(e) => p.setVault(e.target.value)} placeholder="CREDENTIALS_VAULT-XXXXXXXXXXXXXXXX" />
            {vault && !vaultOk && <small className="error">{t("The credential vault ID is not valid. Expected format: CREDENTIALS_VAULT-XXXXXXXXXXXXXXXX.")}</small>}
            <small className="note">{t("Credential vault app > your entry (type Username/Password, scope APP_ENGINE) > copy its ID.")}</small>
          </label>
        </div>
      </Step>

      <Step n={2} title={t("2. Test the connection")} state={!ready ? "locked" : testMsg?.ok ? "done" : "active"}>
        <span className="note">{ready ? t("Checks the vault entry, the OAuth token and the rate-card API, without downloading the card.") : t("Complete step 1 first.")}</span>
        <Flex gap={8} alignItems="center">
          <Button variant="emphasized" disabled={!ready || testBusy || rcBusy} onClick={testConnection}>{testBusy ? t("Testing…") : t("Test connection")}</Button>
        </Flex>
        {testMsg && <p className={testMsg.ok ? "ok" : "error"}>{testMsg.ok ? "✓ " : ""}{testMsg.text}</p>}
      </Step>

      <Step n={3} title={t("3. Fetch your rate card")} state={!ready ? "locked" : rcImp && origin === "fetch" || applied ? "done" : "active"}>
        <span className="note">{ready ? t("Downloads the rate card of your contract and shows a preview before anything is applied.") : t("Complete step 1 first.")}</span>
        <Flex gap={8} alignItems="center">
          <Button variant="emphasized" disabled={!ready || rcBusy || testBusy} onClick={fetchRc}>{rcBusy ? t("Fetching…") : t("Fetch rate card")}</Button>
        </Flex>
        {fetchErr && <p className="error">{fetchErr}</p>}
        {preview("fetch")}
        {applied && <p className="ok">{t("Rates applied.")} <button className="link" onClick={p.onOpenRates}>{t("Go to the Rate card tab")}</button></p>}
      </Step>

      <h4>{t("Or import it manually")}</h4>
      <p className="note">{t("Paste the JSON returned by")} <code>GET https://api.dynatrace.com/sub/v1/accounts/&lt;account-uuid&gt;/rate-cards</code> ({t("OAuth scope")} <code>account-uac-read</code>). {t("The card valid today is used and the metrics, log and traces capabilities are matched by name.")}</p>
      <textarea className="rc" placeholder="[ { &quot;quoteNumber&quot;: …, &quot;capabilities&quot;: [ … ] } ]" value={rcText} onChange={(e) => setRcText(e.target.value)} />
      <Flex gap={8}><Button disabled={!rcText.trim()} onClick={previewRc}>{t("Preview")}</Button></Flex>
      {manualErr && <p className="error">{manualErr}</p>}
      {preview("manual")}
    </div>
  );
}
