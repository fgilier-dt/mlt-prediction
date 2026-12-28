import React from "react";
import { RateCardImport } from "./RateCardImport";
import type { RateCard } from "../lib/pricing";
import { useT } from "../i18n";

export function SettingsTab(p: { acct: string; setAcct: (s: string) => void; vault: string; setVault: (s: string) => void; onOpenRates: () => void; rates: RateCard; setRates: (r: RateCard) => void; setSource: (s: string) => void }) {
  const { t } = useT();
  return (
    <section>
      <h3>{t("Settings")}</h3>
      <h4>{t("Rate card access")}</h4>
      <p className="note">{t("These two values let the app fetch your rate card. They are saved in this browser; the OAuth secret itself stays in the credential vault, on the server side.")}</p>
      <RateCardImport {...p} />
    </section>
  );
}
