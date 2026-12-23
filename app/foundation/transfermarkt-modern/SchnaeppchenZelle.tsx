import type { TransferlisteMarktInfo } from "@/lib/market/transferliste-markt";
import { de } from "./tm-format";

/** Schnäppchen-Klasse: deutlich unter dem Marktwert grün, deutlich darüber rot, dazwischen neutral. */
export function schnaeppchenKlasse(verhaeltnis: number | null): "gut" | "teuer" | "" {
  if (verhaeltnis == null) return "";
  if (verhaeltnis <= 0.85) return "gut";
  if (verhaeltnis > 1.05) return "teuer";
  return "";
}

/**
 * Spalte „Schnäppchen“ der Marktsuche (TL1): Richtpreis ÷ Marktwert eines gelisteten Spielers, darunter der Richtpreis in C.
 * Freie Spieler kosten den Marktwert und zeigen nur einen Strich. Alle Faktoren stehen im Hover, kein Fließtext in der Zeile.
 */
export default function SchnaeppchenZelle({ info, verschleiert = false }: { info: TransferlisteMarktInfo | null; verschleiert?: boolean }) {
  if (!info) return <span className="re sn" title="Freier Spieler: kostet den Marktwert, kein Schnäppchen-Wert."><b className="t">–</b></span>;
  const klasse = schnaeppchenKlasse(info.schnaeppchen);
  // Wunschpreis im Nebel: Preis zeigen, aber nie das Verhaeltnis dazu (daraus liesse sich der Marktwert rechnen).
  if (verschleiert && info.wunschpreis != null) {
    return (
      <span className="re sn" title={`Wunschpreis ${de(info.wunschpreis, 1)} C. Das Verhältnis zum Marktwert bleibt verschleiert, bis du den Spieler besser kennst.`} data-testid="tm-schnaeppchen">
        <b className="t">{de(info.wunschpreis, 1)} C</b>
        <small>Wunsch</small>
      </span>
    );
  }
  return (
    // MARKTWERT-NEBEL (Chris 21.12.): bei verschleiertem Marktwert zeigt die Zelle nur das Verhaeltnis; Richtpreis in C und Marktwert im Hover wuerden die Spanne aufheben.
    <span className={`re sn${klasse ? ` ${klasse}` : ""}`} title={verschleiert ? "Verkaufswert heute geteilt durch Marktwert. Die Beträge bleiben verschleiert, bis du den Spieler besser kennst; genau nennt sie die Verhandlung." : info.hover} data-testid="tm-schnaeppchen">
      <b className="t">{info.schnaeppchen == null ? "frei" : `${de(info.schnaeppchen, 2)}×`}</b>
      {verschleiert ? null : <small>{info.wunschpreis != null ? "Wunsch " : ""}{de(info.richtpreis, 1)} C</small>}
    </span>
  );
}
