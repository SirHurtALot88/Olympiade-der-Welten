import { describe, expect, it, vi } from "vitest";

const buche = vi.fn((gameState: unknown, _auftrag: { mindestPreis?: number }) => ({ ok: true, gameState }));
const spanne = { preisMin: 26.7, preisMax: 29.7 };
vi.mock("@/lib/market/spielervermittler", () => ({
  vermittlerAktiv: () => true,
  vermittlerAngebotFuer: () => spanne,
  // Verkaufswert im letzten Vertragsjahr: rund 75 % des Marktwerts, hier 30 C bei 40 C Marktwert.
  vermittlerVerkaufswert: () => 30,
  bucheVermittler: (g: unknown, a: { mindestPreis?: number }) => buche(g, a),
}));

import { pruefeVerkaufStattAuslaufen } from "@/lib/contracts/vertrags-mitte";
import { stempleKaderErsatzNeuesSpiel } from "@/lib/resolve/kader-ersatz";

/** Verschuldeter KI-Klub, 13 Spieler, Spieler "a" mit 40 C Marktwert. */
const stand = stempleKaderErsatzNeuesSpiel({
  scenarioMeta: { gameMode: "battle" },
  season: { id: "season-1", matchdayIds: ["md-1"] },
  matchdayState: { matchdayId: "md-1" },
  seasonState: { seasonId: "season-1", matchdayResults: [], loans: [{ borrowerTeamId: "T", status: "active", principalOutstanding: 50 }] },
  teams: [{ teamId: "T", cash: 5, humanControlled: false }],
  players: [{ id: "a", marketValue: 40 }],
  rosters: Array.from({ length: 13 }, (_, i) => ({ id: `r${i}`, teamId: "T", playerId: i === 0 ? "a" : `p${i}`, contractLength: 1, salary: 2 })),
} as never) as never;
const fall = { teamId: "T", playerId: "a", rang: 8, grund: "cash_gate", willVerlaengern: false, neuesGehalt: 3 };

describe("kader-ersatz: Notverkauf", () => {
  it("die ganze Spanne unter 75 % des Marktwerts ist keine Absage: 75 % des Verkaufswerts gehen als Mindestpreis in den Auftrag", () => {
    expect(spanne.preisMax).toBeLessThan(40 * 0.75);
    expect(pruefeVerkaufStattAuslaufen(stand, fall, [], new Set()).verkaufen).toBe(true);
    expect(buche.mock.calls[0]![1].mindestPreis).toBe(22.5);
  });
});
