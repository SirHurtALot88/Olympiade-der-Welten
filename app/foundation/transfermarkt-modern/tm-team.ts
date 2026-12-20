/**
 * Team und Ablöseforderung einer Markt-Zeile (Chris, 19.12.): EINE Stelle für Spalte, Sortierung, Filter und Fokus-Karte.
 *
 * Im Markt stehen heute zwei Arten von Zeilen: Vereinslose (freier Pool, Auslands-Spieler gelten als vergeben und stehen nicht darin)
 * und gelistete Spieler fremder Teams (Transferliste, TL1). Die Ablöseforderung ist, was die Seite wirklich verlangt:
 * - Gelistet: der Richtpreis aus dem Ablöse-Modell (`transferliste.richtpreis`, Marktwert und Faktoren im Hover); Orientierung, gekauft wird
 *   über die Liste noch nichts.
 * - Vereinslos: der heutige Kaufpreis, also der Marktwert (Gezeigt = gebucht; `transfermarkt-buy-service` bucht `marketValue`).
 */
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { de } from "./tm-format";

export type TeamAnzeige =
  | { art: "team"; text: string; kuerzel: string; teamId: string; hover: string }
  | { art: "vereinslos"; text: "vereinslos"; hover: string };

export function teamAnzeige(item: Pick<TransfermarktFreeAgentItem, "transferliste">): TeamAnzeige {
  const t = item.transferliste;
  if (t) {
    return {
      art: "team",
      text: t.teamName,
      kuerzel: t.teamKuerzel,
      teamId: t.teamId,
      hover: `Steht bei ${t.teamName} unter Vertrag und auf deren Transferliste.`,
    };
  }
  return { art: "vereinslos", text: "vereinslos", hover: "Vereinslos: kein Team, kein Vertrag. Jedes Team kann ihn verpflichten." };
}

export type ForderungAnzeige = {
  /** Betrag in C; `null` = ablösefrei (Vertrag läuft aus). */
  betrag: number | null;
  /** Kurzer Text der Spalte. */
  text: string;
  /** Sortierwert (ablösefrei sortiert als 0). */
  sortWert: number | null;
  hover: string;
};

export function forderungAnzeige(item: Pick<TransfermarktFreeAgentItem, "marketValue" | "transferliste">): ForderungAnzeige {
  const t = item.transferliste;
  const mw = item.marketValue;
  if (t) {
    if (t.schnaeppchen == null) {
      return { betrag: null, text: "ablösefrei", sortWert: 0, hover: `Ablösefrei: ${t.hover}` };
    }
    return {
      betrag: t.richtpreis,
      text: de(t.richtpreis, 1),
      sortWert: t.richtpreis,
      hover: `Ablöseforderung von ${t.teamName}: Richtpreis ${de(t.richtpreis, 1)} C, Marktwert ${mw != null ? de(mw, 1) : de(t.marktwert, 1)} C. ${t.hover}`,
    };
  }
  return {
    betrag: mw,
    text: de(mw ?? 0, 1),
    sortWert: mw,
    hover: `Vereinslos: die Ablöseforderung ist der Marktwert${mw != null ? ` (${de(mw, 1)} C)` : ""}, das ist heute auch der Kaufpreis.`,
  };
}
