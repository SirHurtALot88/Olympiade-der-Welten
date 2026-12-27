import { describe, expect, it } from "vitest";

import { berechneRangAmSaisonende, leereRangSaisonendeMerker } from "@/lib/training/rang-saisonende";

const A = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"];
const bogen = (wert: number) => Object.fromEntries(A.map((a) => [a, wert]));
const spieler = (id: string, wert: number) => ({ id, name: id, attributeSheetStats: bogen(wert), disciplineRatings: {} });

/** Ohne Spieltage im Fenster bleibt jeder, wie er ist: geprueft werden Rang, Ausschnitt und Zwischenspeicher. */
const stand = {
  season: { id: "s1", matchdayIds: [] },
  matchdayState: { matchdayId: null },
  seasonState: { seasonId: "s1", leagueByTeamId: { eins: "liga1", zwei: "liga1", drei: "liga2" } },
  teams: [],
  disciplines: [],
  players: [spieler("a", 60), spieler("b", 80), spieler("c", 90), spieler("frei", 99)],
  rosters: [
    { teamId: "eins", playerId: "a" },
    { teamId: "zwei", playerId: "b" },
    { teamId: "drei", playerId: "c" },
  ],
};

describe("Rang am Saisonende (Server, 25.12.)", () => {
  it("gibt nur das angefragte Team heraus und rechnet den Rang in dessen Liga", async () => {
    leereRangSaisonendeMerker();
    const ergebnis = await berechneRangAmSaisonende({ gameState: stand as never, teamId: "eins", saveKey: "t" });
    expect(Object.keys(ergebnis.spieler)).toEqual(["a"]);
    expect(ergebnis.ligaGroesse).toBe(2);
    expect(ergebnis.spieler.a!.tennis!.rang).toBe(2);
    expect(JSON.stringify(ergebnis)).not.toMatch(/trainingsZiel|attributeSheetStats/);
  });
});
