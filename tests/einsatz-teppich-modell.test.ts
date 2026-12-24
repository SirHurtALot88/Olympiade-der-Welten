import { describe, expect, it, vi } from "vitest";

// Einsatz-Teppich (20.12., Team › Einsätze): Spalten aus dem Spielplan, Zellen aus dem gebuchten Ledger. Der Ledger wird gesetzt,
// geprüft wird nur, was die Rechenstelle daraus macht (eingesetzt, Bank, kommt noch, Stufe und Platz).
const eintrag = (teamId: string, playerId: string, matchdayId: string, side: "d1" | "d2", disciplineId: string, points: number) => ({
  teamId, playerId, matchdayId, disciplineSide: side, disciplineId, points,
});

const mocks = vi.hoisted(() => ({ ledger: [] as unknown[] }));
vi.mock("@/lib/foundation/season-points-ledger", () => ({ buildSeasonPointsLedger: () => ({ pointEntries: mocks.ledger }) }));
// Teil-Mock: was nur beim Laden gebraucht wird (z. B. `LEAGUE_SIZE`), kommt aus dem echten Modul.
vi.mock("@/lib/season/league-split", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/season/league-split")>()),
  isLeagueSplitActive: () => false,
  getLeagueOf: () => "liga1",
  getLeagueTeamIds: () => [],
}));

import { baueEinsatzTeppich } from "@/lib/foundation/einsatz-teppich-modell";

const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId, order: 1, playerCount, category: "power" });
const gameState = {
  season: { id: "s1" },
  disciplines: [
    { id: "zeitfahren", name: "Zeitfahren", category: "speed" },
    { id: "schach", name: "Schach", category: "mental" },
  ],
  seasonState: {
    disciplineSchedule: [
      { seasonId: "s1", matchdayId: "m1", matchdayIndex: 1, matchdayLabel: "1", discipline1: slot("zeitfahren", 6), discipline2: slot("schach", 2) },
      { seasonId: "s1", matchdayId: "m2", matchdayIndex: 2, matchdayLabel: "2", discipline1: slot("schach", 2), discipline2: slot("zeitfahren", 6) },
    ],
  },
} as never;

describe("Einsatz-Teppich", () => {
  it("Spalten, Einsatz, Bank und „kommt noch“ aus Spielplan und Ledger", () => {
    // Spieltag 1 gewertet: Zeitfahren 7 Teams × Platz, Team T mit a (4,8) und b (0,1); Schach nur andere Teams, T war nicht dabei.
    const zf = [["X", "x1", 3.0], ["X", "x2", 2.0], ["Y", "y1", 1.5], ["Y", "y2", 1.0], ["T", "a", 4.8], ["T", "b", 0.1]] as const;
    mocks.ledger = [
      ...zf.map(([t, p, pp]) => eintrag(t, p, "m1", "d1", "zeitfahren", pp)),
      eintrag("X", "x1", "m1", "d2", "schach", 1),
    ];
    const t = baueEinsatzTeppich(gameState, "T", ["a", "b", "c"]);
    expect(t.spalten.map((s) => [s.tag, s.seite, s.disziplinId, s.gespielt, s.plaetze])).toEqual([
      [1, "d1", "zeitfahren", true, 6],
      [1, "d2", "schach", true, 2],
      [2, "d1", "schach", false, 2],
      [2, "d2", "zeitfahren", false, 6],
    ]);
    expect(t.spalten.filter((s) => s.zuletzt).map((s) => s.key)).toEqual(["m1|d1", "m1|d2"]);
    expect(t.gespielteTage).toBe(1);
    expect(t.tageGesamt).toBe(2);

    const a = t.zeilen.find((z) => z.playerId === "a")!;
    expect(a.einsaetze).toBe(1);
    expect(a.pp).toBe(4.8);
    expect(a.zellen[0]).toMatchObject({ art: "pp", pp: 4.8, rang: 1, von: 6 });
    expect((a.zellen[0] as { stufe: { stufe: number } }).stufe.stufe).toBe(1);
    // Schach am Spieltag 1: Team T war nicht dabei, die Liga hat schon gewertet = „kommt noch“ (läuft).
    expect(a.zellen[1]).toEqual({ art: "noch" });
    expect(a.zellen[2]).toEqual({ art: "noch" });

    const c = t.zeilen.find((z) => z.playerId === "c")!;
    // c stand in Zeitfahren nicht auf dem Platz, obwohl das Team dort gespielt hat = Bank.
    expect(c.zellen[0]).toEqual({ art: "bank" });
    expect(c.einsaetze).toBe(0);
    // Reihenfolge: PP absteigend.
    expect(t.zeilen.map((z) => z.playerId)).toEqual(["a", "b", "c"]);
  });
});
