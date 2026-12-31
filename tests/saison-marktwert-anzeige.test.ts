/**
 * „Marktwert“ vergangener Saisons (31.12.): im Marktwert-Modell nur der mitgeschriebene echte Marktwert, nie der Leistungswert.
 * Ohne Modell bleibt alles wie bisher (dort ist Leistungswert = Marktwert).
 */
import { describe, expect, it } from "vitest";

import { baueLigaZeilen } from "@/app/foundation/team-modern/TeamLiga";

import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { saisonMarktwertFuer } from "@/lib/foundation/saison-marktwert";
import { buildSaisonSpotlight } from "@/lib/foundation/saison-spotlight";
import { baueKarriereSeite } from "@/lib/foundation/spielerprofil-karriere-modell";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { alsSchnappschussErsatz, projiziereSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import { stempleScoutSpannenNeuesSpiel } from "@/lib/resolve/scout-spannen";
import { baueKarriereArchiv, uebernimmKarriereArchiv } from "@/lib/season/karriere-archiv";

const zeile = { playerId: "a", playerName: "A", teamId: "T", teamName: "T", appearances: 3, marketValue: 25, top10Count: 0, mvpCount: 0, disciplineBreakdown: [] };

function schnappschuss(nr: number, marktwerte?: Record<string, number>): SeasonSnapshotRecord {
  return {
    snapshotId: `s${nr}`,
    seasonId: `season-${nr}`,
    seasonName: `Season ${nr}`,
    finalStandings: [],
    teamSnapshots: [],
    playerPerformances: [zeile],
    matchdayResults: [],
    warnings: [],
    karriereArchiv: { version: 1, ausland: [], ausfaelle: [], bank: [], podeste: [], spielBeste: [], ...(marktwerte ? { marktwerte } : {}) },
  } as unknown as SeasonSnapshotRecord;
}

function stand(modell: boolean, snapshots: SeasonSnapshotRecord[]): GameState {
  const gs = {
    season: { id: "season-3", name: "Season 3", currentMatchday: 1, matchdayIds: ["matchday-1"] },
    matchdayState: { matchdayId: "matchday-1" },
    players: [{ id: "a", name: "A", marketValue: 30, injuryHistory: [] }],
    teams: [{ teamId: "T", name: "Team T", shortCode: "T" }],
    disciplines: [],
    rosters: [{ teamId: "T", playerId: "a", salary: 5, contractLength: 2 }],
    transferHistory: [],
    seasonState: { seasonId: "season-3", seasonSnapshots: snapshots, matchdayResults: [] },
  } as unknown as GameState;
  return modell ? (stempleMarktwertModellNeuesSpiel(gs as never) as unknown as GameState) : gs;
}

describe("Marktwert abgeschlossener Saisons", () => {
  it("im Modell: ohne gespeicherten Wert unbekannt, nie der Leistungswert", () => {
    const daten = baueKarriereSeite(stand(true, [schnappschuss(1), schnappschuss(2, { a: 41 })]), "a", { ledger: [] })!;
    expect(daten.zeilen[0]).toMatchObject({ saisonNr: 1, marktwert: null, marktwertFehlt: true });
    expect(daten.zeilen[1]).toMatchObject({ saisonNr: 2, marktwert: 41 });
  });

  it("ohne Modell bleibt der bisherige Wert", () => {
    const daten = baueKarriereSeite(stand(false, [schnappschuss(2, { a: 41 })]), "a", { ledger: [] })!;
    expect(daten.zeilen.find((z) => z.saisonNr === 2)!.marktwert).toBe(25);
  });

  it("die Browser-Kurzfassung trägt den Marktwert mit", () => {
    const ersatz = alsSchnappschussErsatz(projiziereSaisonHistorie([schnappschuss(2, { a: 41 })]))[0]!;
    expect(saisonMarktwertFuer(stand(true, []), ersatz, "a", 25)).toBe(41);
  });

  it("Rückblick: früherer Wert nur, wenn mitgeschrieben; heute der Marktwert statt des Leistungswerts", () => {
    const gs = stand(true, [schnappschuss(1), schnappschuss(2)]);
    const m = buildSaisonSpotlight({ gameState: { ...gs, players: [{ ...gs.players[0]!, classHistory: [{ seasonId: "season-2", previousClassName: "X", className: "Y" }] }] } as GameState, teamId: "T" })!;
    expect(m.marktwertModell).toBe(true);
    expect(m.rows[0]).toMatchObject({ marketValueFrom: null, marketValueDelta: null, marketValueNow: marktwertFuer(gs, gs.players[0]!) });
  });

  it("Saisonabschluss schreibt den echten Marktwert nur im Modell mit; ein Neubau verliert ihn nicht", () => {
    const eingabe = (modell: boolean) => baueKarriereArchiv({ gameState: stand(modell, []), seasonId: "season-3", ledger: [], mitEinsatz: new Set() });
    const gs = stand(true, []);
    const neu = eingabe(true);
    expect(neu.marktwerte).toEqual({ a: Math.round(marktwertFuer(gs, gs.players[0]!) * 100) / 100 });
    expect(neu.bank[0]![3]).toBe(30);
    expect(eingabe(false).marktwerte).toBeUndefined();
    expect(uebernimmKarriereArchiv(neu, eingabe(false))!.marktwerte).toEqual(neu.marktwerte);
  });
});

describe("Alle Teams: Kaderwert", () => {
  it("fremder Kader im Spannen-Spiel nur als Spanne, nie die genaue Saisonstand-Summe", () => {
    const gs = stempleScoutSpannenNeuesSpiel({ ...stand(true, []), scenarioMeta: { gameMode: "battle" } } as never) as unknown as GameState;
    const players = [{ ...gs.players[0]!, marktwertAnzeige: { von: 20, bis: 60, exakt: false } }];
    const z = baueLigaZeilen({
      gameState: { ...gs, players } as GameState,
      standRows: [{ teamId: "T", marketValueTotal: 33.3, rank: 1 } as never],
      rangLiga: new Map(),
      rangAlle: new Map(),
      eigenesTeamId: null,
      darfEigenes: false,
      sponsorNamen: new Map(),
    })[0]!;
    expect(z.kaderMwText).toContain("20");
    expect(z.kaderMw).not.toBe(33.3);
  });
});
