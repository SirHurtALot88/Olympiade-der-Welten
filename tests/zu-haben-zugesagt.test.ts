/** Probelauf 30.12.: „Der große Markt“ führte einen schon zugesagten Spieler weiter unter „Zu haben“ und zählte ihn nicht im Kader. */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { zuHabenLage, zuHabenVorauswahl } from "@/lib/market/zu-haben-eintraege";

const TEAM = "A-A";
const basis = createFreshSeasonOneGameState();
const spieler = basis.players[0]!;
const mitZusage = {
  ...basis,
  seasonState: {
    ...basis.seasonState,
    kaufVormerkungen: [{ id: "v1", teamId: TEAM, playerId: spieler.id, seasonId: basis.season.id, reserviert: 5, zusage: { abloese: 5, gehalt: 1, jahresGehaelter: [1] } }],
  },
} as unknown as GameState;
const item = { playerId: spieler.id, name: spieler.name, transferliste: { quelle: "ki", schnaeppchen: 1, richtpreis: 1, nimmtAb: 1, teamId: "B-B" } } as never;

describe("Zu haben nach einer Zusage", () => {
  it("der zugesagte Spieler steht nicht mehr da", () => {
    expect(zuHabenVorauswahl(mitZusage, TEAM, [item], zuHabenLage(mitZusage, TEAM))).toEqual([]);
  });

  it("sein Kaderplatz ist belegt", () => {
    expect(zuHabenLage(mitZusage, TEAM).platz).toBe(zuHabenLage(basis, TEAM).platz - 1);
  });
});
