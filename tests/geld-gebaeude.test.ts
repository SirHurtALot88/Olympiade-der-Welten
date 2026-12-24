/**
 * GELDGEBÄUDE (24.12., Gesamtpaket Scheibe 3, dazu Scheibe 6 Punkte 1 und 5): neue Zahlen nur unter dem Stempel `gebaeudeWerte`, Einnahmen in den Plan-Posten
 * (Liga-Summe bleibt gleich), Teammarke nach Fans verteilt dieselbe Summe, die KI baut nur, was sich in vier Saisons bezahlt.
 */
import { describe, expect, it, vi } from "vitest";

import { geldBauLohnt, KI_GELD_BAU_MAX_SAISONS, kiBauGesperrt, waehleKiGeldBau, bauKiGeldGebaeude } from "@/lib/ai/ki-geld-bau";
import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { facilityLevelDefinitionFuer, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { erwarteteKiGeldBauten } from "@/lib/ai/ki-geld-bau-aussicht";
import { bauPosition, legeBauAn } from "@/lib/facilities/facility-bauzeit";
import { gebaeudeErtrag, geldGebaeudeImBau } from "@/lib/facilities/gebaeude-ertrag";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import type { PersistenceService } from "@/lib/persistence/types";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { geldFanFaktorAus, geldGebaeudeEinnahme } from "@/lib/resolve/gebaeude-werte";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { berechneGeldRestStand, stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";

vi.setConfig({ testTimeout: 240_000 });

const WERTE = { akademieNachAlter: false, leidenPlaetze: false };

function spiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  for (const t of gs.teams) t.cash = 40;
  const g = stempleGeldRestNeuesSpiel(
    stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))),
  );
  return stempleMarketingBeimAnlegen(mitStempel(g, "neu"));
}

function mitStempel(g: GameState, format: "alt" | "neu"): GameState {
  const seasonId = g.seasonState.seasonId;
  return { ...g, seasonState: { ...g.seasonState, gebaeudeWerte: { seasonId, wechsel: [{ ab: null, format }] } } } as GameState;
}

function mitGebaeuden(g: GameState, stufen: Record<string, number>): GameState {
  const facilities: TeamFacilityCollection["facilities"] = {};
  for (const [id, level] of Object.entries(stufen)) facilities[id] = { level, enabled: true, conditionPct: 100 } as never;
  return { ...g, seasonState: { ...g.seasonState, teamFacilities: Object.fromEntries(g.teams.map((t) => [t.teamId, { facilities }])) } };
}

describe("Zahlen und Faktoren", () => {
  it("neue Kosten und Unterhalt nur mit den Gebaeudewerten, sonst der Katalog", () => {
    const def = (id: "fan_shop" | "marketing_center" | "analytics_room", stufe: number) => facilityLevelDefinitionFuer({ gebaeudeWerte: WERTE }, id, stufe)!;
    expect([1, 2, 3, 4, 5].map((n) => def("fan_shop", n).upgradeCost)).toEqual([2, 3, 5, 6, 8]);
    expect([1, 2, 3, 4, 5].map((n) => def("fan_shop", n).seasonUpkeep)).toEqual([0.2, 0.4, 0.6, 0.9, 1.2]);
    expect([1, 2, 3, 4, 5].map((n) => def("marketing_center", n).upgradeCost)).toEqual([2, 2, 3, 4, 6]);
    expect([1, 2, 3, 4, 5].map((n) => def("analytics_room", n).upgradeCost)).toEqual([2, 4, 7, 11, 16]);
    expect(facilityLevelDefinitionFuer(null, "fan_shop", 1)!.upgradeCost).not.toBe(2);
  });

  it("Fan-Faktor: Schnitt = 1, weich zwischen 0,5 und 1,8", () => {
    expect(geldFanFaktorAus(1)).toBeCloseTo(1, 5);
    expect(geldFanFaktorAus(0.05)).toBeGreaterThanOrEqual(0.5);
    expect(geldFanFaktorAus(20)).toBeLessThanOrEqual(1.8);
    expect(geldFanFaktorAus(2)).toBeGreaterThan(geldFanFaktorAus(1.5));
  });

  it("Fanshop = Ertrag x Fans x Liga x Wirtschaft, Marketing-Zentrale = Prozent vom Marketing-Geld", () => {
    const geld = { fanFaktor: 1.2, ligaFaktor: 0.75, wirtschaftsFaktor: 1, marketingKasse: 10 };
    expect(geldGebaeudeEinnahme(geld, "fan_shop", 3)).toBeCloseTo(3.6 * 1.2 * 0.75, 2);
    expect(geldGebaeudeEinnahme(geld, "marketing_center", 3)).toBeCloseTo(2.4, 2);
    expect(geldGebaeudeEinnahme(geld, "analytics_room", 3)).toBeNull();
  });

  it("alter Stempel: keine neuen Gebaeudewerte", () => {
    const g = mitStempel(spiel(), "alt");
    expect(getTeamFacilityState(g, g.teams[0]!.teamId).gebaeudeWerte).toBeUndefined();
  });
});

