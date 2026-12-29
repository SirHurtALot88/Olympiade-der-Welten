/**
 * REGEL ALTERS_RISIKO (29.12.). Hartes Training im Alter ist ein Wagnis (Chris 28.12.). Zahlen in lib/verletzung/alters-training-risiko.ts, Regeltext docs/regeln/alter-nach-volk.md.
 * Neue Spiele ab Saison 1, laufende Spielstände ab dem nächsten Saisonwechsel; nur Battle-Modus.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.altersRisiko`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ALTERS_RISIKO` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AltersRisiko = "alt" | "neu";

export type AltersRisikoWechsel = RegelWechsel<AltersRisiko>;

export type AltersRisikoStempel = RegelStempel<AltersRisiko>;

export const ALTERS_RISIKO_VORGABE: AltersRisiko = "neu";

const kern = definiereRegelStempel<AltersRisiko>({
  feld: "altersRisiko",
  envName: "OLY_ALTERS_RISIKO",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ALTERS_RISIKO_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const altersRisikoSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function altersRisikoStempelNachLaden(gameState: RegelStempelQuelle, schalter: AltersRisiko = altersRisikoSchalter()): AltersRisikoStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.altersRisiko`. Rein und idempotent. */
export function stempleAltersRisiko<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function altersRisikoFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AltersRisiko {
  return kern.fuer(gameState, matchdayId);
}
