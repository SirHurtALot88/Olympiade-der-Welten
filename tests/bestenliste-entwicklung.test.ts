import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueEntwicklungsRangliste, entwicklungsListen, projiziereSaisonZuwachs } from "@/lib/foundation/bestenlisten/entwicklung-modell";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

const bogen = (wert: number) => Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, wert]));

/** Spieler mit Startwert 50 und heutigem Wert 50 + plus auf allen zwölf Attributen; `plus: null` = ohne Startwert. */
function stand(liste: Array<{ id: string; team: string; plus: number | null }>): GameState {
  return {
    season: { id: "season-1" },
    seasonState: { leagueByTeamId: { a: "liga1", b: "liga2" } },
    rosters: liste.map((s) => ({ playerId: s.id, teamId: s.team })),
    players: liste.map((s) => ({
      id: s.id,
      name: s.id,
      className: "Tank",
      attributeSheetStats: bogen(50 + (s.plus ?? 0)),
      seasonTrainingAccumulator: s.plus == null ? { seasonId: "season-1" } : { seasonId: "season-1", startAttribute: bogen(50) },
    })),
  } as unknown as GameState;
}

const feld = [
  { id: "oben", team: "a", plus: 3 },
  { id: "mitte", team: "b", plus: 1 },
  { id: "unten", team: "a", plus: -4 },
  { id: "ohne-start", team: "a", plus: null },
  { id: "ausland", team: "x", plus: 9 },
];

describe("Bestenliste Entwicklung", () => {
  it("wertet Kaderspieler beider Ligen mit Startwert, Summe und Schnitt je Attribut", () => {
    const listen = entwicklungsListen(baueEntwicklungsRangliste(stand(feld)), null);
    expect(listen.gewertet).toBe(3);
    expect(listen.auf.map((z) => [z.playerId, z.rang, z.summe, z.schnitt])[0]).toEqual(["oben", 1, 36, 3]);
    expect(listen.ab.map((z) => [z.playerId, z.rang])[0]).toEqual(["unten", 3]);
  });

  it("zählt die Plätze innerhalb der gewählten Liga", () => {
    const listen = entwicklungsListen(baueEntwicklungsRangliste(stand(feld)), 2);
    expect(listen.auf.map((z) => [z.playerId, z.rang])).toEqual([["mitte", 1]]);
  });

  it("kommt ohne fremde Attributbögen aus, wenn der Server die Summen mitschickt", () => {
    const voll = stand(feld);
    const kompakt = {
      ...voll,
      players: voll.players.map((p) => ({ ...p, attributeSheetStats: undefined })),
      seasonState: { ...voll.seasonState, foundationSaisonZuwachs: projiziereSaisonZuwachs(voll) },
    } as GameState;
    expect(baueEntwicklungsRangliste(kompakt)).toEqual(baueEntwicklungsRangliste(voll));
    const neueSaison = { ...kompakt, season: { ...kompakt.season, id: "season-2" } } as GameState;
    expect(baueEntwicklungsRangliste(neueSaison)).toEqual([]);
  });
});
