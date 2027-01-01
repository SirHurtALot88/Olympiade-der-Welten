/**
 * REGEL PP_FUENF (01.01., docs/regeln/wertung-spieler.md). Chris: „das gilt aber fuer fast alle diszis jeder muss theoretisch die chance
 * haben ne 5 zu erreichen an PPs“. Zwei Teile:
 *   1. Die weiche Kappe des Tagesankers zielt auf 5,25 und wird bei 5,0 abgeschnitten (`tagesKappe`, pp-tagesanker.ts): wer das Feld
 *      deutlich abhaengt, bekommt eine glatte 5.
 *   2. Teilen sich mehrere den Tagesbestwert (Climbing, Spurt, Staffel, Time Trial: jeder Sieger einer Begegnung bekommt denselben Wert),
 *      bekommt hoechstens EINER die 5: der mit der hoechsten Spieler-Wertung, und nur wenn er damit den Naechsten im Block deutlich schlaegt.
 * Einsatz- und Mutator-PP kommen wie bisher obendrauf. Teamergebnis, Tabelle und Motor bleiben gleich (Fingerabdruck unberuehrt).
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

/** So viel hoeher muss die Wertung des Besten im geteilten Tagesbestwert sein als die des Naechsten. @stellschraube Wie selten die 5 bei geteiltem Bestwert ist. */
export const PP_FUENF_BLOCK_VORSPRUNG = 0.2;

/**
 * Geteilter Tagesbestwert EINER Disziplin: hoechstens einer wird auf 5,0 gehoben (hoechste Wertung, klar vor dem Naechsten).
 * Alleiniger Bestwert bleibt, wie ihn die Kurve gebucht hat. Rein und deterministisch.
 */
export function hebeGeteilteSpitze(
  ppJeSpieler: ReadonlyMap<string, number>,
  wertungJeSpieler: ReadonlyMap<string, number>,
): ReadonlyMap<string, number> {
  const spitze = Math.max(0, ...ppJeSpieler.values());
  if (spitze >= 5) return ppJeSpieler;
  const block = [...ppJeSpieler]
    .filter(([, pp]) => pp === spitze)
    .map(([id]) => ({ id, wertung: wertungJeSpieler.get(id) ?? 0 }))
    .sort((a, b) => b.wertung - a.wertung || a.id.localeCompare(b.id));
  if (block.length < 2 || spitze <= 0) return ppJeSpieler;
  const [erster, zweiter] = block;
  if (!(erster!.wertung > 0) || erster!.wertung < zweiter!.wertung * (1 + PP_FUENF_BLOCK_VORSPRUNG)) return ppJeSpieler;
  return new Map(ppJeSpieler).set(erster!.id, 5);
}
