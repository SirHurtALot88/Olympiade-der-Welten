/**
 * REGEL ABLOESE_BRACKET (19.12., Doku `docs/regeln/abloese-bracket.md`, Modellzahlen `/mnt/project-files/transferwelt/preis-modell-19-12/bericht.md`).
 *
 * Chris 19.12.: Der Marktwert ist grob das, was andere Teams zahlen würden, keine Vielfachen, keine Brackets; sonst verkauft die KI (und der Spieler)
 * zur Saisonmitte Spieler zum x-Fachen und kauft gleich starke billiger ein. Die Ablöse (`abloeseFuer`) rechnet deshalb OHNE den Bracket-Faktor
 * des Verkaufswerts (vorher halbe Spreizung, N12): Richtpreis = MW × Nachfrage × Vertrag × Abgabedruck × Wechselwunsch. Der Verkaufswert (VK,
 * Vertragsende, Draft-Vorrecht) bleibt unberührt. UNTERSTEMPEL unter `verhandlungRegel`: wirkt nur mit `verhandlungNeuFuer` UND "neu".
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.abloeseBracket`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ABLOESE_BRACKET` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbloeseBracket = "alt" | "neu";

export type AbloeseBracketWechsel = RegelWechsel<AbloeseBracket>;

export type AbloeseBracketStempel = RegelStempel<AbloeseBracket>;

export const ABLOESE_BRACKET_VORGABE: AbloeseBracket = "neu";

const kern = definiereRegelStempel<AbloeseBracket>({
  feld: "abloeseBracket",
  envName: "OLY_ABLOESE_BRACKET",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABLOESE_BRACKET_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abloeseBracketSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function abloeseBracketStempelNachLaden(gameState: RegelStempelQuelle, schalter: AbloeseBracket = abloeseBracketSchalter()): AbloeseBracketStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.abloeseBracket`. Rein und idempotent. */
export function stempleAbloeseBracket<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function abloeseBracketFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AbloeseBracket {
  return kern.fuer(gameState, matchdayId);
}

/** Rechnet die Ablöse ohne Bracket-Faktor? EINE Frage für alle Rechenstellen (Unterstempel-Regel aus V0); ohne Spielstand (null) immer aus. */
export function abloeseBracketAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || !verhandlungNeuFuer(gameState, matchdayId)) return false;
  return abloeseBracketFuer(gameState, matchdayId) === "neu";
}
