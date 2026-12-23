import { describe, expect, it, vi } from "vitest";

const karte = new Map<string, { appearances: number; averageContribution: number; seasonId: string }>();
vi.mock("@/lib/foundation/player-season-performance", () => ({ getCachedPlayerSeasonPerformanceMap: () => karte }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertUeberschreibung: () => null }));

import { GRUND_SCHWACH, GRUND_STARK, GRUND_UNTER_ERWARTUNG, verkaufsGruendeFuerAnzeige, verkaufsLeistungFuer } from "@/lib/ai/verkaufs-leistung";

function zustand(regel: "alt" | "neu") {
  return {
    season: { id: "season-1" },
    players: [...karte.keys()].map((id) => ({ id, marketValue: 10, displayMarketValue: null })),
    seasonState: { seasonId: "season-1", kiVerkaufLeistung: { seasonId: "season-1", wechsel: [{ ab: null, format: regel }] } },
  } as never;
}
const spieler = (id: string, pp: number, einsaetze = 4) => karte.set(id, { appearances: einsaetze, averageContribution: pp, seasonId: "season-1" });

for (let i = 0; i < 6; i++) spieler(`mitte-${i}`, 1);
spieler("stark", 1.6);
spieler("schwach", 0.4);
spieler("kaum", 0.1, 2);

describe("Leistungsurteil der Verkaufsbewertung", () => {
  it("neu: gemessen am Liga-Median der Marktwert-Klasse", () => {
    const gs = zustand("neu");
    expect(verkaufsLeistungFuer(gs, "mitte-0", 1)).toEqual({ tief: 0.5, hoch: 0.5, unterErwartung: false, schwach: false, stark: false });
    expect(verkaufsLeistungFuer(gs, "stark", 1.6).stark).toBe(true);
    expect(verkaufsLeistungFuer(gs, "schwach", 0.4)).toMatchObject({ schwach: true, unterErwartung: true });
    expect(verkaufsLeistungFuer(gs, "kaum", 0.1)).toEqual({ tief: 0, hoch: 0, unterErwartung: false, schwach: false, stark: false });
  });

  it("alt: feste Zahlen wie bisher", () => {
    expect(verkaufsLeistungFuer(zustand("alt"), "stark", 1.6)).toMatchObject({ schwach: true, unterErwartung: true, stark: false });
  });

  it("Anzeige richtet die Saetze auch im laufenden Spiel und laesst andere Gruende stehen", () => {
    const gs = zustand("alt");
    const alt = { dafuer: ["hohes Gehalt", GRUND_SCHWACH], dagegen: ["passt gut zum Teamprofil"] };
    expect(verkaufsGruendeFuerAnzeige(gs, "mitte-0", alt)).toEqual({ dafuer: ["hohes Gehalt"], dagegen: ["passt gut zum Teamprofil"] });
    expect(verkaufsGruendeFuerAnzeige(gs, "stark", alt).dagegen).toEqual(["passt gut zum Teamprofil", GRUND_STARK]);
    expect(verkaufsGruendeFuerAnzeige(gs, "schwach", { dafuer: [GRUND_UNTER_ERWARTUNG], dagegen: [] }).dafuer).toEqual([GRUND_UNTER_ERWARTUNG]);
    expect(verkaufsGruendeFuerAnzeige(gs, "kaum", alt).dafuer).toEqual(["hohes Gehalt"]);
  });
});
