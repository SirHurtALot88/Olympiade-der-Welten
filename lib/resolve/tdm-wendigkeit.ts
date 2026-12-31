/**
 * REGEL TDM_WENDIGKEIT (31.12., Motor `arena-engine/82-13-tdm-angriffstempo.js`, docs/regeln/tdm-wendigkeit.md): schnelle Figuren laufen im TDM
 * sichtbar agiler, schlagen oefter und weniger hart zu und durchdringen Ruestung besser; schwere langsam und wuchtig. Wirkt nur zusammen mit
 * `tdmAngriffstempo`. Laufende Spielstaende uebernehmen die Regel ab dem naechsten gewerteten Spieltag.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tdmWendigkeit`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TDM_WENDIGKEIT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmWendigkeit = "alt" | "neu";

export type TdmWendigkeitWechsel = RegelWechsel<TdmWendigkeit>;

export type TdmWendigkeitStempel = RegelStempel<TdmWendigkeit>;

export const TDM_WENDIGKEIT_VORGABE: TdmWendigkeit = "neu";

const kern = definiereRegelStempel<TdmWendigkeit>({
  feld: "tdmWendigkeit",
  envName: "OLY_TDM_WENDIGKEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_WENDIGKEIT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmWendigkeitSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tdmWendigkeitStempelNachLaden(gameState: RegelStempelQuelle, schalter: TdmWendigkeit = tdmWendigkeitSchalter()): TdmWendigkeitStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tdmWendigkeit`. Rein und idempotent. */
export function stempleTdmWendigkeit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (gameState?.scenarioMeta?.gameMode === "manager") return gameState;
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tdmWendigkeitFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmWendigkeit {
  return kern.fuer(gameState, matchdayId);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmWendigkeitUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { tdmWendigkeit?: "an" } {
  return tdmWendigkeitFuer(gameState, matchdayId) === "neu" ? { tdmWendigkeit: "an" } : {};
}
