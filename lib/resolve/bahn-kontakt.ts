/**
 * REGEL BAHN_KONTAKT (13.12., H4b, docs/design/zeitfahren-benchmark-h4-konzept-13-12.md Abschnitt 1 und 3).
 *
 * Chris, 13.12.: Strafen-Stufen und Lava-Sturz mit Wiedereinstieg ja; wer hilft (Hochziehen/Anschieben) bekommt einen Teil des
 * Zeitgewinns des Geholfenen als Impact; ein Laeufer kann von der Strecke getackelt werden und muss erst an der Stelle, wo er
 * rausflog, zurueck auf die Strecke, bevor er weiterlaeuft. Nur vorhandene Posen, keine Zeitlupe.
 *
 * Inhalt (zuerst nur Zeitfahren, `time-trial`): Begegnung beim Einholen (Platz machen / Tuer zumachen / Rempler), Rausschub mit
 * Wiedereinstieg am Ausgangspunkt, Sturz von der Bruecke mit Wiedereinstieg nach 2,5 s, Support-Impact. Die Zeit geht aus der
 * Rechnung hervor (Sperre am Ausgangspunkt), nie aus Zufallstexten.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.bahnKontakt`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_BAHN_KONTAKT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort"                      NOTBREMSE: jeder Rechenweg rechnet sofort ohne Kontakt (auch schon gestempelte Spieltage)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BahnKontakt = "alt" | "neu";

export type BahnKontaktWechsel = RegelWechsel<BahnKontakt>;

export type BahnKontaktStempel = RegelStempel<BahnKontakt>;

export const BAHN_KONTAKT_VORGABE: BahnKontakt = "neu";

const kern = definiereRegelStempel<BahnKontakt>({
  feld: "bahnKontakt",
  envName: "OLY_BAHN_KONTAKT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BAHN_KONTAKT_VORGABE,
  nurBattle: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const bahnKontaktSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function bahnKontaktStempelNachLaden(gameState: RegelStempelQuelle, schalter: BahnKontakt = bahnKontaktSchalter()): BahnKontaktStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.bahnKontakt`. Rein und idempotent. */
export function stempleBahnKontakt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function bahnKontaktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BahnKontakt {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_BAHN_KONTAKT=aus-sofort` (oder `alt-sofort`): der Umschlag meldet immer „alt“. */
export function bahnKontaktNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_BAHN_KONTAKT"] ?? process.env["OLY_BAHN_KONTAKT"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt der Bahn-Kontakt an diesem Spieltag (Stempel „neu“ und keine Notbremse)? EINE Quelle fuer Umschlag, Hash und Anzeige. */
export function bahnKontaktAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (bahnKontaktNotbremse()) return false;
  return bahnKontaktFuer(gameState, matchdayId) === "neu";
}
