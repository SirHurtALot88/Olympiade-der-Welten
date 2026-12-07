/**
 * REGEL TABELLEN-DIFFERENZ (07.12., docs/design/tabellen-differenz-07-12.md, Abbildung lib/resolve/tabellen-differenz-skala.ts).
 *
 * Anlass, Chris 07.12. woertlich: „das shooutout skaliert noch nicht zb für die tabelle - das ergebnis ist korrekt aber hier
 * soll ja dann stehen wie sehr das in die tabelle einfließt +56 wie bei M-S kann man ja sonst gar nicht ins verhältnis setzen!
 * -> gilt natürlich auch für alle disziplinen“. Vorher buchte `verhaeltnis` den ganzzahligen E1-Abstand mit Ankern, die
 * fuer den Basketball-Dreier nicht mehr zum Motor passten (152:96 -> +3, Goal-Line 5:1 -> +7).
 *
 * Was die Regel aendert: NUR die gebuchte Spalte `verhaeltnis` (Duell und Pod) -- das Punkteverhaeltnis der Saisontabelle
 * und die Tabellen-Differenz der Spieltagswertung. `ergebnisNormiert`, `miniDmPod.wert`, Punkte, PP, Geld bleiben E1.
 *   "neu"  `verhaeltnis` = Tabellen-Differenz (eine Nachkommastelle, gemessene Knoten, Chris' Kurve)
 *   "alt"  `verhaeltnis` = E1-Abstand D wie bis zum 07.12.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tabellenDifferenz`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TABELLEN_DIFFERENZ` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort"                      Notbremse: jede Buchung ab sofort mit der alten Regel, auch ein schon "neu"
 *                                     gestempelter Spieltag; gebuchte Spieltage behalten ihren gespeicherten Wert
 *
 * Laufender Spielstand: ab dem naechsten Spieltag (Lade-Migration stempelt `neu` ab dem aktuellen Spieltag); neues Spiel
 * ab Saison 1; jeder Saisonwechsel stempelt neu.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TabellenDifferenz = "alt" | "neu";

export type TabellenDifferenzWechsel = RegelWechsel<TabellenDifferenz>;

export type TabellenDifferenzStempel = RegelStempel<TabellenDifferenz>;

export const TABELLEN_DIFFERENZ_VORGABE: TabellenDifferenz = "neu";

const kern = definiereRegelStempel<TabellenDifferenz>({
  feld: "tabellenDifferenz",
  envName: "OLY_TABELLEN_DIFFERENZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TABELLEN_DIFFERENZ_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
});

/** NOTBREMSE `OLY_TABELLEN_DIFFERENZ=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `OLY_TRANSFER_BILANZ`). */
export function tabellenDifferenzNotbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_TABELLEN_DIFFERENZ ?? process.env.OLY_TABELLEN_DIFFERENZ ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tabellenDifferenzSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tabellenDifferenzStempelNachLaden(gameState: RegelStempelQuelle, schalter: TabellenDifferenz = tabellenDifferenzSchalter()): TabellenDifferenzStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tabellenDifferenz`. Rein und idempotent. */
export function stempleTabellenDifferenz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tabellenDifferenzFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TabellenDifferenz {
  if (tabellenDifferenzNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}
