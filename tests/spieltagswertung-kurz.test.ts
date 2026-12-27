import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import SpieltagswertungKurz from "@/app/foundation/discipline-stage/SpieltagswertungKurz";
import type { WertungsEingabe } from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { fazit, saetzeFuer, schlagzeile, wichtigeErgebnisse, type KurzTeam } from "@/lib/foundation/discipline-stage/spieltag-kurz";

/**
 * Spieltagswertung (22.12.): eine Seite nach beiden Disziplinen. Gezeigt = gebucht — Zahlen aus den Zeilen der Wertung; die
 * Sätze nennen nur, was diese Zahlen hergeben.
 */

const team = (teamId: string, rang: number | null, vor: number | null, punkte: number, heute: number): KurzTeam => ({
  teamId,
  name: `Team ${teamId.toUpperCase()}`,
  rang,
  vor,
  punkte,
  vorPunkte: punkte - heute,
  heute,
  d: [
    { eigen: null, gegen: null, ausgang: null, platz: null, abstand: null, abstandText: null },
    { eigen: null, gegen: null, ausgang: null, platz: null, abstand: null, abstandText: null },
  ],
});

describe("Spieltag in Worten", () => {
  it("fasst den eigenen Spieltag nach Ausgängen zusammen", () => {
    const t = team("a", 3, 4, 10, 2);
    t.d[0].ausgang = "s";
    t.d[1].ausgang = "n";
    expect(fazit(t)).toMatch(/Sieg/);
  });

  it("nennt Spitze und Platz aus den gebuchten Zahlen", () => {
    const liga = [team("a", 1, 2, 12, 4), team("b", 2, 1, 10, 0)];
    expect(schlagzeile(liga, 4)).toContain("Team A");
    const saetze = saetzeFuer(
      liga[1]!,
      liga,
      [
        { name: "Basketball", slots: 5, siegPunkte: 3 },
        { name: "Schach", slots: 2, siegPunkte: 2 },
      ],
      { abstiegVon: null, aufstiegBis: null, playoff: null },
    );
    expect(saetze.length).toBeGreaterThan(0);
    expect(saetze.join(" ")).toContain("2");
  });

  it("findet ohne Paarungen keine wichtigen Ergebnisse", () => {
    expect(
      wichtigeErgebnisse(
        [],
        [
          { name: "A", slots: 2, siegPunkte: 2 },
          { name: "B", slots: 2, siegPunkte: 2 },
        ],
      ),
    ).toEqual([]);
  });
});

const gameState = {
  season: { id: "s1" },
  disciplines: [
    { id: "time-trial", name: "Zeitfahren", category: "speed", playerCount: 4 },
    { id: "basketball", name: "Basketball", category: "power", playerCount: 5 },
  ],
  players: [],
  rosters: [],
  teams: [],
  seasonState: {
    schedule: [{ matchdayId: "matchday-1", homeTeamId: "a", awayTeamId: "b", leagueTier: 1 }],
    disciplineSchedule: [
      { matchdayId: "matchday-1", discipline1: { disciplineId: "time-trial", playerCount: 4 }, discipline2: { disciplineId: "basketball", playerCount: 5 } },
      { matchdayId: "matchday-2", discipline1: { disciplineId: "basketball", playerCount: 5 }, discipline2: { disciplineId: "time-trial", playerCount: 4 } },
    ],
    matchdayResults: [],
    disciplineResults: [],
    lineupDrafts: [],
    formCards: [],
    standings: {},
  },
} as unknown as GameState;

const spieler = (mutatorHits: number | null) => ({
  playerId: "p",
  name: "Maru",
  pp: 2,
  score: 8,
  mutatorPp: null,
  mutatorHits,
  mutatorForm: mutatorHits ? mutatorHits * 3.5 : null,
});

