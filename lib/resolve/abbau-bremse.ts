/**
 * SANFTERER ABBAU BEI DEN AELTESTEN (26.12., Regel `abbauBremse`; docs/regeln/wertung-spieler.md, Abschnitt "Abbau-Grenze").
 *
 * Chris, 26.12. (Entscheidungskarte "Wie viel duerfen die aeltesten Spieler je Saison hoechstens abbauen?"): "Hoechstens etwa 5 je Attribut".
 * Die weiche Minus-Bremse fuer Spieler im Abbau ("neu8") beginnt damit bei 30 und endet bei 60 Punkten Netto-Minus je Saison (Summe der zwoelf
 * Attribute) statt bei 60 und 120. Dazu je einzelnem Attribut ab 5 gebremst, bei etwa 10 Schluss (Koordinator, 26.12.); was entfaellt, wird nicht
 * umverteilt. Kein harter Deckel. Werte: `lib/training/saison-zuwachs-deckel.ts`.
 *
 * GILT ERST AB DEM NAECHSTEN SAISONWECHSEL (`neuErstAbSaisonwechsel`): eine laufende Saison rechnet zu Ende wie gespielt. Neue Spiele ab Saison 1.
 * Die Regel steht IM SPIELSTAND (`seasonState.abbauBremse`), Mechanik auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ABBAU_BREMSE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Grenze (Standard), laufende Saisons erst ab dem naechsten Saisonwechsel
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Grenze (60 / 120, nichts je Attribut)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbbauBremse = "alt" | "neu";

export type AbbauBremseWechsel = RegelWechsel<AbbauBremse>;

export type AbbauBremseStempel = RegelStempel<AbbauBremse>;

export const ABBAU_BREMSE_VORGABE: AbbauBremse = "neu";

const kern = definiereRegelStempel<AbbauBremse>({
  feld: "abbauBremse",
  envName: "OLY_ABBAU_BREMSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABBAU_BREMSE_VORGABE,
  neuErstAbSaisonwechsel: true,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abbauBremseSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function abbauBremseStempelNachLaden(gameState: RegelStempelQuelle, schalter: AbbauBremse = abbauBremseSchalter()): AbbauBremseStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.abbauBremse`. Rein und idempotent. */
export function stempleAbbauBremse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function abbauBremseFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AbbauBremse {
  // ABSCHIEDSSAISON (28.12.): mit dem Teil baut auch ab, wer ueber sein verdecktes Karriereende-Alter hinaus spielt. Damit das in
  // Spielen mit der alten Bremse nicht zu hart wird, gilt dort fuer ALLE im Abbau die Bremse neuer Spiele: nur fuer die Betroffenen
  // verriete die Grenze das Alter, und der Browser kennt es nicht.
  if (menschenTeilAktiv(gameState as never, "abschiedssaison", matchdayId)) return "neu";
  return kern.fuer(gameState, matchdayId);
}
