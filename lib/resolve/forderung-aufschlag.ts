/**
 * REGEL FORDERUNG_AUFSCHLAG (19.12., Scheibe V4, Doku `docs/regeln/forderung-aufschlag.md`, Konzept `gesamtkonzept.md` Abschnitt 6 und 18).
 *
 * Chris 18.12.: Gehaltsforderung mit Aufschlaegen, alle sichtbar mit Grund: Ego (Ehrgeiz, Rampenlicht), Potenzial (weit ueber OVR),
 * weitere Interessenten; ohne echtes Gegenangebot zusammen hoechstens +40 %, mit Gegenangebot bis zu dessen Gehalt (Rechnung
 * `lib/contracts/forderung-aufschlag.ts`). UNTERSTEMPEL unter `verhandlungRegel`: wirkt nur, wenn der Oberschalter `verhandlungNeuFuer`
 * wahr ist UND dieser Stempel "neu" ist.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.forderungAufschlag`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_FORDERUNG_AUFSCHLAG` (Server):
 *   nicht gesetzt | "neu" | "an"          Aufschlaege (Standard seit 19.12.; nur zusammen mit `OLY_VERHANDLUNG=neu`)
 *   "alt" | "aus" | "0"                   heutige Forderung (Rueckweg)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ForderungAufschlag = "alt" | "neu";

export type ForderungAufschlagWechsel = RegelWechsel<ForderungAufschlag>;

export type ForderungAufschlagStempel = RegelStempel<ForderungAufschlag>;

export const FORDERUNG_AUFSCHLAG_VORGABE: ForderungAufschlag = "neu";

const kern = definiereRegelStempel<ForderungAufschlag>({
  feld: "forderungAufschlag",
  envName: "OLY_FORDERUNG_AUFSCHLAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FORDERUNG_AUFSCHLAG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const forderungAufschlagSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function forderungAufschlagStempelNachLaden(gameState: RegelStempelQuelle, schalter: ForderungAufschlag = forderungAufschlagSchalter()): ForderungAufschlagStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.forderungAufschlag`. Rein und idempotent. */
export function stempleForderungAufschlag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function forderungAufschlagFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ForderungAufschlag {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Gilt die Regel? EINE Frage fuer alle Rechenstellen. UNTERSTEMPEL (V0-Regel): wirkt nur, wenn der Oberschalter
 * `verhandlungNeuFuer` wahr UND dieser Stempel "neu" ist; ohne Spielstand (null) immer aus.
 */
export function forderungAufschlagAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || !verhandlungNeuFuer(gameState, matchdayId)) return false;
  return forderungAufschlagFuer(gameState, matchdayId) === "neu";
}
