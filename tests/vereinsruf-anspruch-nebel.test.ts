import { describe, expect, it } from "vitest";
import { anspruchAnzeigeFuer, mwPerzentil, vereinsRufFuer, vereinsRufTabelle } from "@/lib/market/vereinsruf";

function spieler(id: string, marketValue: number) {
  return { id, name: id, marketValue, displayMarketValue: marketValue, traitsPositive: [], traitsNegative: [], race: "Human", alignment: "Neutral", subclasses: [], disciplineRatings: {} };
}

function spielstand() {
  const players = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((mw, i) => spieler(`p${i}`, mw));
  return {
    players,
    teams: [
      { teamId: "A", name: "Alpha" },
      { teamId: "B", name: "Beta" },
    ],
    rosters: [{ teamId: "A", playerId: "p9" }],
    disciplines: [],
    season: { id: "season-2", matchdayIds: ["md-1"] },
    matchdayState: { matchdayId: "md-1", status: "open" },
    seasonState: { leagueByTeamId: { A: "liga1", B: "liga2" }, seasonSnapshots: [], foundationSeasonHistory: [] },
  } as never;
}

describe("Vereinsruf je Stand einmal", () => {
  it("Liga-Teil stimmt, zweite Abfrage liefert dieselbe Tabelle", () => {
    const gs = spielstand();
    const a = vereinsRufFuer(gs, "A")!;
    const b = vereinsRufFuer(gs, "B")!;
    expect(a.teile[0]).toMatchObject({ key: "liga", wert: 20 });
    expect(b.teile[0]).toMatchObject({ key: "liga", wert: 0 });
    expect(a.wert).toBeGreaterThan(b.wert);
    expect(a.rang).toBe(1);
    expect(vereinsRufTabelle(gs)).toBe(vereinsRufTabelle(gs));
  });

  it("ohne abgeschlossene Saison sind Platz und Titel neutral bzw. null", () => {
    const a = vereinsRufFuer(spielstand(), "A")!;
    expect(a.teile.find((t) => t.key === "platz")!.wert).toBe(15);
    expect(a.teile.find((t) => t.key === "titel")!.wert).toBe(0);
  });

  it("neuer Spielstand-Stand mit anderem Kader rechnet neu", () => {
    const gs = spielstand() as unknown as { rosters: Array<{ teamId: string; playerId: string }> };
    const vorher = vereinsRufTabelle(gs as never);
    const anders = { ...gs, rosters: [...gs.rosters, { teamId: "B", playerId: "p8" }] } as never;
    expect(vereinsRufTabelle(anders)).not.toBe(vorher);
  });
});

describe("Anspruch: Nebel nach Scouting-Wissen", () => {
  const gs = spielstand();
  const star = (gs as unknown as { players: Array<ReturnType<typeof spieler>> }).players[9]!;
  const eingabe = { betrachterTeamId: "A", fit: 5 };

  it("Perzentil: der Beste liegt bei 100, der Schlechteste bei 0", () => {
    expect(mwPerzentil(gs, 90)).toBe(100);
    expect(mwPerzentil(gs, 5)).toBe(0);
  });

  it("Wissen 0: nichts, weder Zahl noch Wort noch Hover", () => {
    const a = anspruchAnzeigeFuer(gs, star as never, { ...eingabe, wissen: 0 });
    expect(a).toMatchObject({ anspruch: null, wort: null, passung: null, hover: [] });
  });

  it("Wissen 1: nur ein Wort, keine Zahl, keine Passung", () => {
    const a = anspruchAnzeigeFuer(gs, star as never, { ...eingabe, wissen: 1 });
    expect(a.anspruch).toBeNull();
    expect(a.wort).toBe("sehr hoch");
    expect(a.passung).toBeNull();
    expect(JSON.stringify(a.hover)).not.toMatch(/\d/);
  });

  it("Wissen 2: Wort und Passung, aber nie die Zahl des Anspruchs", () => {
    const a = anspruchAnzeigeFuer(gs, star as never, { ...eingabe, wissen: 2 });
    expect(a.anspruch).toBeNull();
    expect(a.passung).not.toBeNull();
    expect(a.hover.some((z) => z.name === "Anspruch" && z.wert === "sehr hoch")).toBe(true);
    expect(a.hover.some((z) => z.name === "Marktwert-Perzentil" || z.name === "Ehrgeiz" || z.name === "Anspruch nach Fit")).toBe(false);
    // Die Luecke zwischen Ruf und Anspruch ist nur ein Wort: als Zahl liesse sich der Anspruch aus Ruf und Fit zurueckrechnen.
    const luecke = a.hover.find((z) => z.name === "Ruf reicht" || z.name === "Ruf zu klein");
    expect(luecke?.wert).toMatch(/^(knapp|klar|deutlich)$/);
  });

  it("Wissen 3 (eigener Spieler): Zahl, Perzentil und Ehrgeiz im Hover", () => {
    const a = anspruchAnzeigeFuer(gs, star as never, { ...eingabe, wissen: 3 });
    expect(a.anspruch).toBeGreaterThanOrEqual(90);
    expect(a.hover.map((z) => z.name)).toEqual(expect.arrayContaining(["Marktwert-Perzentil", "Ehrgeiz", "Anspruch", "Anspruch nach Fit"]));
    expect(a.hover.find((z) => z.name === "Ruf reicht" || z.name === "Ruf zu klein")?.wert).toMatch(/\d/);
  });

  it("zu kleines Team: Star gegen Beta (Liga 2) passt nicht, ohne Betrachter-Team gibt es keine Passung", () => {
    expect(anspruchAnzeigeFuer(gs, star as never, { wissen: 2, betrachterTeamId: "B", fit: 0 }).passung?.passt).toBe(false);
    expect(anspruchAnzeigeFuer(gs, star as never, { wissen: 2, betrachterTeamId: null, fit: 0 }).passung).toBeNull();
  });
});
