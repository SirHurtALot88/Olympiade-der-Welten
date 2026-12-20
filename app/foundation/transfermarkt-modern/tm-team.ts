/**
 * Team und Ablöseforderung einer Markt-Zeile (Chris, 19.12.): EINE Stelle für Spalte, Sortierung, Filter und Fokus-Karte.
 *
 * Im Markt stehen heute zwei Arten von Zeilen: Vereinslose (freier Pool, Auslands-Spieler gelten als vergeben und stehen nicht darin)
 * und gelistete Spieler fremder Teams (Transferliste, TL1). Die Ablöseforderung ist, was die Seite wirklich verlangt:
 * - Gelistet: der Richtpreis aus dem Ablöse-Modell (`transferliste.richtpreis`, Marktwert und Faktoren im Hover); Orientierung, gekauft wird
 *   über die Liste noch nichts.
 * - Vereinslos: der heutige Kaufpreis, also der Marktwert (Gezeigt = gebucht; `transfermarkt-buy-service` bucht `marketValue`).
 * Dazu kommt, wo der Stempel `handgeldRegel` gilt, das einmalige Handgeld (`handgeldRichtwert` aus dem Feed, gleiche Rechenstelle wie der Kaufweg);
 * `gesamt` = Ablöse + Handgeld ist das, was bei der Unterschrift aus der Kasse geht. Gerechnet wird hier nichts Neues.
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
  return { art: "vereinslos", text: "vereinslos", hover: "Vereinslos: kein Team, kein Vertrag. Jedes Team kann den Spieler verpflichten." };
}

export type ForderungAnzeige = {
  /** Betrag in C; `null` = ablösefrei (Vertrag läuft aus). */
  betrag: number | null;
  /** Kurzer Text der Spalte. */
  text: string;
  /** Sortierwert (ablösefrei sortiert als 0). */
  sortWert: number | null;
  /** Handgeld bei heutigem Gehalt in C (0, wo es keins gibt). */
  handgeld: number;
  /** Ablöse + Handgeld; `null`, wo der Marktwert fehlt. */
  gesamt: number | null;
  hover: string;
};

export function forderungAnzeige(item: Pick<TransfermarktFreeAgentItem, "marketValue" | "transferliste" | "handgeldRichtwert">): ForderungAnzeige {
  const t = item.transferliste;
  const mw = item.marketValue;
  const handgeld = item.handgeldRichtwert?.betrag ?? 0;
  const handgeldSatz = item.handgeldRichtwert ? ` ${item.handgeldRichtwert.hover}` : "";
  const mitHandgeld = (abloese: number | null) => (abloese == null ? null : Math.round((abloese + handgeld) * 100) / 100);
  if (t) {
    if (t.schnaeppchen == null) {
      return { betrag: null, text: "ablösefrei", sortWert: 0, handgeld, gesamt: mitHandgeld(0), hover: `Ablösefrei: ${t.hover}${handgeldSatz}` };
    }
    return {
      betrag: t.richtpreis,
      text: de(t.richtpreis, 1),
      sortWert: t.richtpreis,
      handgeld,
      gesamt: mitHandgeld(t.richtpreis),
      hover: `Ablöseforderung von ${t.teamName}: Richtpreis ${de(t.richtpreis, 1)} C, Marktwert ${mw != null ? de(mw, 1) : de(t.marktwert, 1)} C. ${t.hover}${handgeldSatz}`,
    };
  }
  return {
    betrag: mw,
    text: de(mw ?? 0, 1),
    sortWert: mw,
    handgeld,
    gesamt: mitHandgeld(mw),
    hover: `Vereinslos: die Ablöseforderung ist der Marktwert${mw != null ? ` (${de(mw, 1)} C)` : ""}, das ist heute auch der Kaufpreis.${handgeldSatz}`,
  };
}

export type VertragAnzeige =
  | { art: "laufend"; kurz: string; lang: string; bisSaison: number | null; letztesJahr: boolean; hover: string }
  | { art: "vereinslos"; kurz: string; lang: string; bisSaison: null; letztesJahr: false; hover: string };

/**
 * Restlaufzeit des Vertrags einer Markt-Zeile (Chris, 20.12., wie im Fußballmanager): „bis Ende Saison N“, eine Stelle für Liste und Kurzansicht.
 * Nur Anzeige, gelesen aus `transferliste.vertragBisSaison` / `restSaisons` (dieselbe Endsaison wie überall, `endSaisonNummer`).
 * Vereinslose haben keinen Vertrag und bekommen ein eigenes Zeichen („○ kein Vertrag“, im Kauf entsteht ein neuer).
 */
export function vertragAnzeige(item: Pick<TransfermarktFreeAgentItem, "transferliste">): VertragAnzeige {
  const t = item.transferliste;
  if (!t) {
    return {
      art: "vereinslos",
      kurz: "○ kein Vertrag",
      lang: "kein Vertrag",
      bisSaison: null,
      letztesJahr: false,
      hover: "Vereinslos: kein laufender Vertrag. Beim Kauf wird eine neue Laufzeit vereinbart.",
    };
  }
  const bis = t.vertragBisSaison ?? null;
  const letztesJahr = t.restSaisons <= 1;
  const rest = t.restSaisons;
  const restText = rest >= 1 ? `noch ${de(Math.round(rest * 10) / 10, rest % 1 === 0 ? 0 : 1)} Saison${Math.round(rest * 10) / 10 === 1 ? "" : "s"}` : "weniger als eine Saison";
  return {
    art: "laufend",
    kurz: bis != null ? `bis Ende S${bis}` : "Laufzeit offen",
    lang: bis != null ? `bis Ende Saison ${bis}` : "Laufzeit unbekannt",
    bisSaison: bis,
    letztesJahr,
    hover: bis != null
      ? `Vertrag bei ${t.teamName} läuft bis Ende Saison ${bis} (${restText})${letztesJahr ? ": letztes Vertragsjahr, danach vereinslos." : "."}`
      : `Vertrag bei ${t.teamName}: Laufzeit nicht zu bestimmen.`,
  };
}
