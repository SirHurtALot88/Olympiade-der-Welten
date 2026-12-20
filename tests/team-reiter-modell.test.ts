import { describe, expect, it } from "vitest";

import type { Discipline, GameState } from "@/lib/data/olyDataTypes";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { baueKaderDisziplinen, baueTeamFinanzen, baueTeamVerlauf, ppAusBereichen } from "@/lib/foundation/team-reiter-modell";
import type { UeberblickKaderZeile } from "@/lib/foundation/team-ueberblick-modell";

const disziplinen = [
  { id: "tdm", name: "TDM", category: "power" },
  { id: "tennis", name: "Tennis", category: "speed" },
] as unknown as Discipline[];

const histTeam = (teamId: string, rank: number, points: number, cash: number, mw: number) => ({
  teamId, rank, points, cashSeasonEnd: cash, marketValueSeasonEnd: mw, leagueTier: "liga1",
});

function spielstand(): GameState {
  const spieler = [
    { id: "a", name: "Alpha" },
    { id: "b", name: "Beta" },
  ];
  return {
    season: { id: "season-3", name: "Season 3", year: 3, currentMatchday: 3, matchdayIds: ["m1", "m2", "m3", "m4"], totalMatchdays: 4 },
    teams: [
      { teamId: "t1", name: "Eins", cash: 100, budget: 100 },
      { teamId: "t2", name: "Zwei", cash: 80, budget: 80 },
    ],
    players: spieler,
    rosters: [
      { id: "r-a", playerId: "a", teamId: "t2", contractLength: 3 },
      { id: "r-b", playerId: "b", teamId: "t2", contractLength: 1 },
    ],
    disciplines: disziplinen,
    transferHistory: [
      { id: "h1", playerId: "a", playerName: "Alpha", seasonId: "season-3", matchdayId: "matchday-2", phase: "manual_transfer_window", source: "transfer_market", transferType: "buy", fromTeamId: "t1", toTeamId: "t2", fee: 30, salary: 5, marketValue: 28, remainingContractLength: 3, happenedAt: "2026-12-03T10:00:00Z" },
      { id: "h2", playerId: "b", playerName: "Beta", seasonId: "season-3", matchdayId: "matchday-2", phase: "manual_transfer_window", source: "transfer_market", transferType: "sell", fromTeamId: "t2", toTeamId: "t1", fee: 50, salary: 5, marketValue: 45, remainingContractLength: 1, happenedAt: "2026-12-03T11:00:00Z" },
    ],
    seasonState: {
      matchdayResults: [
        { id: "mr1", seasonId: "season-3", matchdayId: "m1", status: "completed" },
        { id: "mr2", seasonId: "season-3", matchdayId: "m2", status: "completed" },
      ],
      disciplineResults: [],
      playerDisciplinePerformances: [
        { id: "p1", matchdayResultId: "mr1", playerId: "a", disciplineId: "tdm", scoreContribution: 3, finalPlayerScore: 50, createdAt: "1" },
        { id: "p2", matchdayResultId: "mr2", playerId: "a", disciplineId: "tennis", scoreContribution: 1, finalPlayerScore: 40, createdAt: "2" },
        { id: "p3", matchdayResultId: "mr1", playerId: "b", disciplineId: "tennis", scoreContribution: 2, finalPlayerScore: 45, createdAt: "3" },
      ],
      teamControlSettings: {},
      foundationSeasonHistory: [
        { seasonId: "season-1", teams: [histTeam("t2", 12, 9, 85, 233)] },
        { seasonId: "season-2", teams: [histTeam("t2", 3, 31, 75, 290)] },
      ],
    },
  } as unknown as GameState;
}

const zeile = (teamId: string, rank: number, points: number, cash: number): TeamManagementSnapshotRow =>
  ({ teamId, teamName: teamId, rank, points, cash, marketValueTotal: 300, salaryTotal: 20, verhaeltnis: 0 }) as unknown as TeamManagementSnapshotRow;

