import { describe, expect, it } from "vitest";

import { vertragsEndeNaehe } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueMarktwertVerlauf, baueVertragsVerlauf, rundeSummentreu } from "@/lib/foundation/spielerprofil-verlaeufe";

// Profil-Verlaeufe und Vertragsfarben (Chris, 25.12.).
const stand = (tickSaison?: string) =>
  ({
    season: { id: "season-2", name: "Season 2" },
    seasonState: {
      seasonId: "season-2",
      preSeasonWorkflowLogs: tickSaison ? [{ stepId: "season_end_contract_tick", fromSeasonId: tickSaison, status: "applied" }] : [],
    },
  }) as unknown as GameState;

describe("Vertragsende: laeuft aus rot, naechste Saison gelb", () => {
  it("laufende Saison, folgende, spaetere", () => {
    expect(vertragsEndeNaehe(stand(), 2)).toBe("diese");
    expect(vertragsEndeNaehe(stand(), 3)).toBe("naechste");
    expect(vertragsEndeNaehe(stand(), 4)).toBeNull();
    expect(vertragsEndeNaehe(stand(), null)).toBeNull();
    expect(vertragsEndeNaehe(null, 2)).toBeNull();
  });
});

const historie = (seasonId: string, marketValue: number) => ({ seasonId, marketValue });

describe("Marktwert seit dem Kauf", () => {
  const basis = { purchasePrice: 27.44, marketValue: 27.55, marktwertSpanne: null, seasonHistory: [] as never[] };

  it("Veraenderung passt zu den angezeigten Zahlen (27,4 -> 27,6 sind +0,2)", () => {
    expect(baueMarktwertVerlauf(basis, "season-1", "season-1")!.seitKauf).toBe(0.2);
  });

  it("nur Saisonenden seit dem Kauf, nie die laufende Saison", () => {
    const v = baueMarktwertVerlauf(
      { ...basis, seasonHistory: [historie("season-3", 40), historie("season-1", 20), historie("season-2", 31)] as never },
      "season-2",
      "season-3",
    )!;
    expect(v.punkte.map((p) => [p.art, p.saison])).toEqual([["kauf", 2], ["saisonende", 2], ["heute", 3]]);
    expect(v.hoechst.wert).toBe(31);
  });

  it("verrät nichts bei einer Spanne und erfindet nichts ohne Kaufpreis", () => {
    expect(baueMarktwertVerlauf({ ...basis, marktwertSpanne: { von: 20, bis: 40, exakt: false } }, "season-1", "season-1")).toBeNull();
    expect(baueMarktwertVerlauf({ ...basis, purchasePrice: null }, "season-1", "season-1")).toBeNull();
  });
});

describe("Vertragsverlauf", () => {
  it("die juengste Unterschrift beim heutigen Klub ist der laufende Vertrag, alles davor ist frueher", () => {
    const data = {
      playerId: "p",
      teamId: "V-W",
      transferHistory: [
        { transferType: "buy", seasonLabel: "Season 2", toTeamId: "V-W", salary: 3, remainingContractLength: 2, happenedAt: "b" },
        { transferType: "buy", seasonLabel: "Season 1", toTeamId: "A-A", salary: 2, remainingContractLength: 1, happenedAt: "a" },
        { transferType: "sell", seasonLabel: "Season 2", toTeamId: "V-W", salary: 2, remainingContractLength: 1, happenedAt: "b" },
      ],
    } as never;
    const v = baueVertragsVerlauf(data, [
      { playerId: "p", eventType: "contract_renewed", seasonId: "season-3", teamId: "V-W", newSalary: 5, newLength: 3, timestamp: "c" },
    ] as never);
    expect(v.laufend).toMatchObject({ saison: 3, art: "verlaengert", gehalt: 5 });
    expect(v.fruehere.map((u) => [u.saison, u.teamId, u.gehalt])).toEqual([[1, "A-A", 2], [2, "V-W", 3]]);
  });
});

describe("Hover-Zeilen gehen in der Summe auf", () => {
  it("auf zwei Stellen, ohne Rundungsrest", () => {
    const { teile, summe } = rundeSummentreu([0.333, 0.333, 0.334, -0.005]);
    expect(Math.round(teile.reduce((a, b) => a + b, 0) * 100)).toBe(Math.round(summe * 100));
    expect(summe).toBe(1);
  });
});

describe("Marktwert je Spieltag (Chris, 25.12.)", () => {
  it("haengt die Spieltage ab dem Kauf zwischen Kauf und heute", () => {
    const data = { purchasePrice: 10, marketValue: 11, marktwertSpanne: null, seasonHistory: [], marktwertVerlauf: { tage: [1, 2, 3], werte: [9, 10.4, 11] } };
    const v = baueMarktwertVerlauf(data as never, "season-1", "season-1", 2)!;
    expect(v.punkte.map((p) => [p.art, p.spieltag ?? null, p.wert])).toEqual([["kauf", null, 10], ["spieltag", 2, 10.4], ["spieltag", 3, 11], ["heute", null, 11]]);
  });
});
