/**
 * REGEL VERLAENGERUNG_LEISTUNG (19.12., Scheibe L2, Doku `docs/regeln/forderung-aufschlag.md`, Herleitung `transferwelt/gehalt-fm-vergleich.md`).
 *
 * Wer ueber Erwartung gespielt hat, will bei der VERLAENGERUNG mehr, wer darunter lag, weniger: Aufschlag (f - 1) x 0,25 mit dem
 * Leistungsfaktor f des Marktwert-Brackets, begrenzt auf -5 % bis +10 % (Rechnung `lib/contracts/forderung-aufschlag.ts`). UNTERSTEMPEL
 * unter `verhandlungRegel`, eigener Stempel, damit die Zeile einzeln abschaltbar bleibt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.verlaengerungLeistung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 *
 * SCHALTER `OLY_VERLAENGERUNG_LEISTUNG` (Server):
 *   nicht gesetzt | "neu" | "an"          Leistungs-Aufschlag bei Verlaengerungen (Standard seit 19.12.; nur zusammen mit `OLY_VERHANDLUNG=neu`)
 *   "alt" | "aus" | "0"                   heutige Forderung (Rueckweg)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerlaengerungLeistung = "alt" | "neu";

export type VerlaengerungLeistungWechsel = RegelWechsel<VerlaengerungLeistung>;

export type VerlaengerungLeistungStempel = RegelStempel<VerlaengerungLeistung>;

export const VERLAENGERUNG_LEISTUNG_VORGABE: VerlaengerungLeistung = "neu";

const kern = definiereRegelStempel<VerlaengerungLeistung>({
  feld: "verlaengerungLeistung",
  envName: "OLY_VERLAENGERUNG_LEISTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLAENGERUNG_LEISTUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verlaengerungLeistungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function verlaengerungLeistungStempelNachLaden(gameState: RegelStempelQuelle, schalter: VerlaengerungLeistung = verlaengerungLeistungSchalter()): VerlaengerungLeistungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.verlaengerungLeistung`. Rein und idempotent. */
export function stempleVerlaengerungLeistung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function verlaengerungLeistungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VerlaengerungLeistung {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Gilt die Regel? EINE Frage fuer alle Rechenstellen. UNTERSTEMPEL (V0-Regel): wirkt nur, wenn der Oberschalter
 * `verhandlungNeuFuer` wahr UND dieser Stempel "neu" ist; ohne Spielstand (null) immer aus.
 */
export function verlaengerungLeistungAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || !verhandlungNeuFuer(gameState, matchdayId)) return false;
  return verlaengerungLeistungFuer(gameState, matchdayId) === "neu";
}
