import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { baueScoutKaderKontext, scoutKaderWirkung } from "@/lib/scouting/scout-kaderwirkung";
import { scoutLigaSpieler } from "@/lib/scouting/scout-auftraege-ansicht";

const TEAM = "M-M";
const ANDERES = "K-1";
const DISZ = ["d-a", "d-b"];

function spieler(id: string, a: number, b: number): Player {
  return {
    id, name: id, rating: a, marketValue: 10, salaryDemand: 2, className: "Krieger", race: "Mensch",
    coreStats: { pow: a, spe: a, men: a, soc: a }, disciplineRatings: { "d-a": a, "d-b": b },
  } as unknown as Player;
}

function spielstand(): GameState {
  const eigene = [60, 55, 50, 45, 40, 35].map((w, i) => spieler(`e-${i}`, w, 30));
  const fremde = [58, 52, 48, 44, 38, 30].map((w, i) => spieler(`f-${i}`, w, 30));
  const kandidat = spieler("kand", 56, 75);
  const andere = [70, 65, 60, 55, 50, 45].map((w, i) => spieler(`k-${i}`, w, 20));
  const alle = [...eigene, ...fremde, ...andere, kandidat];
  return {
    season: { id: "season-1" },
    seasonState: { leagueByTeamId: { [TEAM]: "liga1", [ANDERES]: "liga1", "Z-9": "liga2" }, playerAvailabilityState: [] },
    teams: [TEAM, ANDERES, "Z-9"].map((teamId) => ({ teamId })),
    disciplines: DISZ.map((id) => ({ id, name: id === "d-a" ? "Alpha" : "Beta" })),
    players: [...alle, spieler("fern", 99, 99)],
    rosters: [
      ...eigene.map((p) => ({ teamId: TEAM, playerId: p.id })),
      ...fremde.map((p) => ({ teamId: ANDERES, playerId: p.id })),
      ...andere.map((p) => ({ teamId: "Z-9", playerId: p.id })),
      { teamId: "Z-9", playerId: "fern" },
    ],
  } as unknown as GameState;
}

describe("Scouting-Aufträge: Wirkung auf deinen Kader je Disziplin", () => {
  it("rechnet jede Disziplin, mit genauem Wert genau und mit Nebel als Spanne", () => {
    const gs = spielstand();
    const kontext = baueScoutKaderKontext(gs, TEAM);
    const kand = gs.players.find((p) => p.id === "kand")!;
    const genau = scoutKaderWirkung(kontext, kand, 5, false);
    expect(genau.map((z) => z.name)).toEqual(["Alpha", "Beta"]);
    const beta = genau.find((z) => z.disziplinId === "d-b")!;
    // 75 schlägt alle eigenen (30): Platz 1 im Kader, Ligarang steigt
    expect(beta.kaderBest).toBe(1);
    expect(beta.kaderSchlecht).toBe(1);
    expect(beta.liga.nachherBest).toBeLessThanOrEqual(beta.liga.vorher);
    expect(beta.gewinn).toBe(beta.liga.vorher - beta.liga.nachherBest);
    const alpha = genau.find((z) => z.disziplinId === "d-a")!;
    expect(alpha.kaderBest).toBe(2); // 56 liegt zwischen 60 und 55
    const nebel = scoutKaderWirkung(kontext, kand, 0, false);
    const alphaNebel = nebel.find((z) => z.disziplinId === "d-a")!;
    expect(alphaNebel.bereich).toEqual({ von: 50, bis: 59, exakt: false });
    expect(alphaNebel.kaderBest).toBeLessThanOrEqual(alphaNebel.kaderSchlecht);
    expect(alphaNebel.kaderBest).toBe(2);
    expect(alphaNebel.kaderSchlecht).toBe(3);
    expect(alphaNebel.liga.nachherBest).toBeLessThanOrEqual(alphaNebel.liga.nachherSchlecht);
  });

  it("zählt nur die eigene Liga und lässt den Nebel mit Nebel-aus verschwinden", () => {
    const gs = spielstand();
    expect(scoutLigaSpieler(gs, TEAM).map((p) => p.id)).not.toContain("fern");
    const kontext = baueScoutKaderKontext(gs, TEAM);
    expect(Object.keys(kontext.vorbereitung.staerken).sort()).toEqual([ANDERES, TEAM].sort());
    const kand = gs.players.find((p) => p.id === "kand")!;
    const aus = scoutKaderWirkung(kontext, kand, 0, true).find((z) => z.disziplinId === "d-a")!;
    expect(aus.bereich.exakt).toBe(true);
    expect(aus.kaderBest).toBe(aus.kaderSchlecht);
  });
});
