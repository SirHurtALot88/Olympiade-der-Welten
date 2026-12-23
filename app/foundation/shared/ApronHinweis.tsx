import { apronWarnungText, type ApronWarnung } from "@/lib/market/apron-warnung";

import "./apron-hinweis.css";

/** Warnung (keine Sperre), wenn ein Kauf die Gehälter über einen Apron hebt. Draft, Verhandlung und Abschluss zeigen dieselbe Karte. */
export default function ApronHinweis({ warnung, zusatz }: { warnung: ApronWarnung | null | undefined; zusatz?: string }) {
  if (!warnung) return null;
  const text = apronWarnungText(warnung);
  return (
    <div className={`apw${warnung.linie === 2 ? " zwei" : ""}`} role="note" title={text.hinweis} data-testid="apron-hinweis">
      <b>{text.titel}</b>
      <span>{zusatz ? `${text.satz} ${zusatz}` : text.satz}</span>
    </div>
  );
}
