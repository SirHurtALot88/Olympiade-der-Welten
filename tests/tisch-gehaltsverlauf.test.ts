import { describe, expect, it } from "vitest";

import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { aufloesungsKostenFuer } from "@/lib/market/abgabe-aufloesung";
import { ausstiegsKosten, gehaltsVerlauf } from "@/lib/market/tisch-gehaltsverlauf";

const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function eintrag(playerId: string, gehaelter: number[]): RosterEntry {
  return {
    id: `r-${playerId}`,
    teamId: "T",
    playerId,
    salary: gehaelter[0],
    contractLength: gehaelter.length,
    contractShape: "balanced",
    yearlySalarySchedule: gehaelter.map((salary, i) => ({ yearIndex: i + 1, seasonOffset: i, label: `Season ${i + 1}`, salary })),
  } as unknown as RosterEntry;
}

function stand(spieltag = 1, rosters: RosterEntry[] = [eintrag("a", [10, 12, 14]), eintrag("b", [5])]): GameState {
  return {
    gamePhase: "season_active",
    season: { id: "season-1", name: "Season 1", currentMatchday: spieltag, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: `md-${spieltag}`, status: "open" },
    teams: [{ teamId: "T", cash: 100 }],
    players: [],
    rosters,
    seasonState: {
      seasonId: "season-1",
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      geldKreislauf: stempel,
      vertragAufloesen: stempel,
      abgabeAufloesung: stempel,
      abgangsRegeln: stempel,
      transferMitte: stempel,
    },
  } as unknown as GameState;
}

describe("Gehaltssumme je Saison", () => {
  it("zählt laufende Verträge je Saison und legt das Angebot obendrauf", () => {
    const saisons = gehaltsVerlauf({ gameState: stand(), teamId: "T", playerId: "neu", plan: [3, 4] });
    expect(saisons.map((s) => s.saison)).toEqual([1, 2, 3, 4, 5]);
    expect(saisons.map((s) => s.summe)).toEqual([18, 16, 14, 0, 0]);
    expect(saisons.map((s) => s.spieler)).toEqual([3, 2, 1, 0, 0]);
  });

  it("ersetzt bei der Verlängerung den alten Vertrag des Spielers", () => {
    const saisons = gehaltsVerlauf({ gameState: stand(), teamId: "T", playerId: "a", plan: [8, 8, 8, 8] });
    expect(saisons.map((s) => s.summe)).toEqual([13, 8, 8, 8, 0]);
  });

  it("beginnt einen Zugang zum Saisonwechsel eine Saison später", () => {
    const saisons = gehaltsVerlauf({ gameState: stand(), teamId: "T", playerId: "neu", plan: [3], neuVersatz: 1 });
    expect(saisons.map((s) => s.neu)).toEqual([0, 3, 0, 0, 0]);
  });
});

describe("Ausstiegskosten", () => {
  const plan = [4, 4, 4];

  it("zieht beim Neuzugang vor der Saisonmitte das halbe erste Jahr ab und markiert es", () => {
    const a = ausstiegsKosten({ gameState: stand(), teamId: "T", plan, neuzugang: true });
    expect(a.art).toBe("aufloesen");
    if (a.art !== "aufloesen") return;
    expect(a.verkaufFrei).toBe(true);
    expect(a.anteil).toBe(0.8);
    expect(a.spalten.map((s) => s.betrag)).toEqual([8, 6.4, 3.2]);
    expect(a.spalten[0]).toMatchObject({ marke: "ab Saisonmitte", ohneAbzug: 9.6 });
    expect(a.spalten[1]!.marke).toBeNull();
  });

  it("rechnet heute genau wie die Buchung der Auflösung", () => {
    const vertrag = eintrag("a", [4, 5, 6]);
    const gameState = stand(1, [vertrag]);
    const a = ausstiegsKosten({ gameState, teamId: "T", plan: [4, 5, 6], neuzugang: false });
    expect(a.art).toBe("aufloesen");
    if (a.art !== "aufloesen") return;
    expect(a.spalten[0]!.betrag).toBe(aufloesungsKostenFuer(gameState, vertrag)!.abfindung);
  });

  it("zieht zum Saisonwechsel nichts ab", () => {
    const a = ausstiegsKosten({ gameState: stand(), teamId: "T", plan, neuzugang: true, neuVersatz: 1 });
    expect(a.art === "aufloesen" && a.spalten[0]).toMatchObject({ betrag: 9.6, marke: null });
  });
});
