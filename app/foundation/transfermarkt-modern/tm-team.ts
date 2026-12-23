/**
 * Team und Ablöseforderung einer Markt-Zeile (Chris, 19.12.): EINE Stelle für Spalte, Sortierung, Filter und Fokus-Karte.
 *
 * Im Markt stehen heute zwei Arten von Zeilen: Vereinslose (freier Pool, Auslands-Spieler gelten als vergeben und stehen nicht darin)
 * und gelistete Spieler fremder Teams (Transferliste, TL1). Die Ablöseforderung ist, was die Seite wirklich verlangt:
 * - Gelistet: der Richtpreis aus dem Ablöse-Modell (`transferliste.richtpreis`, Marktwert und Faktoren im Hover); Orientierung, gekauft wird
 *   über die Liste noch nichts.
 * - Vereinslos: der Kaufpreis des Kaufwegs (Gezeigt = gebucht; `item.kaufpreis` aus `vereinslosKaufpreis`): mit Stempel `vereinslosAbloese` neu 0
 *   (ablösefrei, nur Handgeld), sonst der Marktwert. Im Draft kostet der Pick weiter den Marktwert.
 * Dazu kommt, wo der Stempel `handgeldRegel` gilt, das einmalige Handgeld (`handgeldRichtwert` aus dem Feed, gleiche Rechenstelle wie der Kaufweg);
 * `gesamt` = Ablöse + Handgeld ist das, was bei der Unterschrift aus der Kasse geht. Gerechnet wird hier nichts Neues.
 */
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { bisEinschlText } from "@/lib/contracts/vertragsende";
import { de, mwSpanneText, mwVerschleiert } from "./tm-format";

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
      hover: `Steht bei ${t.teamName}${t.land ? ` (${t.land.name}, ${t.land.ligaName})` : ""} unter Vertrag und wird dort angeboten.`,
    };
  }
  return { art: "vereinslos", text: "vereinslos", hover: "Vereinslos: kein Team, kein Vertrag. Jedes Team kann den Spieler verpflichten." };
}

/** Die Ablöse, die der Kaufweg für diese Zeile bucht (ohne Handgeld): Gelistete der Marktwert wie bisher, Vereinslose `kaufpreis` (0 oder Marktwert). */
export function abloeseFuerKauf(item: Pick<TransfermarktFreeAgentItem, "marketValue" | "transferliste" | "kaufpreis">): number | null {
  if (item.transferliste) return item.marketValue;
  return item.kaufpreis !== undefined ? item.kaufpreis : item.marketValue;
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

export function forderungAnzeige(item: Pick<TransfermarktFreeAgentItem, "marketValue" | "transferliste" | "handgeldRichtwert" | "kaufpreis"> & Partial<Pick<TransfermarktFreeAgentItem, "marktwertSpanne">>): ForderungAnzeige {
  const roh = forderungRoh(item);
  // MARKTWERT-NEBEL (Chris 21.12.): Fremde zeigen die Forderung als Spanne (Marktwert-Spanne x Verhaeltnis Forderung zu Marktwert), nie die genaue Zahl; erst die Verhandlung nennt sie.
  // Die Beträge (`betrag`, `gesamt`) bleiben fuer Kasse und Buchung wahr, Text, Sortierwert und Hover verraten nichts.
  const spanne = item.marktwertSpanne;
  // Ein genannter Wunschpreis ist oeffentlich: immer exakt, auch im Nebel (nur ohne Marktwert im Hover).
  const wunsch = item.transferliste?.wunschpreis;
  if (wunsch != null && mwVerschleiert(spanne) && roh.betrag != null) {
    return { ...roh, hover: `Wunschpreis von ${item.transferliste?.teamName}: ${de(wunsch, 1)} C.${item.handgeldRichtwert ? ` ${item.handgeldRichtwert.hover}` : ""}` };
  }
  if (!mwVerschleiert(spanne) || roh.betrag == null || roh.betrag <= 0 || !item.marketValue || item.marketValue <= 0) return roh;
  const faktor = roh.betrag / item.marketValue;
  return {
    ...roh,
    text: mwSpanneText(null, spanne, 0, faktor),
    sortWert: Math.max(0, spanne.von * faktor),
    hover: `Die Forderung ist noch verschleiert (Scouting-Stufe niedrig): grob ${mwSpanneText(null, spanne, 0, faktor)} C. Je besser du den Spieler kennst, desto enger die Spanne; genau erfährst du sie in der Verhandlung.${item.handgeldRichtwert ? ` ${item.handgeldRichtwert.hover}` : ""}`,
  };
}

function forderungRoh(item: Pick<TransfermarktFreeAgentItem, "marketValue" | "transferliste" | "handgeldRichtwert" | "kaufpreis">): ForderungAnzeige {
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
      hover: `Ablöseforderung von ${t.teamName}: ${t.wunschpreis != null ? "Wunschpreis" : "Verkaufswert heute"} ${de(t.richtpreis, 1)} C, Marktwert ${mw != null ? de(mw, 1) : de(t.marktwert, 1)} C. ${t.hover}${handgeldSatz}`,
    };
  }
  const abloese = abloeseFuerKauf(item);
  if (abloese === 0) {
    return {
      betrag: 0,
      text: "ablösefrei",
      sortWert: 0,
      handgeld,
      gesamt: mitHandgeld(0),
      hover: `Vereinslos: ohne Verein gibt es keine Ablöse, der Spieler kostet nur sein Handgeld${mw != null ? ` (Marktwert ${de(mw, 1)} C, nur Richtwert)` : ""}.${handgeldSatz}`,
    };
  }
  return {
    betrag: abloese,
    text: de(abloese ?? 0, 1),
    sortWert: abloese,
    handgeld,
    gesamt: mitHandgeld(abloese),
    hover: `Vereinslos: die Ablöseforderung ist der Marktwert${mw != null ? ` (${de(mw, 1)} C)` : ""}, das ist heute auch der Kaufpreis.${handgeldSatz}`,
  };
}

