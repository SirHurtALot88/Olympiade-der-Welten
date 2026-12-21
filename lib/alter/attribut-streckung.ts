/**
 * STRECKUNG DER ATTRIBUT-SKALA (Chris, 21.12.: „streckung so dass die gesamtstaerke eines spielers auch 1 oder 100 erreichen kann“; Stempel `attributSkala`,
 * `lib/resolve/attribut-skala.ts`, Doku `docs/regeln/attribut-skala.md`). Reine Mathematik, kein Spielstand-Zugriff.
 *
 * Befund (Abbild, 2.984 Spieler): Einzelattribute fuellen 1 bis 99 schon, eng ist nur der SCHNITT der zwoelf (Schwaechster 15, p10 40, Mitte 51, p90 60, Bester 75), weil die
 * Profile zackig sind. Die Streckung ist rangtreu (der Schnitt aller Spieler behaelt seine Reihenfolge) und hat zwei Teile:
 *
 *  1. SCHNITT: stueckweise linear durch neun Knoten (Schwaechster, p1, p10, p25, Mitte, p75, p90, p99, Bester). Die rohen Knoten werden an der Welt gemessen, die Ziele sind fest
 *     (`ATTRIBUT_SKALA_ZIELE`). Jenseits der Raender geht die Gerade mit der Steigung des Randstuecks weiter (kein Deckel).
 *  2. PROFIL: die Abstaende der Attribute zum eigenen Schnitt werden mit `profilGlaettung(m')` multipliziert (Zacken kleiner, damit mit Schnitt 96 nicht die Haelfte der Werte
 *     ueber 99 liegt), danach verschiebt EINE Zahl d je Spieler das Profil so, dass der Schnitt nach dem Klemmen auf 1 bis 99 genau das Ziel trifft.
 *
 * Die Obergrenzen (Potenzial je Attribut) laufen durch dieselbe Abbildung ihres Schnitts, so waechst der Abstand zur Obergrenze mit der Skala.
 */
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

export const ATTRIBUT_SKALA_ATTRIBUTE = playerGeneratorAttributeKeys as readonly PlayerGeneratorAttributeName[];

/** Stellen der Welt (Anteil der Spieler darunter), an denen die rohen Knoten gemessen werden. */
export const ATTRIBUT_SKALA_ANTEILE = [0, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 1] as const;
/** Schnitt, den der Spieler an der jeweiligen Stelle nach der Streckung bekommt (gleiche Reihenfolge). Steigung je Strecke 0,9 / 1,7 / 1,9 / 1,5 / 1,6 / 2,1 / 2,0 / 1,75. */
export const ATTRIBUT_SKALA_ZIELE = [4, 20, 34, 43, 51, 59, 68, 82, 96] as const;
/** Zacken-Glaettung in der Mitte (Faktor auf die Abstaende zum eigenen Schnitt); zu den Raendern hin kleiner, mindestens `GLAETTUNG_MIN`. */
export const GLAETTUNG_MITTE = 0.85;
export const GLAETTUNG_MIN = 0.3;

export type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;
export type VollAttribute = Record<PlayerGeneratorAttributeName, number>;

const klemme = (x: number, von: number, bis: number) => Math.min(bis, Math.max(von, x));
const runde2 = (x: number) => Math.round(x * 100) / 100;

/** Mittel der zwoelf Attribute; `null`, wenn ein Wert fehlt. */
export function mittelAttribute(w: Attribute | null | undefined): number | null {
  if (!w) return null;
  let summe = 0;
  for (const a of ATTRIBUT_SKALA_ATTRIBUTE) {
    const x = w[a];
    if (typeof x !== "number" || !Number.isFinite(x)) return null;
    summe += x;
  }
  return summe / ATTRIBUT_SKALA_ATTRIBUTE.length;
}

/** Wert an einem Anteil einer aufsteigend sortierten Liste (linear zwischen Nachbarn). */
export function anteilWert(sortiert: readonly number[], anteil: number): number {
  const pos = anteil * (sortiert.length - 1);
  const unten = Math.floor(pos);
  const oben = Math.min(sortiert.length - 1, unten + 1);
  return sortiert[unten]! + (sortiert[oben]! - sortiert[unten]!) * (pos - unten);
}

/** Rohe Knoten aus den Schnitten einer Welt (`null`, wenn zu wenige oder nicht streng wachsende Knoten, dann gibt es keine Streckung). */
export function messeKnoten(schnitte: readonly number[]): number[] | null {
  if (schnitte.length < 20) return null;
  const sortiert = [...schnitte].sort((a, b) => a - b);
  const knoten = ATTRIBUT_SKALA_ANTEILE.map((a) => anteilWert(sortiert, a));
  return knotenGueltig(knoten) ? knoten : null;
}

export function knotenGueltig(knoten: readonly number[] | null | undefined, ziele: readonly number[] = ATTRIBUT_SKALA_ZIELE): knoten is number[] {
  if (!knoten || knoten.length !== ziele.length) return false;
  for (let i = 0; i < knoten.length; i += 1) {
    if (!Number.isFinite(knoten[i])) return false;
    if (i > 0 && !(knoten[i]! > knoten[i - 1]!)) return false;
  }
  return true;
}