const karte = (id: string, name: string, rest: number, gehalt: number) => ({
  playerId: id, activePlayerId: `r-${id}`, name, portraitUrl: null, portraitInitials: name.slice(0, 2), className: "Warlord", race: "Human",
  ovr: 50, pps: 0, mvs: 0, marketValue: 20, salary: gehalt, contractLength: rest,
});

const data = { teamId: "t2", teamName: "Zwei", marketValueTotal: 300, players: [karte("a", "Alpha", 3, 6), karte("b", "Beta", 1, 5)] } as unknown as TeamDetailDrawerData;
const kader = [
  { playerId: "a", name: "Alpha", restSaisons: 3, gehaltText: "4–8", laeuftAus: false },
  { playerId: "b", name: "Beta", restSaisons: 1, gehaltText: "4–8", laeuftAus: true },
] as unknown as UeberblickKaderZeile[];

const eingabe = () => ({ gameState: spielstand(), data, standRows: [zeile("t1", 1, 18, 100), zeile("t2", 2, 12, 80)], viewerOwnerId: null, disziplinen, kader, ovrSicht: { absFeld: [50, 60], liga: new Map([["a", 58]]), ligaFeld: [50, 60], ligaName: "Liga 1" }, ligaName: "Liga 1" });

describe("Teamprofil F2: Saisonverlauf", () => {
  it("abgeschlossene Saisons exakt, laufende Saison mit Hochrechnung und Kasse nur als Bereich", () => {
    const v = baueTeamVerlauf(eingabe());
    expect(v.saisons.map((s) => s.nr)).toEqual([1, 2, 3]);
    expect(v.saisons[0]).toMatchObject({ platz: 12, punkte: 9, laufend: false });
    expect(v.saisons[0]!.kasse).toMatchObject({ exakt: true, wert: 85 });
    const jetzt = v.saisons[2]!;
    expect(jetzt.laufend).toBe(true);
    expect(jetzt.platz).toBe(2);
    expect(jetzt.hochrechnung).toBe(Math.round((12 / 2) * 4)); // 2 gebuchte Spieltage von 4
    expect(jetzt.kasse.exakt).toBe(false);
    expect(jetzt.kasse.wert).toBeNull();
    expect(jetzt.kasse.text).toMatch(/\d+[–-]\d+/);
    expect(v.vorsaisonPlatz).toBe(3);
    expect(v.vermoegenCa).toBe(true);
  });
});

describe("Teamprofil F3: Kader und Disziplinen", () => {
  it("PP je Spieler und Disziplin aus den Spielerleistungen, Spaltensumme und Führender", () => {
    const k = baueKaderDisziplinen(eingabe());
    const alpha = k.zeilen.find((z) => z.name === "Alpha")!;
    expect(alpha.pp).toEqual({ tdm: 3, tennis: 1 });
    expect(alpha.summe).toBe(4);
    expect(k.spalten.find((s) => s.id === "tdm")!.teamPp).toBe(3);
    expect(k.spalten.find((s) => s.id === "tennis")!.teamPp).toBe(3);
    expect(alpha.fuehrt).toEqual(["tdm"]);
    expect(k.zeilen.find((z) => z.name === "Beta")!.fuehrt).toEqual(["tennis"]);
    expect(k.teamSumme).toBe(6);
    expect(k.spalten.find((s) => s.id === "tdm")!.rang).toBe(1);
  });

  it("Gehaltslast: gebundene Gehälter je Saison, fremde Gehälter in 10er-Schritten, Auslauf gezählt", () => {
    const k = baueKaderDisziplinen(eingabe());
    expect(k.gehaltslast.map((g) => g.spieler)).toEqual([2, 1, 1, 0, 0]);
    expect(k.gehaltslast[0]!.text).toBe("10–20");
    expect(k.gehaltslast[3]!.text).toBe("—");
    expect(k.auslaufend).toBe(1);
    expect(k.vertraege.map((v) => v.name)).toEqual(["Beta", "Alpha"]);
  });
});

