import { describe, expect, it } from "vitest";

import type { Discipline, GameState } from "@/lib/data/olyDataTypes";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { baueTeamUeberblick, UEBERBLICK_GEFAEHRLICH } from "@/lib/foundation/team-ueberblick-modell";

const disziplinen = [
  { id: "tdm", name: "TDM", category: "power" },
  { id: "tennis", name: "Tennis", category: "speed" },
] as unknown as Discipline[];

function karte(id: string, name: string, ovr: number, pps: number, vertrag: number, gehalt: number, rating: Record<string, number>) {
  return {
    playerId: id,
    activePlayerId: `r-${id}`,
    name,
    portraitUrl: null,
    portraitInitials: name.slice(0, 2),
    className: "Warlord",
    race: "Human",
    ovr,
    pps,
    mvs: 50,
    marketValue: ovr / 2,
    salary: gehalt,
    contractLength: vertrag,
    topDisciplines: Object.entries(rating).map(([label, value]) => ({ label, value })),
  };
}

function spielstand(): GameState {
  const spieler = [
    { id: "a", name: "Alpha", disciplineRatings: { tdm: 61, tennis: 44 } },
    { id: "b", name: "Beta", disciplineRatings: { tdm: 38, tennis: 72 } },
    { id: "c", name: "Gamma", disciplineRatings: { tdm: 50, tennis: 49 } },
  ];
  return {
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 3, matchdayIds: [] },
    teams: [
      { teamId: "t1", name: "Eins", cash: 100, budget: 100 },
      { teamId: "t2", name: "Zwei", cash: 80, budget: 80 },
      { teamId: "t3", name: "Drei", cash: 60, budget: 60 },
    ],
    players: spieler,
    // Beta hat wie seine Karte noch 3 Saisons; die Anzeige liest das Vertragsende aus dem Kadereintrag.
    rosters: spieler.map((p) => ({ id: `r-${p.id}`, playerId: p.id, teamId: "t2", contractLength: p.id === "b" ? 3 : 2 })),
    disciplines: disziplinen,
    transferHistory: [],
    seasonState: { matchdayResults: [], disciplineResults: [], teamControlSettings: {} },
  } as unknown as GameState;
}

function zeile(teamId: string, rank: number, points: number, mw: number, cash: number): TeamManagementSnapshotRow {
  return {
    teamId,
    teamName: teamId,
    rank,
    points,
    verhaeltnis: rank === 2 ? -1.5 : 2,
    marketValueTotal: mw,
    cash,
    salaryTotal: 33,
    historicalLastSeasonRank: null,
    historicalPointsBySeason: [],
  } as unknown as TeamManagementSnapshotRow;
}

const data = {
  teamId: "t2",
  teamName: "Zwei",
  marketValueTotal: 90,
  players: [
    karte("a", "Alpha", 54, 13, 1, 10.5, { tdm: 61 }),
    karte("b", "Beta", 62, 8, 3, 9.2, { tennis: 72 }),
    karte("c", "Gamma", 40, 8, 2, 5, { tdm: 50 }),
  ],
} as unknown as TeamDetailDrawerData;

function modell(meinTeamId: string | null = "t1") {
  return baueTeamUeberblick({
    gameState: spielstand(),
    data,
    standRows: [zeile("t1", 1, 20, 200, 100), zeile("t2", 2, 12, 90, 80), zeile("t3", 3, 6, 70, 60)],
    meinTeamId,
    viewerOwnerId: null,
    ovrSicht: { absFeld: [10, 20, 30, 40, 50, 54, 62, 70, 80, 90], liga: new Map([["a", 61]]), ligaFeld: [10, 20, 30, 40, 50, 54, 62, 70, 80, 90], ligaName: "Liga 1" },
    rangLiga: new Map([["t2", { teamId: "t2", totalRank: 2, disciplineRanks: { tdm: 1, tennis: 3 }, league: null } as never]]),
    disziplinen,
  });
}

describe("Teamprofil Überblick (fremde Teams)", () => {
  it("Disziplin-Leiste: unser Rang steht neben dem des Gegners; ohne eigenes Team gibt es keinen Vergleich", () => {
    const ohne = modell();
    expect(ohne.duell).toBeNull();
    expect(ohne.staerken.every((x) => x.wirRang === null)).toBe(true);
    expect(modell("t2").duell).toBeNull();
  });

  it("Kopf: Platz, Punkte, Verhältnis kommen aus der Saisonstand-Zeile, Kaderwert-Rang aus der Liga", () => {
    const m = modell();
    expect(m.platz).toBe(2);
    expect(m.punkte).toBe(12);
    expect(m.verhaeltnis).toBe(-1.5);
    expect(m.kaderwert).toBe(90);
    expect(m.kaderwertRang).toBe(2);
    expect(m.spielerZahl).toBe(3);
    expect(m.transferAnzahl).toBeGreaterThanOrEqual(m.transfers.length);
  });

  it("Kasse und Gehaltssumme fremder Teams stehen nur als Bereich, nie als wahrer Wert", () => {
    const m = modell();
    expect(m.kasse.exakt).toBe(false);
    expect(m.kasse.wert).toBeNull();
    expect(m.kasse.text).toMatch(/\d+[–-]\d+/);
    expect(m.gehalt.exakt).toBe(false);
    expect(m.gehalt.wert).toBeNull();
    expect(m.gehalt.text).toBe("30–40");
  });

  it("Kader nach OVR, die sechs Besten markiert, Vertrag und Gehalt je Spieler (fremd = 4er-Stufe)", () => {
    const m = modell();
    expect(m.kader.map((z) => z.name)).toEqual(["Beta", "Alpha", "Gamma"]);
    expect(m.kader.every((z) => z.beste6)).toBe(true);
    const alpha = m.kader.find((z) => z.name === "Alpha")!;
    expect(alpha.laeuftAus).toBe(true);
    expect(m.kader.find((z) => z.name === "Beta")!.vertragBisSaison).toBe(4); // Saison 2, noch 3 Saisons: bis S4
    expect(alpha.gehaltText).toBe("8–12");
  });

  it("Gefährlichste: meiste PP, bei Gleichstand der höhere OVR, höchstens drei", () => {
    const m = modell();
    expect(m.gefaehrlichste.length).toBeLessThanOrEqual(UEBERBLICK_GEFAEHRLICH);
    expect(m.gefaehrlichste.map((z) => z.name)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("Stärkste Disziplin im Nebel nur als Bereich, im eigenen Kader exakt", () => {
    const fremd = modell("t1");
    const beta = fremd.kader.find((z) => z.name === "Beta")!;
    expect(beta.staerkste?.id).toBe("tennis");
    expect(beta.staerkste?.text).toMatch(/[–-]/);
    const eigenSicht = modell("t2");
    expect(eigenSicht.kader.find((z) => z.name === "Beta")!.staerkste?.text).toBe("72");
  });

  it("Stärken je Disziplin: Rang der Liga und bester Spieler der Disziplin", () => {
    const m = modell("t2");
    const tdm = m.staerken.find((s) => s.id === "tdm")!;
    expect(tdm.rang).toBe(1);
    expect(tdm.besterSpieler?.name).toBe("Alpha");
    expect(m.staerken.find((s) => s.id === "tennis")!.besterSpieler?.name).toBe("Beta");
  });

  it("Tabelle um das Team enthält das Team und ist nach Rang sortiert", () => {
    const m = modell();
    expect(m.tabelle.map((r) => r.rang)).toEqual([1, 2, 3]);
    expect(m.tabelle.filter((r) => r.ist).map((r) => r.teamId)).toEqual(["t2"]);
  });
});
