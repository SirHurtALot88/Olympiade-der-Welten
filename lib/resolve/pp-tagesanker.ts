/**
 * PP-TAGESANKER (Prototyp 21.11., scharf 22.11.; docs/design/pp-analyse-21-11.md).
 *
 * Chris 21.11. zu "Top-Spieler · Player-Points des Spieltags": Eiskunst Platz 1-9 alle glatt 5 PP
 * (Scores 140,9 ... 66,9), Hockey und Spurt erreicht niemand 5. Grundsatz: "PP werden je Spieltag ueber
 * ALLE Spieler beider Ligen verteilt"; Top-Spieler einer Disziplin um 5, kein Klumpen am Deckel, PP folgen
 * der Leistung in der Simulation (Impact), nicht 1:1 dem Score.
 *
 * Gemessen (Abschnitt 2/3 des Dokuments): C2 legt die Kurve auf zwei FESTE Anker je Disziplin und
 * Feldgroesse und deckelt hart bei 5. An einem Spieltag mit staerkerem Feld als in der Kalibrierung
 * stehen deshalb mehrere Spieler gleichauf bei 5,0 (Live-Save Eiskunst Spieltag 1: neun), an einem
 * schwaecheren erreicht niemand 5 (Hockey 4,39, Spurt 3,59). Beides ist kein Motorfehler, sondern die
 * Grenze eines festen Ankers (pp-skala-18-11.md Abschnitt 0 Punkt 7).
 *
 * DER VORSCHLAG, in zwei Schritten auf den UNGEDECKELTEN C2-Wert `u` (dieselbe Impact-Kurve wie heute,
 * nur ohne `min(5, ...)`), je Disziplin und Spieltag ueber ALLE Spieler BEIDER Ligen:
 *
 *   1. Tagesanker:  A = Mittel der besten drei `u` des Spieltags (OLY-weit),  x = u * (Z / A)
 *   2. Weiche Kappe: PP = x                                   fuer x <= K
 *                    PP = K + (M - K) * (1 - exp(-(x - K) / (M - K)))   fuer x > K
 *
 * mit Z = 5,5, K = 4, M = 5. Die Kappe ist stetig und glatt (Steigung 1 am Knie), streng monoton und
 * bleibt unter 5: kein Klumpen, die Reihenfolge der Spieler (= Reihenfolge ihres Impacts) bleibt exakt
 * erhalten. Der Tagesbeste landet bei ~4,8-5,0, egal ob das Feld an diesem Tag stark oder schwach war.
 * Ein Faktor je Spieltag ist ein reiner Massstab -- Rangtreue (rho) und Pp-Abweichung sind Eigenschaften
 * des Motors und bleiben unberuehrt; der Wertungs-Fingerabdruck laeuft nur ueber den Motor.
 *
 * SCHARF seit 22.11. (docs/design/pp-tagesanker-live-22-11.md): die Schaltung liegt im Spielstand-Stempel
 * `seasonState.wertungsSkalen.ppTagesanker` (lib/resolve/wertungs-skalen.ts), nicht im Serverstart. Neues Spiel:
 * an ab Saison 1; bestehender Spielstand: ab dem naechsten Saisonwechsel (die laufende Saison rechnet zu Ende,
 * gebuchte Spieltage bleiben). Rueckweg `OLY_PP_TAGESANKER=aus` (neue Saisons), Notbremse `=aus-sofort`.
 * Jeder Rechenweg fragt `ppTagesankerFuer(gameState, matchdayId)`.
 */

import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { gueltigerStempel, ppTagesankerSchalter, ppVerteilungSchalter } from "@/lib/resolve/wertungs-skalen";

/** Ziel fuer das Mittel der besten drei des Spieltags, VOR der weichen Kappe. */
export const PP_TAGESANKER_ZIEL = 5.5;
/** Wie viele Tagesbeste den Anker bilden (robust gegen einen einzelnen Ausreisser). */
export const PP_TAGESANKER_TOP_K = 3;
/** Deckel der C2-Skala (= `PP_SKALA_MAX`), fuer die PP vor dem Anker. */
export const PP_TAGESANKER_DECKEL_C2 = 5;
/** Ab hier beginnt die weiche Kappe. */
export const PP_TAGESANKER_KNIE = 4;
/** Asymptote der weichen Kappe -- wird nie erreicht. */
export const PP_TAGESANKER_MAX = 5;

