/**
 * REGEL TDM_ANGRIFFSTEMPO (31.12., Motor `arena-engine/82-13-tdm-angriffstempo.js`, docs/regeln/tdm-angriffstempo.md): im TDM wird
 * seltener und dafuer haerter zugeschlagen; Dexterity, Rolle und Ruestung bestimmen den Rhythmus, der Schaden je Zeit bleibt.
 * Laufende Spielstaende uebernehmen die Regel ab dem naechsten gewerteten Spieltag (Chris wollte sie im laufenden Spiel).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tdmAngriffstempo`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TDM_ANGRIFFSTEMPO` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmAngriffstempo = "alt" | "neu";

export type TdmAngriffstempoWechsel = RegelWechsel<TdmAngriffstempo>;

export type TdmAngriffstempoStempel = RegelStempel<TdmAngriffstempo>;

export const TDM_ANGRIFFSTEMPO_VORGABE: TdmAngriffstempo = "neu";

const kern = definiereRegelStempel<TdmAngriffstempo>({
  feld: "tdmAngriffstempo",
  envName: "OLY_TDM_ANGRIFFSTEMPO",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_ANGRIFFSTEMPO_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmAngriffstempoSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tdmAngriffstempoStempelNachLaden(gameState: RegelStempelQuelle, schalter: TdmAngriffstempo = tdmAngriffstempoSchalter()): TdmAngriffstempoStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tdmAngriffstempo`. Rein und idempotent. */
export function stempleTdmAngriffstempo<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (gameState?.scenarioMeta?.gameMode === "manager") return gameState;
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tdmAngriffstempoFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmAngriffstempo {
  return kern.fuer(gameState, matchdayId);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmAngriffstempoUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { tdmAngriffstempo?: "an" } {
  return tdmAngriffstempoFuer(gameState, matchdayId) === "neu" ? { tdmAngriffstempo: "an" } : {};
}
