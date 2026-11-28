/**
 * ERWARTUNGSRANG VON AUF- UND ABSTEIGERN (28.11., docs/design/erwartungsrang-aufsteiger-28-11.md).
 *
 * Chris: „nach Aufstieg von Liga 2 in 1 hat man nicht Startrang 1, sondern als 3. platzierter Aufsteiger Rang 16, also den untersten
 * in der hoeheren Liga.“ Aufsteiger beginnen in der hoeheren Liga unten, Absteiger in der unteren Liga oben.
 *
 * DIE EINE RECHENSTELLE. Der Erwartungsrang hat mehrere Abnehmer (Vorstandsziel `computeTeamExpectation`, V2-Zielrang
 * `resolveExpectedLeagueRank`, Sponsor-Anker `berechneErwartungsraenge`, Vorstands-Budget `schaetzeErwartungsRang`); alle fragen
 * `rahmenErwartung`, keiner rechnet die Auf-/Absteigerplaetze selbst.
 *
 * FORMEL. Beim Saisonwechsel werden feste Plaetze in den Wirtschafts-Stempel geschrieben (`aufAbsteigerPlaetze`):
 *   n Teams der neuen Liga, k Aufsteiger (in Reihenfolge ihrer Platzierung in der alten Liga, Bester zuerst):
 *     i-ter Aufsteiger (i = 0 ist der Beste)  -> Platz n - k + 1 + i     (bei 16 Teams, 3 Aufsteiger: 14, 15, 16)
 *     j-ter Absteiger  (j = 0 ist der Beste)  -> Platz 1 + j             (bei 3 Absteigern: 1, 2, 3)
 * Die uebrigen Teams der Liga (die geblieben sind) werden nach ihrem bisherigen Roh-Erwartungswert (Staerke gemischt mit der
 * Vorjahres-Platzierung, unveraendert) geordnet und fuellen die FREIEN Plaetze aufsteigend; gleiche Roh-Werte teilen sich den
 * Durchschnitt ihrer Plaetze. Damit ist die Summe je Liga genau n(n+1)/2, der Liga-Wert-Anker des Sponsor-Topfs (+-3 %) bleibt unberuehrt,
 * und die Kaderstaerke ordnet nur noch INNERHALB der Gruppe der Gebliebenen.
 *
 * STEMPEL. `wirtschaftsRegeln.aufAbsteiger` = "neu" und `aufAbsteigerPlaetze`, gesetzt beim Saisonwechsel (neues Spiel: ohne Vorsaison
 * gibt es keine Auf-/Absteiger; ein laufender Spielstand hat keine Plaetze im Stempel und rechnet seine Saison "alt" zu Ende).
 * Rueckweg: OLY_ERWARTUNGSRANG_AUFSTEIGER=alt (wirkt auf die naechste Saison, gestempelte Saisons rechnen wie gestempelt).
 */
import { gueltigeWirtschaftsRegeln } from "@/lib/resolve/wirtschafts-regeln";
import type { GameState } from "@/lib/data/olyDataTypes";

type PlaetzeQuelle = Parameters<typeof gueltigeWirtschaftsRegeln>[0];

/** Die festen Plaetze der Auf-/Absteiger dieser Saison, sonst `null` (Regel aus, alter Stempel, Saison 1). */
export function aufAbsteigerPlaetze(gameState: PlaetzeQuelle): Record<string, number> | null {
  const s = gueltigeWirtschaftsRegeln(gameState);
  if (!s || s.aufAbsteiger !== "neu") return null;
  const p = s.aufAbsteigerPlaetze;
  return p && Object.keys(p).length > 0 ? p : null;
}

/**
 * Wendet den Auf-/Absteiger-Rahmen auf EINE Liga an. `roh` = Roh-Erwartung je Team der Liga (kleiner = staerker erwartet).
 * Gibt je Team den Rahmen-Wert zurueck, oder `null`, wenn in dieser Liga kein Auf-/Absteiger steht oder die Plaetze nicht passen
 * (dann gilt der alte Weg).
 */
export function wendeAufAbsteigerRahmenAn(plaetze: Record<string, number> | null, roh: Record<string, number>): Record<string, number> | null {
  if (!plaetze) return null;
  const ids = Object.keys(roh);
  const n = ids.length;
  const festeIds = ids.filter((id) => plaetze[id] != null);
  if (n === 0 || festeIds.length === 0) return null;
  const belegt = new Set<number>();
  for (const id of festeIds) {
    const p = plaetze[id]!;
    if (!Number.isInteger(p) || p < 1 || p > n || belegt.has(p)) return null;
    belegt.add(p);
  }
  const frei: number[] = [];
  for (let p = 1; p <= n; p += 1) if (!belegt.has(p)) frei.push(p);
  const rest = ids.filter((id) => plaetze[id] == null).sort((a, b) => roh[a]! - roh[b]! || (a < b ? -1 : 1));
  const aus: Record<string, number> = {};
  for (const id of festeIds) aus[id] = plaetze[id]!;
  let i = 0;
  while (i < rest.length) {
    let j = i;
    while (j + 1 < rest.length && Math.abs(roh[rest[j + 1]!]! - roh[rest[i]!]!) < 1e-9) j += 1;
    let summe = 0;
    for (let k = i; k <= j; k += 1) summe += frei[k]!;
    const mittel = summe / (j - i + 1);
    for (let k = i; k <= j; k += 1) aus[rest[k]!] = mittel;
    i = j + 1;
  }
  return aus;
}

/** Bequemer Einzelzugriff: der Rahmen-Wert eines Teams, `null` = Rahmen greift in dieser Liga nicht. */
export function rahmenErwartung(gameState: GameState, teamId: string, rohDerLiga: Record<string, number>): number | null {
  const r = wendeAufAbsteigerRahmenAn(aufAbsteigerPlaetze(gameState), rohDerLiga);
  return r?.[teamId] ?? null;
}
