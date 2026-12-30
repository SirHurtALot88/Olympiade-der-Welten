import { describe, expect, it, vi } from "vitest";

// Alter direkt vom Spieler, damit der Test keinen Lebenslauf bauen muss.
vi.mock("@/lib/alter/lebenslauf", () => ({
  alterVonSpieler: (gs: { players: Array<{ id: string; age?: number }> }, id: string) => gs.players.find((p) => p.id === id)?.age ?? 25,
  volkWerteFuer: () => ({ start: 0 }),
}));
import { ersatzGeldSicher, fuehreKaderWertBuch, inVerkaufsNot, kaderSparkurs, kiNotAusland, verkaufStattVerlaengern } from "@/lib/contracts/kader-ersatz";
import { waehleStaffelLaufzeit, laufzeitBand } from "@/lib/contracts/laufzeit-plan";
import { stempleKaderErsatzNeuesSpiel } from "@/lib/resolve/kader-ersatz";

function stand(saison: string, kasse: number) {
  return stempleKaderErsatzNeuesSpiel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, matchdayIds: ["md-1"] },
    seasonState: { seasonId: saison, matchdayResults: [] },
    teams: [{ teamId: "T", cash: kasse, humanControlled: false }],
    players: [{ id: "a", marketValue: 40 }],
    rosters: [{ teamId: "T", playerId: "a", contractLength: 2 }],
  } as never) as never;
}

describe("kader-ersatz: Kern", () => {
  it("Vorstand bremst nach mehr als 20 % Wertsturz, sonst nicht", () => {
    const eins = fuehreKaderWertBuch(stand("season-1", 60));
    expect(kaderSparkurs(eins, "T")).toBe(false);
    const gefallen = fuehreKaderWertBuch({ ...(stand("season-2", 10) as object), seasonState: { ...(stand("season-2", 10) as never as { seasonState: object }).seasonState, kaderWertBuch: (eins as never as { seasonState: { kaderWertBuch: object } }).seasonState.kaderWertBuch } } as never);
    expect(kaderSparkurs(gefallen, "T")).toBe(true);
    expect(fuehreKaderWertBuch(gefallen)).toBe(gefallen);
  });

  it("junger Spieler wird nie zum Verkauf statt Verlängern", () => {
    expect(verkaufStattVerlaengern(stand("season-1", 500), "T", "a", 1)).toBe(false);
  });

  it("Staffelung weicht einem vollen Wert-Jahr aus, ohne Wert-Angabe unverändert", () => {
    const band = laufzeitBand({ alter: 26, rang: 1 });
    expect(waehleStaffelLaufzeit(band, new Map())).toBe(4);
    const wert = { jeEnde: new Map([[4, 80]]), spieler: 30, gesamt: 200 };
    expect(waehleStaffelLaufzeit({ ...band, wert }, new Map())).toBe(5);
  });

  it("höchstens zwei Verkäufe je Klub, und nicht zweimal mit demselben Geld", () => {
    const stars = (kasse: number, merker: string[], kredit = 0) => {
      const basis = stand("season-1", kasse) as never as { seasonState: object };
      return {
        ...basis,
        season: { id: "season-1", matchdayIds: ["md-1"] },
        players: ["a", "b", "c"].map((id) => ({ id, marketValue: 40, age: 40 })),
        rosters: ["a", "b", "c"].map((playerId) => ({ teamId: "T", playerId, contractLength: 1 })),
        seasonState: {
          ...basis.seasonState,
          loans: kredit ? [{ borrowerTeamId: "T", status: "active", principalOutstanding: kredit }] : [],
          vertragsMitteAbgabe: { seasonId: "season-1", liste: merker.map((playerId) => ({ teamId: "T", playerId, rang: 1, grund: "kader_ersatz" })) },
        },
      } as never;
    };
    expect(verkaufStattVerlaengern(stars(500, []), "T", "c", 3)).toBe(true);
    expect(verkaufStattVerlaengern(stars(500, ["a"]), "T", "c", 3)).toBe(true);
    expect(verkaufStattVerlaengern(stars(500, ["a", "b"]), "T", "c", 3)).toBe(false);
    // Kasse 30 reicht für einen Ersatz (20), nicht für zwei; geliehenes Geld zählt nicht.
    expect(verkaufStattVerlaengern(stars(30, []), "T", "c", 3)).toBe(true);
    expect(verkaufStattVerlaengern(stars(30, ["a"]), "T", "c", 3)).toBe(false);
    expect(verkaufStattVerlaengern(stars(30, [], 20), "T", "c", 3)).toBe(false);
    expect(ersatzGeldSicher(stars(30, []), "T", "c", 10, ["a"])).toBe(true);
  });

  it("Verkaufsnot: Schulden oder keine eigene Kasse, sonst nicht", () => {
    const mit = (kasse: number, kredit: number) => {
      const basis = stand("season-1", kasse) as never as { seasonState: object };
      return { ...basis, seasonState: { ...basis.seasonState, loans: kredit ? [{ borrowerTeamId: "T", status: "active", principalOutstanding: kredit }] : [] } } as never;
    };
    expect(inVerkaufsNot(mit(50, 0), "T")).toBe(false);
    expect(inVerkaufsNot(mit(0, 0), "T")).toBe(true);
    expect(inVerkaufsNot(mit(50, 10), "T")).toBe(true);
  });

  it("ins Ausland nur verschuldet, letztes Jahr, nach Merker, keine freiwillig abgegebenen Besten", () => {
    const mit = (kredit: number, laufzeit: number, grund: string | null, rang = 8) => {
      const basis = stand("season-1", 50) as never as { seasonState: object };
      return {
        ...basis,
        season: { id: "season-1", matchdayIds: ["md-1"] },
        rosters: [{ teamId: "T", playerId: "a", contractLength: laufzeit }],
        seasonState: {
          ...basis.seasonState,
          loans: kredit ? [{ borrowerTeamId: "T", status: "active", principalOutstanding: kredit }] : [],
          vertragsMitteAbgabe: { seasonId: "season-1", liste: grund ? [{ teamId: "T", playerId: "a", rang, grund }] : [] },
        },
      } as never;
    };
    expect(kiNotAusland(mit(60, 1, "cash_gate"), "T", "a")).toBe(true);
    expect(kiNotAusland(mit(0, 1, "cash_gate"), "T", "a")).toBe(false);
    expect(kiNotAusland(mit(60, 2, "cash_gate"), "T", "a")).toBe(false);
    expect(kiNotAusland(mit(60, 1, null), "T", "a")).toBe(false);
    expect(kiNotAusland(mit(60, 1, "klub_plan", 3), "T", "a")).toBe(false);
    expect(kiNotAusland(mit(60, 1, "klub_plan", 9), "T", "a")).toBe(true);
  });
});
