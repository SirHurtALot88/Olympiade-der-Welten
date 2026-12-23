/**
 * VERTRAGSLÄNGE IM STARTDRAFT (Stempel `draftLaufzeit`, `docs/regeln/draft-laufzeit.md`): Angebot, Band des Nachlaufs, Nachlauf selbst.
 */
import { describe, expect, it } from "vitest";

import { waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { draftHoechstensJeJahr, draftLaufzeitAngebot, draftLaufzeitBand, draftLaufzeitFaktor, draftLaufzeitStandard, gueltigeDraftLaufzeit } from "@/lib/draft/draft-laufzeit";
import { vergibDraftLaufzeiten } from "@/lib/draft/draft-laufzeit-nachlauf";
import type { GameState } from "@/lib/data/olyDataTypes";

const spieler = (id: string, marketValue: number) => ({ id, name: id, marketValue, displayMarketValue: marketValue, traitsPositive: [], traitsNegative: [] });

/** 14er-Kader; `p0` und `p1` hat der Mensch gepickt (Länge 3 und 1), den Rest die KI. */
function spielstand(regel: "neu" | "alt" = "neu"): GameState {
  const ids = Array.from({ length: 14 }, (_, i) => `p${i}`);
  return {
    season: { id: "season-1", name: "Season 1", matchdayIds: ["md-1"] },
    gamePhase: "season_active",
    players: ids.map((id, i) => spieler(id, 60 - i * 3)),
    teams: [{ teamId: "T", name: "T", humanControlled: false, cash: 0 }],
    teamIdentities: [],
    rosters: ids.map((id, i) => ({ id: `r-${id}`, teamId: "T", playerId: id, contractLength: i === 0 ? 3 : 1, salary: 10, negotiatedAnnualSalary: 10, upkeep: 10 })),
    transferHistory: ids.map((id) => ({ id: `t-${id}`, playerId: id, salary: 10, remainingContractLength: 1 })),
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      ...(regel === "neu" ? { draftLaufzeit: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      ligaDraft: {
        status: "fertig",
        verlauf: ids.map((id, i) => ({ art: "pick", teamId: "T", playerId: id, quelle: i < 2 ? "mensch" : "ki", gehalt: 10, transferId: `t-${id}` })),
      },
    },
  } as unknown as GameState;
}

describe("Draft-Vertragslänge", () => {
  it("ohne Regel: kein Angebot, Faktor 1, Standard 1 Saison, Nachlauf ändert nichts", () => {
    const gs = spielstand("alt");
    const p = gs.players[0]!;
    expect(draftLaufzeitAngebot(gs, "T", p)).toBeNull();
    expect(draftLaufzeitFaktor(gs, "T", p, 4)).toBe(1);
    expect(draftLaufzeitStandard(gs, "T", p)).toBe(1);
    expect(vergibDraftLaufzeiten(gs)).toBe(gs);
  });

  it("nur 1 bis 5 gilt als Länge", () => {
    expect([0, 1, 5, 6, 2.5, "3", null].map(gueltigeDraftLaufzeit)).toEqual([null, 1, 5, null, null, null, null]);
  });

  it("Band: Stars und Talente lang, Ergänzung kurz, Alter zuerst", () => {
    expect(draftLaufzeitBand({ alter: 27, rang: 1 }).ziel).toBe(4);
    expect(draftLaufzeitBand({ alter: 27, rang: 7 }).ziel).toBe(3);
    expect(draftLaufzeitBand({ alter: 27, rang: 12 }).ziel).toBe(2);
    expect(draftLaufzeitBand({ alter: 21, rang: 12, klaresPotenzial: true }).ziel).toBe(4);
    expect(draftLaufzeitBand({ alter: 35, rang: 1 }).max).toBe(1);
  });

  it("höchstens etwa 40 % eines Kaders je Jahr; eine volle Endsaison wird gemieden", () => {
    expect(draftHoechstensJeJahr(14)).toBe(5);
    expect(draftHoechstensJeJahr(3)).toBe(2);
    expect(waehleStaffelLaufzeit({ rolle: "stamm", min: 2, ziel: 3, max: 3 }, new Map([[3, 2]]), [1, 2, 3, 4, 5], 2)).toBe(2);
  });

  it("Nachlauf: Menschen behalten ihre Länge, KI wird gestaffelt, Gehalt wird nie höher, genau einmal", () => {
    const gs = spielstand();
    const nachher = vergibDraftLaufzeiten(gs);
    const von = (id: string) => nachher.rosters.find((r) => r.playerId === id)!;
    expect([von("p0").contractLength, von("p1").contractLength]).toEqual([3, 1]);
    expect(von("p0").salary).toBe(10);

    const enden = new Map<number, number>();
    for (const r of nachher.rosters) enden.set(r.contractLength!, (enden.get(r.contractLength!) ?? 0) + 1);
    expect(Math.max(...enden.values())).toBeLessThanOrEqual(draftHoechstensJeJahr(14));
    expect(enden.get(1)!).toBeGreaterThanOrEqual(2);

    for (const r of nachher.rosters) {
      expect(r.salary!).toBeLessThanOrEqual(10);
      expect(r.negotiatedAnnualSalary).toBe(r.salary);
      if (r.playerId !== "p0" && r.playerId !== "p1") {
        expect(r.yearlySalarySchedule).toHaveLength(r.contractLength!);
        expect(r.contractEndSeasonNumber).toBe(r.contractLength);
        const verlauf = nachher.seasonState.ligaDraft!.verlauf.find((e) => e.playerId === r.playerId)!;
        expect(verlauf.gehalt).toBe(r.salary);
        expect(nachher.transferHistory.find((t) => t.playerId === r.playerId)).toMatchObject({ salary: r.salary, remainingContractLength: r.contractLength });
      }
    }
    expect(nachher.seasonState.ligaDraft!.laufzeitenVergeben).toBe(true);
    expect(vergibDraftLaufzeiten(nachher)).toBe(nachher);
  });
});
