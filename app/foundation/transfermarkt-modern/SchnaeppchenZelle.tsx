import type { TransferlisteMarktInfo } from "@/lib/market/transferliste-markt";
import type { ForderungAnzeige } from "./tm-team";
import { de } from "./tm-format";

/** Schnäppchen-Klasse: deutlich unter dem Marktwert grün, deutlich darüber rot, dazwischen neutral. */
export function schnaeppchenKlasse(verhaeltnis: number | null): "gut" | "teuer" | "" {
  if (verhaeltnis == null) return "";
  if (verhaeltnis <= 0.85) return "gut";
  if (verhaeltnis > 1.05) return "teuer";
  return "";
}

/**
 * Spalte „Ablöseforderung“ der Marktsuche (Chris 19.12., baut auf TL1): oben die Forderung (bei Spielern mit Vertrag der Richtpreis des Teams,
 * bei Vereinslosen der Marktwert als Kaufpreis), darunter bei Gelisteten das Schnäppchen-Verhältnis (Richtpreis ÷ Marktwert) und der Marktwert.
 * Alle Faktoren stehen im Hover, kein Fließtext in der Zeile.
 */
export default function ForderungZelle({ forderung, info, teuer }: { forderung: ForderungAnzeige; info: TransferlisteMarktInfo | null; teuer: boolean }) {
  const klasse = info ? schnaeppchenKlasse(info.schnaeppchen) : "";
  const titel = teuer ? `über deiner Kasse · ${forderung.hover}` : forderung.hover;
  return (
    <span className={`re sn${teuer ? " zt" : ""}${klasse ? ` ${klasse}` : ""}`} title={titel} data-testid="tm-forderung">
      <b className="t">{forderung.text}</b>
      {info ? (
        <small data-testid="tm-schnaeppchen">{info.schnaeppchen == null ? "ablösefrei" : `${de(info.schnaeppchen, 2)}× · MW ${de(info.marktwert, 1)}`}</small>
      ) : (
        <small>= Marktwert</small>
      )}
    </span>
  );
}
