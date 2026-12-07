import { describe, expect, it } from "vitest";

import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { baueFinanzVergleich, finanzSichtFuerTeam } from "@/lib/finance/finanz-vergleich";
import { buildFinancesLeagueTable } from "@/lib/foundation/finances/use-finances-league-table";
import { kasseSpanne } from "@/lib/foundation/team-seiten-ansichten";
import { FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { RAMONA_OWNER_ID } from "@/lib/foundation/team-delegation";

function team(teamId: string, cash: number, humanControlled = false): Team {
  return { teamId, shortCode: teamId, name: `${teamId} Team`, budget: 100, cash, identityId: teamId, humanControlled, rosterLimit: 12 };
}

function zustand(opts: { nebelAus?: boolean; cash?: Record<string, number> } = {}): GameState {
  const cash = { CHR: 123.4, FRA: 88.8, RAM: 51.2, K1: 140.1, K2: 140.9, K3: 12.3, K4: -7.5, ...opts.cash };
  const teams = [team("CHR", cash.CHR, true), team("FRA", cash.FRA, true), team("RAM", cash.RAM, true), team("K1", cash.K1), team("K2", cash.K2), team("K3", cash.K3), team("K4", cash.K4)];
  const ctrl = (teamId: string, ownerId: string) => ({ teamId, controlMode: "manual", ownerId, ownerSlot: ownerId });
  return {
    season: { id: "season-2", name: "Saison 2" },
    teams,
    seasonState: {
      teamControlSettings: {
        CHR: ctrl("CHR", "user_local"),
        FRA: ctrl("FRA", FRANKY_OWNER_ID),
        RAM: ctrl("RAM", RAMONA_OWNER_ID),
      },
    },
    scenarioMeta: opts.nebelAus ? { scoutingNebelAus: true } : {},
    rosters: [],
    players: [],
  } as unknown as GameState;
}

describe("Nebel-Kasse Schritt 1: baueFinanzVergleich", () => {
  it("eigenes Team exakt, fremde Teams als Stufe ohne wahren Wert", () => {
    const v = baueFinanzVergleich(zustand(), "user_local");
    const eigen = v.byTeamId.get("CHR")!;
    expect(eigen.eigen).toBe(true);
    expect(eigen.kasse).toMatchObject({ exakt: true, wert: 123.4, spanne: null });
    for (const id of ["FRA", "RAM", "K1", "K2", "K3", "K4"]) {
      const z = v.byTeamId.get(id)!;
      expect(z.eigen).toBe(false);
      expect(z.kasse?.exakt).toBe(false);
      expect(z.kasse?.wert).toBeNull();
      expect(z.kasse?.spanne).toEqual(kasseSpanne(zustand().teams.find((t) => t.teamId === id)!.cash, id, "season-2"));
      expect(z.kasse?.spanneText).toMatch(/^[−\d]+–[−\d]+$/);
    }
    // Nichts im Ergebnis darf den wahren Wert eines fremden Teams tragen.
    const fremdText = JSON.stringify(v.zeilen.filter((z) => !z.eigen));
    for (const wahr of ["88.8", "51.2", "140.1", "140.9", "12.3", "-7.5"]) expect(fremdText).not.toContain(wahr);
  });

  it("Nebel aus: alle Kassen exakt", () => {
    const v = baueFinanzVergleich(zustand({ nebelAus: true }), "user_local");
    expect(v.nebelAus).toBe(true);
    for (const z of v.zeilen) expect(z.kasse).toMatchObject({ exakt: true, spanne: null });
    expect(v.byTeamId.get("K4")!.kasse?.wert).toBe(-7.5);
  });

  it("drei Menschen sehen jeweils nur ihre eigene Kasse exakt", () => {
    const gs = zustand();
    for (const [owner, eigenId] of [["user_local", "CHR"], [FRANKY_OWNER_ID, "FRA"], [RAMONA_OWNER_ID, "RAM"]] as const) {
      const v = baueFinanzVergleich(gs, owner);
      expect(v.zeilen.filter((z) => z.kasse?.exakt).map((z) => z.teamId)).toEqual([eigenId]);
    }
  });

  it("ohne Betrachter oder fuer einen Fremden: niemand exakt", () => {
    expect(baueFinanzVergleich(zustand(), null).zeilen.some((z) => z.kasse?.exakt)).toBe(false);
    expect(baueFinanzVergleich(zustand(), "jemand_anderes").zeilen.some((z) => z.kasse?.exakt)).toBe(false);
  });

  it("Sortieren verraet nichts: Ausgabe haengt innerhalb einer 5er-Stufe nicht vom wahren Wert ab", () => {
    // K1 liegt bei 140,1 und 142,9 in derselben 5er-Stufe: Spanne, Sortwert und Rang bleiben gleich.
    const a = baueFinanzVergleich(zustand({ cash: { K1: 140.1 } }), "user_local");
    const b = baueFinanzVergleich(zustand({ cash: { K1: 144.9 } }), "user_local");
    expect(JSON.stringify(a.byTeamId.get("K1"))).toBe(JSON.stringify(b.byTeamId.get("K1")));
    expect(a.zeilen.map((z) => [z.teamId, z.kasseRang])).toEqual(b.zeilen.map((z) => [z.teamId, z.kasseRang]));
  });

  it("Rang: Rang 1 ist die meiste Kasse, abgeleitet aus der Stufe; eigener Wert exakt eingeordnet", () => {
    const v = baueFinanzVergleich(zustand(), "user_local");
    const rang = (id: string) => v.byTeamId.get(id)!.kasseRang!;
    expect(new Set(v.zeilen.map((z) => z.kasseRang)).size).toBe(v.zeilen.length);
    expect(rang("K3")).toBeGreaterThan(rang("K1"));
    expect(rang("K4")).toBe(v.zeilen.length);
    const sortiert = [...v.zeilen].sort((x, y) => x.kasseRang! - y.kasseRang!).map((z) => z.kasse!.sortWert);
    expect(sortiert).toEqual([...sortiert].sort((x, y) => y - x));
  });

  it("Quelle: archivierte Saisonwerte statt team.cash, Gehalt in 10er-Stufen", () => {
    const v = baueFinanzVergleich(zustand(), "user_local", { kasse: () => 77, gehalt: (id) => (id === "CHR" ? 43.5 : 47.2) });
    expect(v.byTeamId.get("CHR")!.kasse?.wert).toBe(77);
    expect(v.byTeamId.get("CHR")!.gehalt).toMatchObject({ exakt: true, wert: 43.5 });
    expect(v.byTeamId.get("K1")!.gehalt).toMatchObject({ exakt: false, wert: null, spanne: { von: 40, bis: 50 } });
  });

  it("Einzelsicht entspricht der Liste", () => {
    const gs = zustand();
    const einzel = finanzSichtFuerTeam(gs, "user_local", "K2", { kasse: 140.9 });
    expect(einzel.kasse).toEqual(baueFinanzVergleich(gs, "user_local").byTeamId.get("K2")!.kasse);
  });
});

describe("Nebel-Kasse Schritt 1: Finanzen-Vergleich liest den Slice", () => {
  it("Tabellenzeile fremder Teams traegt keine exakte Kasse", () => {
    const basis = zustand();
    const gs = {
      ...basis,
      gamePhase: "season_completed",
      matchdayState: { matchdayId: "matchday-10" },
      disciplines: [],
      transferHistory: [],
      seasonState: {
        ...basis.seasonState,
        seasonId: "season-2",
        standings: {},
        schedule: [],
        matchdayResults: [],
        disciplineResults: [],
        sponsorContractsByTeamId: {},
        sponsorPayoutLogs: [],
        lineupDrafts: [],
      },
    } as unknown as GameState;
    const zeilen = buildFinancesLeagueTable(gs, "user_local");
    for (const z of zeilen) {
      expect("cash" in z).toBe(false);
      expect(z.kasse?.exakt).toBe(z.teamId === "CHR");
    }
    const fremd = JSON.stringify(zeilen.filter((z) => z.teamId !== "CHR"));
    for (const wahr of ["88.8", "140.1", "-7.5"]) expect(fremd).not.toContain(wahr);
  });
});
