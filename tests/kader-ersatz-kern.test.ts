import { describe, expect, it } from "vitest";
import { fuehreKaderWertBuch, kaderSparkurs, verkaufStattVerlaengern } from "@/lib/contracts/kader-ersatz";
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
});
