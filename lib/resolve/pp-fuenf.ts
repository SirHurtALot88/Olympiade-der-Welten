/**
 * REGEL PP_FUENF (01.01., docs/regeln/wertung-spieler.md). Chris: „das gilt aber fuer fast alle diszis jeder muss theoretisch die chance
 * haben ne 5 zu erreichen an PPs“. Eine Regel fuer alle Disziplinen: Der Tagesbeste (nach gebuchten PP; bei geteiltem Bestwert der mit der
 * hoechsten Wertung) bekommt eine glatte 5,0, wenn seine Spieler-Wertung mindestens 20 % ueber der des Tageszweiten liegt. Hoechstens einer je
 * Disziplin und Spieltag. Einsatz- und Mutator-PP kommen wie bisher obendrauf; Teamergebnis, Tabelle, Kurve und Motor bleiben gleich.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.ppFuenf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_PP_FUENF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PpFuenf = "alt" | "neu";

export type PpFuenfWechsel = RegelWechsel<PpFuenf>;

export type PpFuenfStempel = RegelStempel<PpFuenf>;

export const PP_FUENF_VORGABE: PpFuenf = "neu";

const kern = definiereRegelStempel<PpFuenf>({
  feld: "ppFuenf",
  envName: "OLY_PP_FUENF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PP_FUENF_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ppFuenfSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function ppFuenfStempelNachLaden(gameState: RegelStempelQuelle, schalter: PpFuenf = ppFuenfSchalter()): PpFuenfStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.ppFuenf`. Rein und idempotent. */
export function stemplePpFuenf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function ppFuenfFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PpFuenf {
  return kern.fuer(gameState, matchdayId);
}

/** So viel hoeher als die des Tageszweiten muss die Wertung des Tagesbesten sein. @stellschraube Wie selten eine 5,0 ist (hoeher = seltener). */
export const PP_FUENF_VORSPRUNG = 0.2;

/**
 * Hebt den Tagesbesten EINER Disziplin auf 5,0, wenn seine Wertung die des Tageszweiten klar schlaegt. Rein und deterministisch
 * (Reihenfolge: PP, dann Wertung, dann Spieler-Kennung); alle anderen behalten ihre PP.
 */
export function hebeTagesbesten(
  ppJeSpieler: ReadonlyMap<string, number>,
  wertungJeSpieler: ReadonlyMap<string, number>,
): ReadonlyMap<string, number> {
  const reihe = [...ppJeSpieler]
    .map(([id, pp]) => ({ id, pp, wertung: wertungJeSpieler.get(id) ?? 0 }))
    .sort((a, b) => b.pp - a.pp || b.wertung - a.wertung || a.id.localeCompare(b.id));
  const [erster, zweiter] = reihe;
  if (!erster || !zweiter || erster.pp <= 0 || erster.pp >= 5) return ppJeSpieler;
  if (!(erster.wertung > 0) || erster.wertung < zweiter.wertung * (1 + PP_FUENF_VORSPRUNG)) return ppJeSpieler;
  return new Map(ppJeSpieler).set(erster.id, 5);
}