export type VertragAnzeige =
  | { art: "laufend"; kurz: string; lang: string; bisSaison: number | null; letztesJahr: boolean; hover: string }
  | { art: "vereinslos"; kurz: string; lang: string; bisSaison: null; letztesJahr: false; hover: string };

/**
 * Vertragsende einer Markt-Zeile (Chris, 20.12./22.12.): „bis einschl. S4“, eine Stelle für Liste und Kurzansicht.
 * Nur Anzeige, gelesen aus `transferliste.vertragBisSaison` / `restSaisons` (dieselbe Endsaison wie überall, `vertragsEndSaison`).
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
  return {
    art: "laufend",
    kurz: bisEinschlText(bis),
    lang: bisEinschlText(bis),
    bisSaison: bis,
    letztesJahr,
    hover: bis != null
      ? `Vertrag bei ${t.teamName} läuft ${bisEinschlText(bis)}${letztesJahr ? ": letztes Vertragsjahr, danach vereinslos." : "."}`
      : `Vertrag bei ${t.teamName}: Laufzeit nicht zu bestimmen.`,
  };
}

/**
 * Welche Kauf-Knöpfe das Markt-Panel für den gewählten Spieler zeigt. Wer unter Vertrag steht, ist kein freier Spieler: vormerken lehnt der
 * Server ab (`spieler_nicht_frei`, `lib/market/kauf-vormerkung.ts`). Sein Weg ist das Angebot an den Klub, und das geht jederzeit (Stempel
 * `angebotVorgang`, `docs/regeln/angebote.md`), also auch außerhalb des Fensters. Freie Spieler: unverändert.
 */
export function marktKaufEinstieg(input: {
  item: Pick<TransfermarktFreeAgentItem, "transferliste">;
  /** `brauchtKlubVerhandlung`: unter Vertrag bei einem anderen Klub und Angebote sind aktiv. */
  klubVerhandlung: boolean;
  /** Darf dieses Team hier überhaupt handeln (eigenes Team, Spielstand, kein Draft)? */
  darfHandeln: boolean;
  fensterOffen: boolean;
  kannKaufen: boolean;
  vormerkenMoeglich: boolean;
  sperre: string | null;
}): { kannKaufen: boolean; vormerkenMoeglich: boolean; sperre: string | null } {
  const t = input.item.transferliste;
  if (!t || input.fensterOffen || !input.darfHandeln) {
    return { kannKaufen: input.kannKaufen, vormerkenMoeglich: input.vormerkenMoeglich && !t, sperre: input.sperre };
  }
  if (input.klubVerhandlung) {
    return {
      kannKaufen: true,
      vormerkenMoeglich: false,
      sperre: `Unter Vertrag bei ${t.teamName}: ein Angebot geht jederzeit, der Wechsel läuft erst im Transferfenster.`,
    };
  }
  return { kannKaufen: false, vormerkenMoeglich: false, sperre: `Unter Vertrag bei ${t.teamName}: gekauft wird im Transferfenster.` };
}
