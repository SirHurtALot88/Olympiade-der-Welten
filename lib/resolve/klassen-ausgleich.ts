/**
 * REGEL KLASSEN_AUSGLEICH (29.12., Doku `docs/regeln/klassen-ausgleich.md`).
 *
 * "neu": die Klasse steht die ganze Saison fest; genau einmal am Saisonwechsel gleicht die Welt aus (`lib/training/klassen-balance.ts`). Beim ersten Stempeln bekommt jeder
 * Spieler seinen Anker (die zwölf Werte, mit denen er seine Klasse hat). "alt": am Saisonende zählt stur die beste Klasse.
 * Laufende Spiele wechseln ab dem naechsten Spieltag: mitten in der Saison aendert die Regel nur die Prognose, und so ueberschreibt schon das laufende Saisonende
 * die Startklassen nicht mehr.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.klassenAusgleich`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KLASSEN_AUSGLEICH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import { verankereKlassen } from "@/lib/training/klassen-anker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlassenAusgleich = "alt" | "neu";

export type KlassenAusgleichWechsel = RegelWechsel<KlassenAusgleich>;

export type KlassenAusgleichStempel = RegelStempel<KlassenAusgleich>;

export const KLASSEN_AUSGLEICH_VORGABE: KlassenAusgleich = "neu";

const kern = definiereRegelStempel<KlassenAusgleich>({
  feld: "klassenAusgleich",
  envName: "OLY_KLASSEN_AUSGLEICH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLASSEN_AUSGLEICH_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klassenAusgleichSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function klassenAusgleichStempelNachLaden(gameState: RegelStempelQuelle, schalter: KlassenAusgleich = klassenAusgleichSchalter()): KlassenAusgleichStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.klassenAusgleich`. Rein und idempotent. */
export function stempleKlassenAusgleich<T extends Pick<GameState, "seasonState" | "season"> & Partial<Pick<GameState, "players">> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  const gestempelt = kern.stemple(gameState);
  return kern.fuer(gestempelt) === "neu" ? verankereKlassen(gestempelt) : gestempelt;
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function klassenAusgleichFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KlassenAusgleich {
  return kern.fuer(gameState, matchdayId);
}