/** Stueckweise lineare Abbildung `von` -> `nach` (je streng wachsend); jenseits der Raender mit der Steigung des Randstuecks weiter. */
export function knotenAbbildung(von: readonly number[], nach: readonly number[], x: number): number {
  const n = von.length;
  if (n < 2) return x;
  let i = 1;
  if (x >= von[n - 1]!) i = n - 1;
  else if (x > von[0]!) while (i < n - 1 && x > von[i]!) i += 1;
  const x0 = von[i - 1]!;
  const x1 = von[i]!;
  return nach[i - 1]! + ((x - x0) / (x1 - x0)) * (nach[i]! - nach[i - 1]!);
}

/** Steigung der Abbildung an der Stelle x (das Randstueck gilt jenseits der Raender). */
export function knotenSteigung(von: readonly number[], nach: readonly number[], x: number): number {
  const n = von.length;
  if (n < 2) return 1;
  let i = 1;
  if (x >= von[n - 1]!) i = n - 1;
  else if (x > von[0]!) while (i < n - 1 && x > von[i]!) i += 1;
  return (nach[i]! - nach[i - 1]!) / (von[i]! - von[i - 1]!);
}

/** Wie stark die Zacken des Profils bei Schnitt m' erhalten bleiben: Mitte 0,85, ab 25 Punkten Abstand von 50 laufend kleiner bis 0,3. */
export function profilGlaettung(mZiel: number): number {
  return Math.max(GLAETTUNG_MIN, GLAETTUNG_MITTE - (0.5 * Math.max(0, Math.abs(mZiel - 50) - 25)) / 25);
}

/**
 * Das Profil eines Spielers auf den Ziel-Schnitt `mZiel`: Abstaende zum eigenen Schnitt mal Glaettung, dann eine Verschiebung d (Bisektion), sodass der Schnitt nach dem
 * Klemmen auf 1 bis 99 genau trifft (auf 0,01 gerundet). Rein; ohne vollen Bogen kommt der Eingang unveraendert zurueck.
 */
export function streckeProfil(w: Attribute, mZiel: number, glaettung: number = profilGlaettung(mZiel)): Attribute {
  const m = mittelAttribute(w);
  if (m == null) return w;
  const abstand = ATTRIBUT_SKALA_ATTRIBUTE.map((a) => (w[a] as number) - m);
  const mittelNach = (d: number) => ATTRIBUT_SKALA_ATTRIBUTE.reduce((s, _a, i) => s + klemme(mZiel + glaettung * abstand[i]! + d, 1, 99), 0) / ATTRIBUT_SKALA_ATTRIBUTE.length;
  const ziel = klemme(mZiel, 1, 99);
  let lo = -200;
  let hi = 200;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (mittelNach(mid) < ziel) lo = mid;
    else hi = mid;
  }
  const d = (lo + hi) / 2;
  const aus: Attribute = { ...w };
  ATTRIBUT_SKALA_ATTRIBUTE.forEach((a, i) => {
    aus[a] = runde2(klemme(mZiel + glaettung * abstand[i]! + d, 1, 99));
  });
  return aus;
}

export type AttributStreckung = {
  /** Rohe Knoten der Welt (Schnitt der zwoelf Attribute). */
  mittelAlt: number[];
  /** Ziele (`ATTRIBUT_SKALA_ZIELE`). */
  mittelNeu: number[];
};

/** Ziel-Schnitt eines Spielers (rein). */
export function zielSchnitt(a: AttributStreckung, m: number): number {
  return knotenAbbildung(a.mittelAlt, a.mittelNeu, m);
}

/** Der Spieler nach der Streckung: Attribute und Obergrenzen (Obergrenze nie unter dem Wert). */
export function streckeSpielerWerte(
  werte: Attribute,
  decken: Attribute | null | undefined,
  a: AttributStreckung,
): { werte: Attribute; decken: Attribute | null } | null {
  const m = mittelAttribute(werte);
  if (m == null) return null;
  const neu = streckeProfil(werte, zielSchnitt(a, m));
  let neueDecken: Attribute | null = null;
  const dm = decken ? mittelAttribute({ ...werte, ...decken }) : null;
  if (decken && dm != null) {
    const roh = streckeProfil({ ...werte, ...decken }, zielSchnitt(a, dm));
    neueDecken = {};
    for (const k of ATTRIBUT_SKALA_ATTRIBUTE) {
      if (typeof decken[k] !== "number") continue;
      neueDecken[k] = runde2(Math.max(neu[k] as number, roh[k] as number));
    }
  }
  return { werte: neu, decken: neueDecken };
}

/** Streckungsfaktor je Schnitt (Steigung der Abbildung), fuer Budgets in Netto-Punkten. */
export function steigungBei(a: AttributStreckung, m: number): number {
  return knotenSteigung(a.mittelAlt, a.mittelNeu, m);
}

/** Mittlere Steigung ueber die Mitte der Welt (p10 bis p90): ein Wert fuer Budgets, die nicht je Spieler gerechnet werden. */
export function mittlereSteigung(a: AttributStreckung): number {
  const von = a.mittelAlt[2]!;
  const bis = a.mittelAlt[6]!;
  const nVon = a.mittelNeu[2]!;
  const nBis = a.mittelNeu[6]!;
  return (nBis - nVon) / (bis - von);
}
