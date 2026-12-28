/**
 * LEISTUNG GEGEN ERWARTUNG JE SPIELER (27.12.). Gebuchte PP gegen die gebuchte erwartete PP (`erwartetePp`), je Disziplin am
 * ganzen Feld geeicht (die Erwartung liegt je Disziplin verschieden hoch), dazu der Platz im Starterfeld, erreicht und
 * erwartet. Rein. Zwei Leser: die Assistentin (laufende Saison) und der Saison-Schnappschuss (die Erwartung der
 * Einzelzeilen wird nicht archiviert, deshalb diese eine kleine Zeile je Spieler).
 */
import type { GameState, SaisonErwartungZeile } from "@/lib/data/olyDataTypes";

type Einsatz = NonNullable<GameState["seasonState"]["playerDisciplinePerformances"]>[number];

/** `ergebnisse`: Ergebnis-Kennung → Spieltag des Zeitraums. Einsätze am Verletzungstag zählen nicht in den Vergleich. */
export function erwartungsBilanz(
  einsaetze: readonly Einsatz[],
  ergebnisse: ReadonlyMap<string, string>,
  verletzungen: NonNullable<GameState["seasonState"]["injuryEvents"]>,
  seasonId: string,
): SaisonErwartungZeile[] {
  const zeilen = einsaetze.filter((p) => ergebnisse.has(p.matchdayResultId));
  const eich = new Map<string, { pp: number; erwartet: number }>();
  const felder = new Map<string, number[]>();
  for (const p of zeilen) {
    if (p.erwartetePp == null) continue;
    const e = eich.get(p.disciplineId) ?? { pp: 0, erwartet: 0 };
    e.pp += p.scoreContribution ?? 0;
    e.erwartet += p.erwartetePp;
    eich.set(p.disciplineId, e);
    const feld = `${p.matchdayResultId}|${p.disciplineId}`;
    felder.set(feld, [...(felder.get(feld) ?? []), p.erwartetePp]);
  }
  for (const feld of felder.values()) feld.sort((a, b) => b - a);

  const verletzt = new Set(
    verletzungen.filter((e) => e.seasonId === seasonId && e.result === "injured").map((e) => `${e.playerId}|${e.matchdayId}`),
  );
  const aus = new Map<string, SaisonErwartungZeile>();
  for (const p of zeilen) {
    const schluessel = `${p.teamId}|${p.playerId}`;
    const x = aus.get(schluessel) ?? { playerId: p.playerId, teamId: p.teamId, einsaetze: 0, pp: 0, verglichen: 0, verglichenPp: 0, erwartet: 0, platz: 0, erwarteterPlatz: 0, feld: 0 };
    const pp = p.scoreContribution ?? 0;
    x.einsaetze += 1;
    x.pp += pp;
    const e = eich.get(p.disciplineId);
    if (p.erwartetePp != null && e && e.erwartet > 0 && !verletzt.has(`${p.playerId}|${ergebnisse.get(p.matchdayResultId)}`)) {
      x.verglichen += 1;
      x.verglichenPp += pp;
      x.erwartet += p.erwartetePp * (e.pp / e.erwartet);
      x.platz += p.rankInDiscipline;
      const feld = felder.get(`${p.matchdayResultId}|${p.disciplineId}`)!;
      x.erwarteterPlatz += feld.indexOf(p.erwartetePp) + 1;
      x.feld += feld.length;
    }
    aus.set(schluessel, x);
  }
  const rund = (n: number) => Math.round(n * 100) / 100;
  return [...aus.values()].map((x) => ({
    ...x,
    pp: rund(x.pp),
    verglichenPp: rund(x.verglichenPp),
    erwartet: rund(x.erwartet),
    platz: x.verglichen ? Math.round(x.platz / x.verglichen) : 0,
    erwarteterPlatz: x.verglichen ? Math.round(x.erwarteterPlatz / x.verglichen) : 0,
    feld: x.verglichen ? Math.round(x.feld / x.verglichen) : 0,
  }));
}
