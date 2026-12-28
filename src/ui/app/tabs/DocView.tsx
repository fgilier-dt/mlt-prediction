import React, { useMemo } from "react";
import { DOCS, renderDocHtml } from "../lib/docs";
import { useT } from "../i18n";

/** The user guide as a page of its own, in the current language. "Download PDF" opens the print dialog (choose "Save as PDF"). */
export function DocView({ onBack }: { onBack: () => void }) {
  const { t, lang } = useT();
  const html = useMemo(() => renderDocHtml(DOCS[lang]), [lang]);
  return (
    <div className="docpage">
      <div className="doc-bar no-print">
        <button className="cta cta3" onClick={onBack}>{t("← Back to the app")}</button>
        <button className="cta cta1" onClick={() => window.print()}>{t("Download PDF")}</button>
      </div>
      <article className="doc" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