/**
 * Rechnet DIESER Spieltag mit dem Tagesanker? Ja nur, wenn (1) die PP-Skala C2 fuer ihn gilt
 * (`ppSkalaModus === "an"`: nie Manager-Modus, nie ein Spieltag vor einer Umstellung mitten in der Saison,
 * nie Messmodus "roh"), (2) der Saison-Stempel `ppTagesanker: true` traegt und (3) die Notbremse
 * `OLY_PP_TAGESANKER=aus-sofort` nicht steht. Die Antwort kommt IMMER aus dem Spielstand, nie aus dem
 * Prozess: Server und Browser lesen denselben Stempel (gezeigt = gebucht).
 */
export function ppTagesankerFuer(gameState: Parameters<typeof ppSkalaModus>[0], matchdayId?: string | null): boolean {
  if (ppTagesankerSchalter() === "aus-sofort") return false;
  if (ppSkalaModus(gameState, matchdayId) !== "an") return false;
  return gueltigerStempel(gameState)?.ppTagesanker === true;
}

/**
 * PP NACH PLATZ IM FELD (22.12., docs/regeln/wertung-spieler.md): Der Tagesanker allein gleicht nur die Spitze an. Darunter hing die Form
 * der Verteilung an den gezogenen Referenzen je Disziplin, die bei jedem Motorwechsel veralten (gemessen an drei Testspielen: Mitte
 * Basketball 1,98, Gewichtheben 0,63). Mit dem Stempel `ppTagesverteilung` werden je Disziplin und Spieltag die Werte an fuenf Plaetzen
 * des Feldes auf feste PP gelegt, dazwischen linear; das Tagesmittel der besten drei liegt wie bisher bei 5,5 vor der weichen Kappe.
 * Gleichstand = gemittelter Platz, auch an der Spitze.
 * Die Reihenfolge der Spieler bleibt, keine Referenz wird gebraucht: neue Motoren, Strecken und Formate stimmen von selbst.
 * Die Zahlen sind die gemeinsame Verteilung aller zwanzig Disziplinen vorher, die Summe der PP bleibt damit gleich.
 * @stellschraube PP je Platz im Feld (unten 10 %, unten 25 %, Mitte, oben 25 %, oben 10 %).
 */
export const PP_TAGESVERTEILUNG_KNOTEN: ReadonlyArray<readonly [anteil: number, pp: number]> = [
  [0.1, 0.2],
  [0.25, 0.5],
  [0.5, 1.2],
  [0.75, 2.5],
  [0.9, 4],
];
/** Darunter beschreibt ein Spieltag keine Verteilung: dann gilt nur der Tagesanker. */
export const PP_TAGESVERTEILUNG_MINDEST_WERTE = 16;
/** Ab diesem Anteil des Feldes ist ein geteilter Wert ein grosser Block (Climbing, Spurt, Staffel) und wird genau auf seinen Platz gelegt. */
const PP_TAGESVERTEILUNG_BLOCK_ANTEIL = 0.05;

/** Gilt die Tagesverteilung fuer diesen Spieltag? Nur mit Tagesanker, nur mit Stempel, nie mit `OLY_PP_VERTEILUNG=aus-sofort`. */
export function ppTagesverteilungFuer(gameState: Parameters<typeof ppSkalaModus>[0], matchdayId?: string | null): boolean {
  if (ppVerteilungSchalter() === "aus-sofort") return false;
  if (!ppTagesankerFuer(gameState, matchdayId)) return false;
  return gueltigerStempel(gameState)?.ppTagesverteilung === true;
}

type Stufe = { wert: number; platz: number; anzahl: number };

/** Je verschiedenem Wert der Platz im Feld (0 = letzter, 1 = erster). Wer sich einen Wert teilt, bekommt den gemittelten Platz. */
function stufenDesFeldes(sortiert: readonly number[]): Stufe[] {
  const stufen: Stufe[] = [];
  for (let von = 0, bis = 0; von < sortiert.length; von = bis) {
    while (bis < sortiert.length && sortiert[bis] === sortiert[von]) bis += 1;
    stufen.push({ wert: sortiert[von]!, platz: (von + bis - 1) / 2 / (sortiert.length - 1), anzahl: bis - von });
  }
  return stufen;
}

