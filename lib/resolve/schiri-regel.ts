/**
 * REGEL SCHIRI_REGEL (15.12.): Schiedsrichter-Kern (Baustein B3 des Bauplans `docs/design/bauplan-disziplinen-15-12.md`).
 *
 * ANLASS (Chris, 09.12. und 15.12.): Schiedsrichter ueberall, als Charaktere (streng, blind, bestechlich), Strafen Verwarnung,
 * Zeitstrafe, hoechstens Platzverweis, kein Punktabzug in der Disziplin; „Genauso wie Schiedsrichter, wie agieren die
 * Schiedsrichter, was passiert, etc. Das muss alles rein.“ Die Rechnung steht in `lib/resolve/schiri-kern.ts`; dieses Modul ist
 * nur der Stempel: ob ein Spieltag Schiedsrichter hat.
 *
 * STANDARD AUS: Ohne Schalter bleibt es bei „alt“. Kein Arena-Motor liest den Stempel in dieser Scheibe, die Wertung und der
 * Fingerabdruck bewegen sich nicht. Freischalten spaeter mit `OLY_SCHIRI=an`, wenn Zeitfahren bzw. TDM angedockt und abgenommen
 * sind.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schiriRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel ab Saison 1, laufender Spielstand erst ab dem naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_SCHIRI` (nur Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   keine Schiedsrichter (Standard)
 *   "neu" | "an"                                     Schiedsrichter-Kern aktiv
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchiriRegel = "alt" | "neu";

export type SchiriRegelWechsel = RegelWechsel<SchiriRegel>;

export type SchiriRegelStempel = RegelStempel<SchiriRegel>;

/** Standard aus (15.12.): bis zum Andocken und zur Abnahme bleibt alles wie heute. */
export const SCHIRI_REGEL_VORGABE: SchiriRegel = "alt";

const kern = definiereRegelStempel<SchiriRegel>({
  feld: "schiriRegel",
  envName: "OLY_SCHIRI",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHIRI_REGEL_VORGABE,
  // Laufender Spielstand: erst ab dem naechsten Saisonwechsel (Regel-Stempel-Muster, CLAUDE.md).
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schiriRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schiriRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchiriRegel = schiriRegelSchalter()): SchiriRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schiriRegel`. Rein und idempotent. */
export function stempleSchiriRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schiriRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchiriRegel {
  return kern.fuer(gameState, matchdayId);
}

/** Hat dieser Spieltag Schiedsrichter? EINE Stelle, die Zeitfahren und TDM beim Andocken fragen. */
export function schiriAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return kern.fuer(gameState, matchdayId) === "neu";
}

/**
 * Kader-Umschlag fuer den Motor (`formatByDisciplineId.schiri = "an"`): nur die neue Regel reist mit; ohne Feld rechnet der Motor Zeichen fuer Zeichen
 * wie vorher (keine Schiedsrichter, Fingerabdruck unveraendert). Heute gelesen vom TDM-Gefecht (Format Respawn, `arena-engine/82-05`).
 */
export function schiriUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { schiri?: "an" } {
  return schiriAktivFuer(gameState, matchdayId) ? { schiri: "an" } : {};
}