const mitKontrolle = (g: GameState, teamId: string, controlMode: "ai" | "manual"): GameState => ({
  ...g,
  seasonState: { ...g.seasonState, teamControlSettings: { ...g.seasonState.teamControlSettings, [teamId]: { controlMode } as never } },
});

describe("Rueckzahlung und Plan", () => {
  it("gebaeudeErtrag: Stufe 0 ist leer, Netto und Rueckzahlung folgen aus Ertrag, Unterhalt und Baukosten", () => {
    const g = spiel();
    const teamId = g.teams[0]!.teamId;
    expect(gebaeudeErtrag(g, teamId, "fan_shop", 0)).toMatchObject({ ertrag: 0, unterhalt: 0, baukosten: 0, saisonsBisBezahlt: null });
    const e = gebaeudeErtrag(g, teamId, "fan_shop", 3);
    expect(e.netto).toBeCloseTo(e.ertrag - e.unterhalt, 1);
    expect(e.baukosten).toBeGreaterThan(e.schrittKosten);
    expect(e.saisonsBisBezahlt).toBeCloseTo(e.baukosten / e.netto, 1);
  });

  it("die Gebaeude-Einnahme steckt in den Plan-Posten: die Liga-Summe der erwarteten Einnahmen bleibt gleich", () => {
    const ohne = spiel();
    const mit = mitGebaeuden(ohne, { fan_shop: 5, marketing_center: 5 });
    const summe = (g: GameState) => {
      const s = stempleGeldRestStandVorab(g);
      return s.teams.reduce((a, t) => a + erwarteteEinnahmenFuer(s, t.teamId), 0);
    };
    expect(summe(mit) / summe(ohne)).toBeGreaterThan(0.97);
    expect(summe(mit) / summe(ohne)).toBeLessThan(1.03);
  });

  it("ein Fanshop, der zum Saisonstart noch im Bau ist, steht anteilig im Plan; die Schaetzung wird dafuer neu gerechnet", () => {
    const basis = spiel();
    const teamId = basis.teams[0]!.teamId;
    // Selbst gefuehrter Klub: die Planung raet ihm keine spaeteren Bauten dazu, sichtbar ist nur der laufende Bau.
    const ohne = mitKontrolle(basis, teamId, "manual");
    const start = bauPosition(ohne);
    const spieltage = ohne.season.matchdayIds!.length;
    const mit = legeBauAn(ohne, teamId, {
      facilityId: "fan_shop", vonStufe: 0, zielStufe: 1, bauzeit: 1, startPos: start, fertigPos: start + 1, kosten: 2, gestartetAm: "2026-12-24T00:00:00.000Z",
    });
    const voll = gebaeudeErtrag(ohne, teamId, "fan_shop", 1);
    const imBau = geldGebaeudeImBau(mit, teamId);
    expect(imBau.einnahme).toBeCloseTo(voll.ertrag * (1 - 1 / spieltage), 5);
    expect(imBau.unterhalt).toBeCloseTo(voll.unterhalt * (1 - 1 / spieltage), 5);
    expect(geldGebaeudeImBau(mitStempel(mit, "alt"), teamId)).toEqual({ einnahme: 0, unterhalt: 0 });
    const [a, b] = [berechneGeldRestStand(ohne)!, berechneGeldRestStand(mit)!];
    expect(b.eigenJeTeam[teamId]! - a.eigenJeTeam[teamId]!).toBeCloseTo(imBau.einnahme, 0);
    expect(b.signatur).not.toBe(a.signatur);
  });
});