/** Linear durch die Punkte (x steigend), ausserhalb der Raender der Randwert. */
function linear(x: number, punkte: ReadonlyArray<readonly [number, number]>): number {
  const i = punkte.findIndex(([px]) => x <= px);
  if (i === 0) return punkte[0]![1];
  if (i < 0) return punkte[punkte.length - 1]![1];
  const [x0, y0] = punkte[i - 1]!;
  const [x1, y1] = punkte[i]!;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/**
 * Stuetzpunkte (Wert -> PP vor der weichen Kappe) eines Spieltags: (0,0), die Plaetze aus `PP_TAGESVERTEILUNG_KNOTEN`, jeder grosse
 * Block gleicher Werte mit dem PP seines gemittelten Platzes, oben die Tagesspitze. Einzelne zufaellige Gleichstaende biegen die Kurve nicht. Ist der Hoechstwert allein, liegt die Spitze beim Tagesanker
 * (wer weit vorn liegt, hebt sich ab); teilen sich ihn mehrere, bekommen alle den PP ihres gemittelten Platzes statt des ersten.
 * `null` bei zu duennem Feld.
 */
function tagesStuetzpunkte(werte: Iterable<number>, anker: number, ziel: number): Array<[number, number]> | null {
  const sortiert = [...werte].filter((w) => Number.isFinite(w)).map((w) => Math.max(0, w)).sort((a, b) => a - b);
  if (sortiert.length < PP_TAGESVERTEILUNG_MINDEST_WERTE) return null;
  const stufen = stufenDesFeldes(sortiert);
  const ppJePlatz: Array<readonly [number, number]> = [[0, 0], ...PP_TAGESVERTEILUNG_KNOTEN, [1, ziel]];
  const wertJePlatz = stufen.map((s) => [s.platz, s.wert] as const);
  const erster = stufen[stufen.length - 1]!;
  const spitze: [number, number] = erster.anzahl > 1 ? [erster.wert, linear(erster.platz, ppJePlatz)] : [anker, ziel];
  const kandidaten: Array<[number, number]> = [
    ...PP_TAGESVERTEILUNG_KNOTEN.map(([platz, pp]): [number, number] => [linear(platz, wertJePlatz), pp]),
    ...stufen.filter((s) => s.anzahl > 1 && s.anzahl >= PP_TAGESVERTEILUNG_BLOCK_ANTEIL * sortiert.length).map((s): [number, number] => [s.wert, linear(s.platz, ppJePlatz)]),
  ].sort((a, b) => a[0] - b[0]);
  const punkte: Array<[number, number]> = [[0, 0]];
  for (const [wert, pp] of kandidaten) {
    if (wert > punkte[punkte.length - 1]![0] && wert < spitze[0] && pp < spitze[1]) punkte.push([wert, pp]);
  }
  punkte.push(spitze);
  return punkte;
}

/** Linear zwischen den Stuetzpunkten; ueber der Spitze proportional (wie der Tagesanker allein). */
function ausStuetzpunkten(wert: number, punkte: ReadonlyArray<readonly [number, number]>): number {
  const [spitze, ziel] = punkte[punkte.length - 1]!;
  if (wert >= spitze) return (wert * ziel) / spitze;
  const i = punkte.findIndex(([x]) => wert <= x);
  if (i <= 0) return 0;
  const [x0, y0] = punkte[i - 1]!;
  const [x1, y1] = punkte[i]!;
  return y0 + ((y1 - y0) * (wert - x0)) / (x1 - x0);
}

/** Die weiche Kappe (s. Kopfkommentar). Unter dem Knie unveraendert, darueber gegen `max` gestaucht. */
export function weicheKappe(x: number, knie: number = PP_TAGESANKER_KNIE, max: number = PP_TAGESANKER_MAX): number {
  if (!Number.isFinite(x) || x <= 0) return 0;
  if (x <= knie) return x;
  const spanne = max - knie;
  return knie + spanne * (1 - Math.exp(-(x - knie) / spanne));
}

/** REGEL PP_FUENF (01.01., lib/resolve/pp-fuenf.ts): die Kappe zielt ueber 5 und wird bei 5,0 abgeschnitten, damit eine 5 erreichbar ist. @stellschraube Wie schwer eine 5,0 ist (hoeher = leichter). */
export const PP_FUENF_KAPPE_MAX = 5.25;

/** Die Kappe eines Spieltags: alte Regel naehert sich 5 nur an, `fuenf` erreicht 5,0. Buchung und Arena-Anzeige lesen diese Funktion. */
export function tagesKappe(x: number, fuenf: boolean, knie: number = PP_TAGESANKER_KNIE): number {
  return fuenf ? Math.min(PP_TAGESANKER_MAX, weicheKappe(x, knie, PP_FUENF_KAPPE_MAX)) : weicheKappe(x, knie);
}

function runde2(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/**
 * C2-PP VOR dem Tagesanker, gedeckelt und gerundet wie in der Kalibrierung der E1-Anker
 * (`skaliereUngedeckelt()`: `runde2(min(5, u))`). Nur E1 liest diese Map (Niveau, Zeitfahren-Abstand D);
 * gebucht und gezeigt werden die Tagesanker-PP. Ohne diese Trennung verschiebt der Tagesfaktor das Niveau
 * (Review PR #1690: `ergebnisNormiert` in 47 % der Zeilen um bis zu +-3).
 */
export function ppVorTagesanker(ungedeckelt: ReadonlyMap<string, number>): Map<string, number> {
  const ergebnis = new Map<string, number>();
  for (const [spielerId, wert] of ungedeckelt) {
    ergebnis.set(spielerId, runde2(Math.min(PP_TAGESANKER_DECKEL_C2, Math.max(0, wert))));
  }
  return ergebnis;
}

export type PpTagesankerOptionen = {
  ziel?: number;
  topK?: number;
  knie?: number;
  max?: number;
  /** `ppTagesverteilungFuer(gameState, matchdayId)`: auch die Plaetze unter der Spitze angleichen. */
  verteilung?: boolean;
  /** `ppFuenfFuer(gameState, matchdayId) === "neu"`: 5,0 ist erreichbar. */
  fuenf?: boolean;
};

/** Der Tagesanker `A` (Mittel der besten `topK` Werte > 0), `null` ohne positiven Wert. */
export function ppTagesankerWert(werte: Iterable<number>, topK: number = PP_TAGESANKER_TOP_K): number | null {
  const positiv = [...werte].filter((w) => Number.isFinite(w) && w > 0).sort((a, b) => b - a);
  if (positiv.length === 0) return null;
  const k = Math.max(1, Math.min(Math.floor(topK), positiv.length));
  return positiv.slice(0, k).reduce((summe, w) => summe + w, 0) / k;
}

/**
 * Verteilt die PP EINER Disziplin an EINEM Spieltag ueber alle Spieler beider Ligen neu.
 * `ungedeckelt`: Spieler-ID -> ungedeckelter C2-Wert (`ppAusKurveSkaliert({..., deckel: false})`).
 * Rein und deterministisch; die Reihenfolge der Eingabe spielt keine Rolle.
 */
export function verteilePpNachTagesanker(
  ungedeckelt: ReadonlyMap<string, number>,
  optionen: PpTagesankerOptionen = {},
): Map<string, number> {
  const ziel = optionen.ziel ?? PP_TAGESANKER_ZIEL;
  const knie = optionen.knie ?? PP_TAGESANKER_KNIE;
  const max = optionen.max ?? PP_TAGESANKER_MAX;
  const anker = ppTagesankerWert(ungedeckelt.values(), optionen.topK ?? PP_TAGESANKER_TOP_K);
  const faktor = anker == null ? 0 : ziel / anker;
  const punkte = optionen.verteilung && anker != null ? tagesStuetzpunkte(ungedeckelt.values(), anker, ziel) : null;
  const ergebnis = new Map<string, number>();
  for (const [spielerId, wert] of ungedeckelt) {
    const vorKappe = punkte ? ausStuetzpunkten(Math.max(0, wert), punkte) : Math.max(0, wert) * faktor;
    ergebnis.set(spielerId, runde2(optionen.fuenf ? tagesKappe(vorKappe, true, knie) : weicheKappe(vorKappe, knie, max)));
  }
  return ergebnis;
}
