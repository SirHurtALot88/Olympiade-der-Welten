import { describe, expect, it } from "vitest";
import { besteFuerTeams, besteJeDisziplinUndLiga, kandidatenLaufendeSaison, type DisziplinBesterEintrag } from "@/lib/season/saisonstand-disziplin-beste";

const e = (disciplineId: string, playerId: string, teamId: string, pp: number): DisziplinBesterEintrag => ({
  disciplineId,
  disciplineName: disciplineId.toUpperCase(),
  playerId,
  playerName: playerId,
  teamId,
  teamCode: teamId,
  appearances: 2,
  totalContribution: pp,
});
const ligaVon = (t: string) => (t.startsWith("a") ? "liga1" : "liga2");

describe("Disziplin-Beste mit Liga-Filter", () => {
  const kandidaten = [e("x", "p1", "a1", 9), e("x", "p2", "b1", 12), e("x", "p3", "b2", 7), e("y", "p4", "a2", 5)];

  it("hält je Disziplin den Besten insgesamt und den Besten jeder Liga", () => {
    const liste = besteJeDisziplinUndLiga(kandidaten, ligaVon);
    expect(liste.filter((z) => z.disciplineId === "x").map((z) => z.playerId).sort()).toEqual(["p1", "p2"]);
    expect(liste.filter((z) => z.disciplineId === "y").map((z) => z.playerId)).toEqual(["p4"]);
  });

  it("wählt je Liga aus statt einen Spieler der anderen Liga zu zeigen", () => {
    const liste = besteJeDisziplinUndLiga(kandidaten, ligaVon);
    expect(besteFuerTeams(liste, new Set(["a1", "a2"])).map((z) => z.playerId)).toEqual(["p1", "p4"]);
    expect(besteFuerTeams(liste, new Set(["b1", "b2"])).map((z) => z.playerId)).toEqual(["p2"]);
    expect(besteFuerTeams(liste, null).map((z) => z.playerId)).toEqual(["p2", "p4"]);
  });

  it("laufende Saison: nur gewertete Spieltage, PP aus der Kontenführung", () => {
    const gs = {
      players: [{ id: "p1", name: "Eins" }],
      teams: [{ teamId: "a1", shortCode: "AA" }],
      disciplines: [{ id: "x", name: "Xtrem" }],
      seasonState: {
        matchdayResults: [
          { id: "m1", seasonId: "s1", status: "preview_applied" },
          { id: "m2", seasonId: "s1", status: "preview" },
        ],
        playerDisciplinePerformances: [
          { matchdayResultId: "m1", playerId: "p1", teamId: "a1", disciplineId: "x" },
          { matchdayResultId: "m2", playerId: "p1", teamId: "a1", disciplineId: "x" },
        ],
      },
    } as never;
    const liste = kandidatenLaufendeSaison(gs, "s1", new Map([["p1", { x: 4.5 }]]));
    expect(liste).toEqual([
      { disciplineId: "x", disciplineName: "Xtrem", playerId: "p1", playerName: "Eins", teamId: "a1", teamCode: "AA", appearances: 1, totalContribution: 4.5 },
    ]);
  });
});
