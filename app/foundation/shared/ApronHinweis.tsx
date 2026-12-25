import { apronWarnungText, type ApronWarnung } from "@/lib/market/apron-warnung";

import "./apron-hinweis.css";

/** Warnung (keine Sperre), wenn ein Kauf die Gehälter über einen Apron hebt. Draft, Verhandlung und Abschluss zeigen dieselbe Karte; `kurz` (Verhandlungstisch) legt den ganzen Satz in den Hover. */
export default function ApronHinweis({ warnung, zusatz, kurz }: { warnung: ApronWarnung | null | undefined; zusatz?: string; kurz?: boolean }) {
  if (!warnung) return null;
  const text = apronWarnungText(warnung);
  return (
    <div className={`apw${warnung.linie === 2 ? " zwei" : ""}`} role="note" title={kurz ? `${text.satz} ${text.hinweis}` : text.hinweis} data-testid="apron-hinweis">
      <b>{text.titel}</b>
      <span>{kurz ? text.kurz : zusatz ? `${text.satz} ${zusatz}` : text.satz}</span>
    </div>
  );
}