describe("Geldregel-Plan: Bauten, die die KI waehrend der Saison erst beginnt", () => {
  it("zaehlt fuer KI-Klubs anteilig, fuer selbst gefuehrte Klubs gar nicht", () => {
    const basis = spiel();
    const teamId = basis.teams[0]!.teamId;
    const reich = { ...basis, teams: basis.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 500 } : t)) };
    const ki = erwarteteKiGeldBauten(mitKontrolle(reich, teamId, "ai"), teamId);
    expect(ki.einnahme).toBeGreaterThan(0);
    expect(ki.unterhalt).toBeGreaterThanOrEqual(0);
    expect(erwarteteKiGeldBauten(mitKontrolle(reich, teamId, "manual"), teamId)).toEqual({ einnahme: 0, unterhalt: 0 });
    const arm = { ...reich, teams: reich.teams.map((t) => (t.teamId === teamId ? { ...t, cash: 0 } : t)) };
    expect(erwarteteKiGeldBauten(mitKontrolle(arm, teamId, "ai"), teamId).einnahme).toBe(0);
  });
});

describe("Teammarke nach Fans", () => {
  it("dieselbe Liga-Summe wie nach Budget-Rang, mehr Fans bringen mehr", () => {
    const fans = spiel();
    expect(fans.seasonState.marketingRegel?.teammarke).toBe("fans");
    const rang: GameState = { ...fans, seasonState: { ...fans.seasonState, marketingRegel: { ...fans.seasonState.marketingRegel!, teammarke: undefined } } };
    for (const liga of [fans.teams.slice(0, 16), fans.teams.slice(16)]) {
      const summe = (g: GameState) => liga.reduce((a, t) => a + marketingTeamUebersicht(g, t.teamId).teammarke, 0);
      expect(summe(fans)).toBeCloseTo(summe(rang), 0);
    }
  });
});

describe("KI (Scheibe 6, Punkte 1 und 5)", () => {
  it("waehlt nur Stufen, die sich in vier Saisons bezahlen und ueber der Notreserve bezahlbar sind", () => {
    const g = spiel();
    let gewaehlt = 0;
    for (const t of g.teams) {
      const wahl = waehleKiGeldBau(g, t.teamId);
      if (!wahl) continue;
      gewaehlt += 1;
      expect(wahl.saisons).toBeLessThanOrEqual(KI_GELD_BAU_MAX_SAISONS);
      expect(geldBauLohnt(g, t.teamId, wahl.facilityId, wahl.stufe).lohnt).toBe(true);
    }
    expect(gewaehlt).toBeGreaterThan(0);
    const arm = { ...g, teams: g.teams.map((t) => ({ ...t, cash: 0 })) };
    expect(arm.teams.every((t) => waehleKiGeldBau(arm, t.teamId) === null)).toBe(true);
  });

  it("Lagezentrum hoechstens Stufe 1, alter Stempel sperrt nichts", () => {
    const g = spiel();
    expect(kiBauGesperrt(g, "analytics_room", 0)).toBe(false);
    expect(kiBauGesperrt(g, "analytics_room", 1)).toBe(true);
    expect(kiBauGesperrt(mitStempel(g, "alt"), "analytics_room", 1)).toBe(false);
    expect(kiBauGesperrt(g, "fan_shop", 3)).toBe(false);
    // Laufende Saison ohne die Regel: auch die alte Arena bleibt im Plan, wie sie war.
    expect(kiBauGesperrt(mitStempel(g, "alt"), "arena_upgrade", 0)).toBe(false);
  });

  it("baut im Lauf hoechstens eine Stufe je KI-Klub und nichts fuer Menschen", () => {
    const basis = spiel();
    const g: GameState = {
      ...basis,
      seasonState: { ...basis.seasonState, teamControlSettings: Object.fromEntries(basis.teams.map((t, i) => [t.teamId, { controlMode: i === 0 ? "manual" : "ai" }])) as never },
    };
    let stand = { saveId: "t", name: "t", status: "active" as const, createdAt: "", updatedAt: "", gameState: g };
    const persistence = { saveSingleplayerState: (_id: string, gameState: GameState) => (stand = { ...stand, gameState }) } as unknown as PersistenceService;
    const nach = bauKiGeldGebaeude(stand, persistence).gameState;
    const stufen = (s: GameState, teamId: string) => {
      const f = s.seasonState.teamFacilities?.[teamId]?.facilities ?? {};
      return (f.fan_shop?.level ?? 0) + (f.marketing_center?.level ?? 0) + Object.keys(s.seasonState.gebaeudeBauten?.[teamId] ?? {}).length;
    };
    expect(stufen(nach, g.teams[0]!.teamId)).toBe(0);
    for (const t of g.teams.slice(1)) expect(stufen(nach, t.teamId)).toBeLessThanOrEqual(1);
    expect(g.teams.slice(1).some((t) => stufen(nach, t.teamId) === 1)).toBe(true);
  });
});
