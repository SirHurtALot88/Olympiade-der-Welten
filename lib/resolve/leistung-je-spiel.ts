/**
 * REGEL LEISTUNG_JE_SPIEL (31.12., Doku `docs/regeln/wachstums-formel.md`, Rechnung `lib/training/leistung-je-spiel-guete.ts`).
 *
 * Chris, 31.12.: "Wenn er eine schlechte Leistung bringt, soll es ja weniger sein." "neu": der Leistungszuwachs eines Einsatzes haengt am Spiel dieses Tages
 * statt am Saisonrang. Wirkt nur zusammen mit der Wachstumsformel, auch in laufenden Spielen ab dem naechsten gewerteten Spieltag.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.leistungJeSpiel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LEISTUNG_JE_SPIEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LeistungJeSpiel = "alt" | "neu";

export type LeistungJeSpielWechsel = RegelWechsel<LeistungJeSpiel>;

export type LeistungJeSpielStempel = RegelStempel<LeistungJeSpiel>;

export const LEISTUNG_JE_SPIEL_VORGABE: LeistungJeSpiel = "neu";

const kern = definiereRegelStempel<LeistungJeSpiel>({
  feld: "leistungJeSpiel",
  envName: "OLY_LEISTUNG_JE_SPIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LEISTUNG_JE_SPIEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const leistungJeSpielSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function leistungJeSpielStempelNachLaden(gameState: RegelStempelQuelle, schalter: LeistungJeSpiel = leistungJeSpielSchalter()): LeistungJeSpielStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.leistungJeSpiel`. Rein und idempotent. */
export function stempleLeistungJeSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function leistungJeSpielFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): LeistungJeSpiel {
  return kern.fuer(gameState, matchdayId);
}
