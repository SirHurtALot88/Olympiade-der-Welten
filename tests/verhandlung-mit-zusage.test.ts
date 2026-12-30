/** Probelauf 30.12.: Das Verhandlungsfenster rechnete ohne die offene Zusage (Gehaltsbalken, Kader, Rahmen). */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { teamGehaelterJeSaison } from "@/lib/market/gehaltsvorschau";
import { zugesagteZugaenge } from "@/lib/market/kauf-zusage";
import { baueKaderBlick } from "@/lib/market/verhandlung-ueberblick";

const TEAM = "A-A";
const basis = createFreshSeasonOneGameState();
const [zugesagt, verhandelt] = basis.players;
const mitZusage = {
  ...basis,
  seasonState: {
    ...basis.seasonState,
    kaufVormerkungen: [{ id: "v1", teamId: TEAM, playerId: zugesagt!.id, seasonId: basis.season.id, reserviert: 0, zusage: { abloese: 5, gehalt: 7, jahresGehaelter: [7, 7] } }],
  },
} as unknown as GameState;
const summe = (betraege: number[]) => betraege.reduce((a, b) => a + b, 0);

describe("Verhandlung mit offener Zusage", () => {
  it("die Gehaltsbalken enthalten die Zusage", () => {
    const vorher = teamGehaelterJeSaison(basis, TEAM, verhandelt!.id);
    const nachher = teamGehaelterJeSaison(mitZusage, TEAM, verhandelt!.id);
    expect(summe(nachher.betraege)).toBeCloseTo(summe(vorher.betraege) + 14, 5);
  });

  it("der Kader danach zählt den Zugesagten mit", () => {
    const vor = baueKaderBlick(basis, TEAM, verhandelt!.id, [], 0);
    expect(baueKaderBlick(mitZusage, TEAM, verhandelt!.id, [], 0).kaderGroesse).toBe(vor.kaderGroesse + 1);
  });

  it("über den, mit dem gerade verhandelt wird, zählt nichts doppelt", () => {
    expect(zugesagteZugaenge(mitZusage, TEAM, zugesagt!.id)).toEqual([]);
  });
});
