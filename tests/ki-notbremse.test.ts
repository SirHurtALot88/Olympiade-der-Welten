import { describe, expect, it } from "vitest";
import { listenWuensche } from "@/lib/market/ki-markt-liste";
import { winterLaeuftSchlecht } from "@/lib/market/ki-notbremse";

const tage = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
function stand(tag: number, platzTeuer: number) {
  return {
    season: { id: "season-1", matchdayIds: tage },
    matchdayState: { matchdayId: `md-${tag}` },
    teams: ["teuer", "a", "b", "c", "d", "e"].map((teamId) => ({ teamId })),
    rosters: ["teuer", "a", "b", "c", "d", "e"].map((teamId, i) => ({ id: teamId, teamId, playerId: teamId, salary: 100 - i })),
    seasonState: { standings: { teuer: { rank: platzTeuer } }, leagueByTeamId: {} },
  } as never;
}

describe("Notbremse: wann es im Winter schlecht laeuft", () => {
  it("teuerstes Gehalt, aber Platz 5: ja, nur rund um die Saisonmitte", () => {
    expect(winterLaeuftSchlecht(stand(8, 5), "teuer")).toBe(true);
    expect(winterLaeuftSchlecht(stand(3, 5), "teuer")).toBe(false);
    expect(winterLaeuftSchlecht(stand(15, 5), "teuer")).toBe(false);
  });
  it("Platz passt zum Gehalt: nein", () => {
    expect(winterLaeuftSchlecht(stand(8, 4), "teuer")).toBe(false);
  });
  it("die uebrigen Listengruende bleiben unberuehrt", () => {
    expect(listenWuensche({ kasse: 100, wunschKader: 0, lust: 1, ueblichesGehaltJeMw: 0, luecke: false, wunschspielerImBlick: false, spieler: [] })).toEqual([]);
  });
});
