import { afterEach, describe, expect, it } from "vitest";

import { computeTeamExpectation, getSportTargetV2 } from "@/lib/board/team-season-objectives-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { schaetzeErwartungsRang } from "@/lib/finance/vorstand-budget-aktionen";
import { aufAbsteigerPlaetze, wendeAufAbsteigerRahmenAn } from "@/lib/resolve/erwartungsrang-aufsteiger";
import { aufAbsteigerPlaetzeAusSaisonwechsel, vorjahrAnteileFuerSaisonwechsel, wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

/**
 * WAECHTER (28.11., docs/design/erwartungsrang-aufsteiger-28-11.md): Saisonwechsel mit 3 Auf- und 3 Absteigern.
 * Aufsteiger erwarten die neue Liga ganz unten (14/15/16), Absteiger ganz oben (1/2/3), unabhaengig von der Kaderstaerke;
 * die 10 Gebliebenen fuellen 4..13 nach Staerke.
 */

const LIGA1 = Array.from({ length: 16 }, (_, i) => `a${i + 1}`); // a1..a16 = Platz in Saison 1 (Liga 1)
const LIGA2 = Array.from({ length: 16 }, (_, i) => `b${i + 1}`); // b1..b16 = Platz in Saison 1 (Liga 2)
// Neue Liga 1: a1..a13 + b1,b2,b3 ; neue Liga 2: b4..b16 + a14,a15,a16
const NEU1 = [...LIGA1.slice(0, 13), "b1", "b2", "b3"];
const NEU2 = [...LIGA2.slice(3), "a14", "a15", "a16"];

function stand(stempel: unknown): GameState {
  const leagueByTeamId: Record<string, "liga1" | "liga2"> = {};
  for (const id of NEU1) leagueByTeamId[id] = "liga1";
  for (const id of NEU2) leagueByTeamId[id] = "liga2";
  const finalStandings = [
    ...LIGA1.map((teamId, i) => ({ teamId, rank: i + 1 })),
    ...LIGA2.map((teamId, i) => ({ teamId, rank: i + 1 })),
  ];
  return {
    season: { id: "season-2" },
    teams: [...NEU1, ...NEU2].map((teamId) => ({ teamId })),
    players: [],
    rosters: [],
    seasonState: {
      seasonId: "season-2",
      leagueByTeamId,
      leagueMovementLogs: [
        { id: "x", saveId: "s", seasonId: "season-1", createdAt: "", promotedTeamIds: ["b1", "b2", "b3"], relegatedTeamIds: ["a14", "a15", "a16"] },
      ],
      seasonSnapshots: [{ seasonId: "season-1", finalStandings }],
      ...(stempel ? { wirtschaftsRegeln: stempel } : {}),
    },
  } as unknown as GameState;
}

/** Staerke: die Aufsteiger sind die STAERKSTEN Teams der neuen Liga 1, die Absteiger die SCHWAECHSTEN der neuen Liga 2 (Gegenprobe). */
function zeilen() {
  const reihenfolge1 = ["b1", "b2", "b3", ...LIGA1.slice(0, 13)]; // stark -> schwach
  const reihenfolge2 = [...LIGA2.slice(3), "a14", "a15", "a16"]; // a14..a16 sind am schwaechsten -> sollen trotzdem ganz oben stehen
  const rows = new Map<string, never>();
  reihenfolge1.forEach((teamId, i) => rows.set(teamId, { teamId, ppsTotal: 1000 - i * 10, marketValueTotal: 1000 - i * 10, rank: null } as never));
  reihenfolge2.forEach((teamId, i) => rows.set(teamId, { teamId, ppsTotal: 1000 - i * 10, marketValueTotal: 1000 - i * 10, rank: null } as never));
  return rows;
}

function stempelNeu() {
  const basis = stand(null);
  const vorjahr = vorjahrAnteileFuerSaisonwechsel(basis, "season-1");
  const plaetze = aufAbsteigerPlaetzeAusSaisonwechsel(basis, "season-1");
  return wirtschaftsRegelnFuerNeueSaison("season-2", vorjahr, plaetze);
}

afterEach(() => {
  delete process.env.OLY_ERWARTUNGSRANG_AUFSTEIGER;
});

describe("Erwartungsrang von Auf- und Absteigern", () => {
  it("der Saisonwechsel schreibt feste Plaetze: Aufsteiger 14/15/16 (Bester zuerst), Absteiger 1/2/3", () => {
    const p = aufAbsteigerPlaetzeAusSaisonwechsel(stand(null), "season-1");
    expect(p).toEqual({ b1: 14, b2: 15, b3: 16, a14: 1, a15: 2, a16: 3 });
    const s = stempelNeu();
    expect(s.aufAbsteiger).toBe("neu");
    expect(s.aufAbsteigerPlaetze).toEqual(p);
  });

  it("Vorstand (computeTeamExpectation): Aufsteiger unten, Absteiger oben, Gebliebene fuellen 4..13 bzw. 1..13 nach Staerke", () => {
    const gs = stand(stempelNeu());
    const rows = zeilen();
    const erw = (id: string) => computeTeamExpectation({ row: rows.get(id)!, rowsByTeamId: rows, identity: null, gameState: gs }).expectedRank;
    // Die staerksten Teams der Liga 1 sind die Aufsteiger und bekommen trotzdem 14/15/16
    expect([erw("b1"), erw("b2"), erw("b3")]).toEqual([14, 15, 16]);
    // Gebliebene a1..a13 belegen 1..13 in Staerke-Reihenfolge
    expect(LIGA1.slice(0, 13).map(erw)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    // Absteiger in Liga 2: die schwaechsten Teams stehen ganz oben
    expect([erw("a14"), erw("a15"), erw("a16")]).toEqual([1, 2, 3]);
    // Gebliebene der Liga 2 belegen 4..16
    expect(LIGA2.slice(3).map(erw)).toEqual(Array.from({ length: 13 }, (_, i) => i + 4));
  });

  it("V2-Zielrang und Vorstands-Schaetzung lesen dieselbe Rechenstelle", () => {
    const gs = stand(stempelNeu());
    const rows = zeilen();
    const ziel = (id: string) => getSportTargetV2({ identity: null, teamId: id, rowsByTeamId: rows, gameState: gs }).rank;
    // 3. Aufsteiger: Erwartung 16, Zielrang nie besser als Erwartung minus Dehnung, also sicher im unteren Drittel
    expect(ziel("b3")).toBeGreaterThanOrEqual(12);
    expect(ziel("a14")).toBeLessThanOrEqual(3);
    // schaetzeErwartungsRang (Kader-Marktwert): wie oben; der staerkste Kader der Liga 1 (b1) ist trotzdem Aufsteiger-Platz 14
    const gsMw = {
      ...gs,
      players: [...rows.keys()].map((id) => ({ id: `p-${id}`, marketValue: rows.get(id)!["marketValueTotal"] })),
      rosters: [...rows.keys()].map((id) => ({ id: `r-${id}`, teamId: id, playerId: `p-${id}` })),
    } as unknown as GameState;
    expect(schaetzeErwartungsRang(gsMw, "b1").rang).toBe(14);
    expect(schaetzeErwartungsRang(gsMw, "b3").rang).toBe(16);
    expect(schaetzeErwartungsRang(gsMw, "a14").rang).toBe(1);
    expect(schaetzeErwartungsRang(gsMw, "a1").rang).toBe(1 + 0);
  });

  it("Rueckweg OLY_ERWARTUNGSRANG_AUFSTEIGER=alt: kein Rahmen im Stempel, alte Mischung wie bisher", () => {
    process.env.OLY_ERWARTUNGSRANG_AUFSTEIGER = "alt";
    const s = stempelNeu();
    expect(s.aufAbsteiger).toBe("alt");
    expect(s.aufAbsteigerPlaetze).toBeUndefined();
    const gs = stand(s);
    expect(aufAbsteigerPlaetze(gs)).toBeNull();
    const rows = zeilen();
    const b1 = computeTeamExpectation({ row: rows.get("b1")!, rowsByTeamId: rows, identity: null, gameState: gs }).expectedRank;
    // Staerke-Rang 1, Vorjahr = Letzter (16): (1+16)/2 -> 9 statt 14 (der Fehler, den der Rahmen behebt)
    expect(b1).toBe(9);
  });

  it("ohne Plaetze im Stempel (laufender Alt-Spielstand) bleibt die Saison beim alten Weg", () => {
    const alt = { ...stempelNeu(), aufAbsteigerPlaetze: undefined, aufAbsteiger: undefined };
    expect(aufAbsteigerPlaetze(stand(alt))).toBeNull();
  });

  it("Rahmen: Summe je Liga bleibt n(n+1)/2 (Liga-Wert-Anker des Sponsor-Topfs unberuehrt), Gleichstaende teilen sich ihre Plaetze", () => {
    const roh: Record<string, number> = {};
    NEU1.forEach((id, i) => (roh[id] = i < 8 ? 5 : i + 1)); // viele Gleichstaende
    const r = wendeAufAbsteigerRahmenAn({ b1: 14, b2: 15, b3: 16 }, roh)!;
    expect(Object.values(r).reduce((a, b) => a + b, 0)).toBeCloseTo(136, 9);
    expect(r["b1"]).toBe(14);
    // Gleichstand (8 Teams mit Roh 5 unter den Gebliebenen, aber b1..b3 sind fest) teilt Plaetze: kein Team ausserhalb 1..13 unter den Gebliebenen
    for (const id of NEU1.slice(0, 13)) expect(r[id]).toBeLessThanOrEqual(13);
  });

  it("unpassende Plaetze (doppelt, ausserhalb) lassen den alten Weg gelten", () => {
    expect(wendeAufAbsteigerRahmenAn({ b1: 14, b2: 14 }, { b1: 1, b2: 2, c: 3 })).toBeNull();
    expect(wendeAufAbsteigerRahmenAn({ b1: 99 }, { b1: 1, c: 3 })).toBeNull();
    expect(wendeAufAbsteigerRahmenAn({ x: 1 }, { b1: 1, c: 3 })).toBeNull();
  });
});
