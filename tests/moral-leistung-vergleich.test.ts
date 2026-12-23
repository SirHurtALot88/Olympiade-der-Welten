import { describe, expect, it, vi } from "vitest";

const karte = new Map<string, { appearances: number; averageContribution: number; seasonId: string }>();
vi.mock("@/lib/foundation/player-season-performance", () => ({ getCachedPlayerSeasonPerformanceMap: () => karte }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertUeberschreibung: () => null }));

import { leistungsStufeFuer } from "@/lib/morale/leistung-vergleich";

function zustand(regel: "alt" | "neu") {
  return {
    season: { id: "season-1" },
    players: [...karte.keys()].map((id) => ({ id, marketValue: id.startsWith("teuer") ? 40 : 10, displayMarketValue: null })),
    seasonState: { seasonId: "season-1", moralLeistung: { seasonId: "season-1", wechsel: [{ ab: null, format: regel }] } },
  } as never;
}
const spieler = (id: string, pp: number, einsaetze = 4) => karte.set(id, { appearances: einsaetze, averageContribution: pp, seasonId: "season-1" });

// Zwei Marktwert-Klassen: billig liefert um 1,0, teuer um 3,0.
for (let i = 0; i < 6; i++) spieler(`billig-${i}`, 1);
for (let i = 0; i < 6; i++) spieler(`teuer-${i}`, 3);
spieler("elite", 2);
spieler("gut", 1.5);
spieler("schwach", 0.4);
spieler("teuer-schwach", 1.4);
spieler("kaum", 0.1, 2);

describe("Leistungsstufe fuer die Moral", () => {
  it("neu: gemessen an der eigenen Marktwert-Klasse", () => {
    const gs = zustand("neu");
    expect(leistungsStufeFuer(gs, "billig-0")).toBe("normal");
    expect(leistungsStufeFuer(gs, "elite")).toBe("elite");
    expect(leistungsStufeFuer(gs, "gut")).toBe("gut");
    expect(leistungsStufeFuer(gs, "schwach")).toBe("schwach");
    expect(leistungsStufeFuer(gs, "teuer-schwach")).toBe("schwach");
    expect(leistungsStufeFuer(gs, "kaum")).toBeNull();
  });

  it("alt: feste Zahlen wie bisher", () => {
    expect(leistungsStufeFuer(zustand("alt"), "teuer-0")).toBe("schwach");
  });
});
