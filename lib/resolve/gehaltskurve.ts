/**
 * REGEL GEHALTSKURVE (19.12., Scheibe L1, Doku `docs/regeln/gehaltskurve.md`, Herleitung `transferwelt/gehalt-fm-vergleich.md`).
 *
 * Anlass: Heute kostet ein Ersatzspieler etwa 33 % seines Marktwerts im Jahr, ein Star nur etwa 26 %. Der Football Manager ist
 * umgekehrt (die Spitze verdient ueberproportional). Neu: die Gehaltsforderung bekommt einen Statusfaktor nach Marktwert-Perzentil,
 * auf die Liga-Summe normiert (Rechnung `lib/contracts/gehaltskurve.ts`). Gilt nur fuer NEUE Vertraege und Verlaengerungen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.gehaltskurve`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_GEHALTSKURVE` (Server):
 *   nicht gesetzt | "neu" | "an"         neue Kurve (Standard seit 19.12.) ab dem naechsten gewerteten Spieltag (neues Spiel: ab Saison 1)
 *   "alt" | "aus" | "0"                  alt (Rueckweg, heutiges Verhalten)
 *   "alt-sofort"                         NOTBREMSE: sofort und fuer jeden Spielstand alt, ohne den Stempel zu fragen
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Gehaltskurve = "alt" | "neu";

export type GehaltskurveWechsel = RegelWechsel<Gehaltskurve>;

export type GehaltskurveStempel = RegelStempel<Gehaltskurve>;

export const GEHALTSKURVE_VORGABE: Gehaltskurve = "neu";

const kern = definiereRegelStempel<Gehaltskurve>({
  feld: "gehaltskurve",
  envName: "OLY_GEHALTSKURVE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALTSKURVE_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltskurveSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltskurveStempelNachLaden(gameState: RegelStempelQuelle, schalter: Gehaltskurve = gehaltskurveSchalter()): GehaltskurveStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gehaltskurve`. Rein und idempotent. */
export function stempleGehaltskurve<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gehaltskurveFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): Gehaltskurve {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_GEHALTSKURVE=alt-sofort` (Notbremse, kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gehaltskurveNotbremse(): boolean {
  return schalterGemerkt("gehaltskurveNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_GEHALTSKURVE"] ?? process.env["OLY_GEHALTSKURVE"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort";
  });
}

/** Gilt die Gehaltskurve? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) immer alt. */
export function gehaltskurveAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gehaltskurveNotbremse()) return false;
  return gehaltskurveFuer(gameState, matchdayId) === "neu";
}
