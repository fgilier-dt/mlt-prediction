import React, { createContext, useContext, useMemo, useState } from "react";
import { setNumberLocale } from "./lib/pricing";
import { FR } from "./lib/fr";

export type Lang = "en" | "fr";
type Vars = Record<string, string | number>;
interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (s: string, v?: Vars) => string }

/** English text is the key; French comes from lib/fr.ts, with English as fallback. */
export function translate(lang: Lang, s: string, v?: Vars): string {
  let out = lang === "fr" ? FR[s] ?? s : s;
  if (v) for (const k of Object.keys(v)) out = out.split(`{${k}}`).join(String(v[k]));
  return out;
}

const initial = (): Lang => {
  const saved = localStorage.getItem("lang");
  if (saved === "fr" || saved === "en") return saved;
  return navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
};

const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (s, v) => translate("en", s, v) });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const value = useMemo<Ctx>(() => {
    setNumberLocale(lang === "fr" ? "fr-FR" : "en-US");
    return {
      lang,
      setLang: (l) => { localStorage.setItem("lang", l); setLangState(l); },
      t: (s, v) => translate(lang, s, v),
    };
  }, [lang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useT = () => useContext(LangContext);

/** Rate sources are stored in English ("list prices", "team rates · …"): translate them for display. */
export function sourceLabel(t: Ctx["t"], source: string): string {
  if (source === "list prices") return t("list prices");
  if (source === "edited manually") return t("edited manually");
  if (source.startsWith("team rates · ")) return t("team rates") + " · " + sourceLabel(t, source.slice("team rates · ".length));
  return source;
}