describe("Teamprofil F4: Finanzen und Transfers", () => {
  it("laufende Saison fremder Teams: nur öffentliche Ablösen, Kasse als Bereich, nie der wahre Wert", () => {
    const f = baueTeamFinanzen(eingabe());
    expect(f.quellenNebel).toBe(true);
    expect(f.kasse.exakt).toBe(false);
    expect(f.kasse.wert).toBeNull();
    expect(f.quellenEin).toEqual([expect.objectContaining({ label: "Transfererlöse", wert: 50 })]);
    expect(f.quellenAus).toEqual([expect.objectContaining({ label: "Transferausgaben", wert: 30 })]);
    expect(f.ergebnisBisher).toBeNull();
  });

  it("Transferchronik mit Vorzeichen aus Sicht des Teams, Saldo je Saison", () => {
    const f = baueTeamFinanzen(eingabe());
    expect(f.transfers.map((t) => [t.name, t.zugang, t.betrag])).toEqual([
      ["Beta", false, 50],
      ["Alpha", true, -30],
    ]);
    expect(f.saldoJeSaison).toEqual([{ nr: 3, laufend: true, saldo: 20 }]);
    expect(f.saldoGesamt).toBe(20);
    expect(f.zugaenge).toBe(1);
    expect(f.abgaenge).toBe(1);
  });
});

describe("Teamprofil: PP nach Bereichen (Verlauf)", () => {
  it("Archiv liefert die Aufteilung je Saison, die laufende Saison kommt aus dem Saisonstand", () => {
    const gs = spielstand();
    const hist = gs.seasonState.foundationSeasonHistory as unknown as Array<{ teams: Array<Record<string, unknown>> }>;
    hist[0]!.teams[0]!.disciplinePointsByArea = { pow: 40.04, spe: 30, men: 20, soc: 10 };
    hist[1]!.teams[0]!.disciplinePointsByArea = { pow: null, spe: null, men: null, soc: null };
    const rows = [zeile("t1", 1, 18, 100), { ...zeile("t2", 2, 12, 80), ppsPow: 5, ppsSpe: 4, ppsMen: 3, ppsSoc: 2 } as unknown as TeamManagementSnapshotRow];
    const v = baueTeamVerlauf({ gameState: gs, data, standRows: rows, viewerOwnerId: null });
    expect(v.saisons[0]!.pp).toEqual({ gesamt: 100, pow: 40, spe: 30, men: 20, soc: 10 });
    // Altes Archiv ohne Aufteilung: ehrlich leer, nichts erfunden.
    expect(v.saisons[1]!.pp).toBeNull();
    expect(v.saisons[2]!.pp).toEqual({ gesamt: 14, pow: 5, spe: 4, men: 3, soc: 2 });
  });

  it("ppAusBereichen: ohne einen einzigen Punkt keine Aufteilung", () => {
    expect(ppAusBereichen({})).toBeNull();
    expect(ppAusBereichen({ pow: 0, spe: null })).toBeNull();
    expect(ppAusBereichen({ pow: 2, spe: 1 })).toEqual({ gesamt: 3, pow: 2, spe: 1, men: 0, soc: 0 });
  });
});

describe("Teamprofil: Kopf der Finanzen", () => {
  it("fremdes Team: Linie aus den Saisonenden plus ein Punkt in der Spanne, keine Prognose, keine Vorstands-Zahlen", () => {
    const k = baueTeamFinanzen(eingabe()).kopf;
    expect(k.linie.map((p) => p.label)).toEqual(["Ende S1", "Ende S2", "Spieltag 2"]);
    expect(k.linie[0]).toMatchObject({ x: 1, wert: 85, von: null });
    const jetzt = k.linie[2]!;
    expect(jetzt.von).not.toBeNull();
    expect(jetzt.bis).not.toBeNull();
    expect(jetzt.x).toBeCloseTo(2.5);
    expect(k.achseBis).toBe(3);
    expect(k.prognoseEnde).toBeNull();
    expect(k.transferBudget).toBeNull();
    expect(k.gehalt.budget).toBeNull();
    expect(k.kasse.exakt).toBe(false);
  });
});
