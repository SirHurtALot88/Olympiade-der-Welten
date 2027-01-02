import { describe, expect, it } from "vitest";

import { baueStartLeiste } from "@/app/foundation/start-kalender/start-leiste-inhalt";
import { baueDeinTeam } from "@/lib/foundation/start-kalender/dein-team";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { WasAnstehtEintrag } from "@/lib/foundation/was-ansteht";

const eintrag = (id: WasAnstehtEintrag["id"], rot: boolean, mehr: Partial<WasAnstehtEintrag> = {}): WasAnstehtEintrag => ({
  id,
  titel: id,
  text: "x",
  rot,
  ziel: { art: "ansicht", ansicht: "teams" },
  ...mehr,
});

const leiste = (wasAnsteht: WasAnstehtEintrag[]) =>
  baueStartLeiste({ karten: [], wasAnsteht, spielerBild: () => ({ src: null, kuerzel: "?" }), onKarte: () => {}, onZiel: () => {}, onMehr: () => {} });

describe("Obere Zeile der Startseite", () => {
  it("rot steht vorn, mehr als fünf werden zusammengefasst", () => {
    const k = leiste([eintrag("vertraege", false), eintrag("geld", false), eintrag("post", true), eintrag("angebote", false), eintrag("ansprache", false), eintrag("verletzte", false, { playerIds: ["a", "b", "c"] })]);
    expect(k.map((x) => x.id)).toEqual(["post", "vertraege", "geld", "angebote", "mehr"]);
    expect(k.at(-1)!.titel).toBe("2 weitere");
  });

  it("nennt die Zahl der Verletzten", () => {
    expect(leiste([eintrag("verletzte", false, { playerIds: ["a", "b", "c"] })])[0]!.titel).toBe("3 verletzt");
  });
});

describe("Dein Team", () => {
  it("zeigt vor dem ersten Spieltag nur, wer in der Krise ist, mit dem schwersten Grund", () => {
    const gs = {
      season: { id: "season-1", matchdayIds: ["m1"] },
      players: [
        { id: "a", name: "Anna" },
        { id: "b", name: "Bert" },
      ],
      rosters: [
        { teamId: "t", playerId: "a" },
        { teamId: "t", playerId: "b" },
      ],
      disciplines: [],
      teams: [],
      playerFormState: [{ playerId: "a", form: 30 }],
      playerMoraleState: [{ playerId: "a", morale: 10 }],
      seasonState: { matchdayResults: [] },
    } as unknown as GameState;
    const team = baueDeinTeam(gs, "t");
    expect(team.spieltag).toBeNull();
    expect(team.stark).toEqual([]);
    expect(team.krise).toEqual([{ playerId: "a", name: "Anna", klasse: "krise", pp: null, grund: { art: "moral", wert: 10 } }]);
  });
});
