/**
 * REGEL GELD_LUECKEN (28.12., Doku `docs/regeln/geld-rest.md`, „Zwei Geldluecken“). Chris' Leitregel: bei Faktor 1,00 bleibt das Cash insgesamt gleich, bei 1,01 waechst es um rund 1 %,
 * bei 0,92 sinkt es um rund 8 %, je fuer unsere Ligen und fuers Ausland. Mit `neu` gilt beim Saisonwechsel:
 *  1. Ausland: Handgeld und Abfindungen der Vorsaison fliessen den Auslandsklubs zurueck (`zahleAuslandRueckfluss`).
 *  2. Unsere Ligen: was die Vorstandsziele unter (ueber) dem Plan lagen, kommt zum Soll der Geldregel dazu (geht ab) (`vorstandAusgleichDerSaison`).
 *
 * Wirkt nur am Saisonwechsel, nie mitten in der Saison; entschieden wird nach dem Stempel der NEUEN Saison.
 *
 * SCHALTER `OLY_GELD_LUECKEN` (Server): leer | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten Saisonwechsel ohne beide Ausgleiche.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GeldLuecken = "alt" | "neu";

export type GeldLueckenWechsel = RegelWechsel<GeldLuecken>;

export type GeldLueckenStempel = RegelStempel<GeldLuecken>;

export const GELD_LUECKEN_VORGABE: GeldLuecken = "neu";

const kern = definiereRegelStempel<GeldLuecken>({
  feld: "geldLuecken",
  envName: "OLY_GELD_LUECKEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELD_LUECKEN_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldLueckenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function geldLueckenStempelNachLaden(gameState: RegelStempelQuelle, schalter: GeldLuecken = geldLueckenSchalter()): GeldLueckenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.geldLuecken`. Rein und idempotent. */
export function stempleGeldLuecken<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function geldLueckenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GeldLuecken {
  return kern.fuer(gameState, matchdayId);
}
