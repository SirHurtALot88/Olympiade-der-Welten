import { PRIVAT_TIPP, privatLohntBis } from "@/lib/tax/belegquote";

const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/**
 * Hinweise beim Nachkaufen (Plan P6/P7): der Preis-Schritt „Preis beim Nachkauf: 5,99 € (+1 €)“ und die Faustregel
 * „privat lohnt bis X €“ (Händlerpreis ÷ 1,19). Zeigt nichts, wenn beides leer ist.
 */
export function NachkaufHinweis({ priceStepLine, haendlerPreis }: { priceStepLine: string | null; haendlerPreis: number | null }) {
  const bis = haendlerPreis !== null && haendlerPreis > 0 ? privatLohntBis(haendlerPreis) : null;
  if (!priceStepLine && bis === null) return null;
  return (
    <div className="bst-nachkauf">
      {bis !== null && (
        <span title={PRIVAT_TIPP}>
          Händlerpreis {eur(haendlerPreis!)} · privat lohnt bis <b>{eur(bis)}</b>
        </span>
      )}
      {priceStepLine && <span>{priceStepLine}</span>}
    </div>
  );
}