function eingabe(over: Partial<WertungsEingabe> = {}): WertungsEingabe {
  return {
    teamResults: [
      {
        teamId: "a",
        d1DisciplineId: "time-trial",
        d1Points: 2,
        d2DisciplineId: "basketball",
        d2Points: 3,
        totalPoints: 5,
        d1Ergebnis: { art: "duell", eigen: 1, gegner: 0, gegnerTeamId: "b", skala: [9, 1], verhaeltnis: 8, zahl: { art: "zeit", werte: [325.4, 415.1] } },
        d2Ergebnis: { art: "duell", eigen: 87, gegner: 79, gegnerTeamId: "b", skala: [7, 4] },
      },
      {
        teamId: "b",
        d1DisciplineId: "time-trial",
        d1Points: 0,
        d2DisciplineId: "basketball",
        d2Points: 0,
        totalPoints: 0,
        d1Ergebnis: { art: "duell", eigen: 0, gegner: 1, gegnerTeamId: "a", skala: [1, 9], verhaeltnis: -8, zahl: { art: "zeit", werte: [415.1, 325.4] } },
        d2Ergebnis: { art: "duell", eigen: 79, gegner: 87, gegnerTeamId: "a", skala: [4, 7] },
      },
    ],
    standings: [
      { teamId: "a", currentRank: 2, projectedRank: 1, currentPoints: 4, projectedPoints: 9, pointsDelta: 5 },
      { teamId: "b", currentRank: 1, projectedRank: 2, currentPoints: 6, projectedPoints: 6, pointsDelta: 0 },
    ],
    d1: { disciplineId: "time-trial", displayName: "Zeitfahren" },
    d2: { disciplineId: "basketball", displayName: "Basketball" },
    d1Revealed: true,
    d2Revealed: true,
    teamMetaById: new Map([
      ["a", { code: "AAA", name: "Team A", logoUrl: null }],
      ["b", { code: "BBB", name: "Team B", logoUrl: null }],
    ]),
    ownTeamId: "a",
    playersByTeam: new Map([["a", { d1: [spieler(2)], d2: [] }]]),
    ...over,
  } as unknown as WertungsEingabe;
}

function render(over: Partial<WertungsEingabe> = {}) {
  return renderToString(
    React.createElement(SpieltagswertungKurz, {
      eingabe: eingabe(over),
      gameState,
      preview: null,
      matchdayId: "matchday-1",
      weiter: { onWeiter: () => {}, gesperrt: false, laeuft: false },
      onErgebnis: () => {},
      onSchliessen: () => {},
    }),
  ).replace(/<!-- -->/g, "");
}

describe("Spieltagswertung: Anzeige", () => {
  it("zeigt Zeit statt 1:0, genau einen Weiter-Knopf und den nächsten Spieltag", () => {
    const html = render();
    expect(html).toContain("5:25,4");
    expect(html).toContain("6:55,1");
    expect(html).not.toContain("1 : 0");
    expect(html.match(/data-testid="arena-finish-matchday"/g)).toHaveLength(1);
    expect(html).toContain("Weiter: Spieltag 2");
    expect(html).toContain('data-testid="spieltagswertung-ansicht-begegnungen"');
    expect(html).toContain('data-testid="spieltagswertung-zeile-a"');
    expect(html).toContain('data-testid="spieltagswertung-zeile-b"');
  });

  it("nennt offizielles Ergebnis und Mutator-Form im Hinweis der Zelle", () => {
    const html = render();
    expect(html).toContain("Offizielles Ergebnis 9:1");
    expect(html).toContain("Form +7,0");
    expect(html).toContain("keine Punkte");
  });

  it("sagt „wird gerechnet“ statt eines Platzes, solange die Buchung fehlt", () => {
    expect(render({ rangOffen: "rechnet" as never })).toContain('data-testid="spieltagswertung-rang-offen"');
  });

  it("stellt die neuen Punkte nie hinter „vorher Platz“", () => {
    const html = render();
    expect(html).not.toMatch(/vorher Platz \d+ · /);
    expect(html).toMatch(/Punkte(<\/span>| · (vorher Platz \d+|Platz gehalten))/);
  });
});
