/**
 * SPURT: TACKLE NUR BEI ECHTER NAEHE (23.12., Fehler F2; Chris 13.12.: „Die Interaktion kann ja nur stattfinden, wenn die Charaktere auch beieinander
 * stehen.“; docs/regeln/abnahme-arena.md, „Bild = Wertung“). Bisher rempelte der Huerdenlauf bis 7 m (0,035 der Strecke) und 1,6 Spuren weit, und die
 * Iso-Anzeige schob die beiden kuenstlich zusammen. Neu: nur wenn beide in der Rechnung hoechstens 1,4 m auseinander sind (Vorbild Zeitfahren).
 * Gilt nur fuer das klassische Format; Hatz und HYROX haben keinen Rempler zwischen zwei Laeufern. Motor: `arena-engine/64-07`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.spurtTackleNaehe`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPURT_TACKLE_NAEHE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpurtTackleNaehe = "alt" | "neu";

export type SpurtTackleNaeheWechsel = RegelWechsel<SpurtTackleNaehe>;

export type SpurtTackleNaeheStempel = RegelStempel<SpurtTackleNaehe>;

export const SPURT_TACKLE_NAEHE_VORGABE: SpurtTackleNaehe = "neu";

const kern = definiereRegelStempel<SpurtTackleNaehe>({
  feld: "spurtTackleNaehe",
  envName: "OLY_SPURT_TACKLE_NAEHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPURT_TACKLE_NAEHE_VORGABE,
  nurBattle: true, // wie die anderen Arena-Regeln (bahn-kontakt): nur im Battle-Modus rechnet die Arena
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spurtTackleNaeheSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spurtTackleNaeheStempelNachLaden(gameState: RegelStempelQuelle, schalter: SpurtTackleNaehe = spurtTackleNaeheSchalter()): SpurtTackleNaeheStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.spurtTackleNaehe`. Rein und idempotent. */
export function stempleSpurtTackleNaehe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function spurtTackleNaeheFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SpurtTackleNaehe {
  return kern.fuer(gameState, matchdayId);
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.spurtTackleNaehe = "nah"`); ohne Feld rechnet der Motor wie vorher. */
export function spurtTackleNaeheUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { spurtTackleNaehe?: "nah" } {
  return spurtTackleNaeheFuer(gameState, matchdayId) === "neu" ? { spurtTackleNaehe: "nah" } : {};
}
