import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { legeScoutAuftragAn, fuehreScoutAuftraegeAus, scoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import { baueScoutAuftraegeAnsicht } from "@/lib/scouting/scout-auftraege-ansicht";
import { SCOUT_AUFTRAG_STUFEN, SCOUT_TEMPO_NEU, scoutAuftragStufe } from "@/lib/scouting/scout-auftrag-tabelle";
import { potenzialSpanne, potenzialText, scoutPotenzialFuer, SCOUT_POTENZIAL_BREITE } from "@/lib/scouting/scout-potenzial";

const TEAM = "M-M";

function spieler(nr: number): Player {
  return {
    id: `p-${nr}`, name: `Spieler ${nr}`, rating: 30 + nr, marketValue: 10 + nr, salaryDemand: 3, className: "Krieger", race: "Mensch",
    alignment: "neutral", gender: "n/a", subclasses: [], traitsPositive: [], traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 }, preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, flavorEn: "", flavorDe: "",
  } as unknown as Player;
}

function spielstand(tempo: "alt" | "neu" | false, buero = 0): GameState {
  const stempel = (format: string) => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "S1", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1", schedule: [], standings: {},
      teamFacilities: { [TEAM]: { facilities: { scouting_office: { level: buero, enabled: true } } } },
      scoutAuftragRegel: stempel("neu"),
      ...(tempo === false ? {} : { scoutTempo: stempel(tempo) }),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 }],
    teamIdentities: [],
    players: Array.from({ length: 40 }, (_, i) => spieler(i + 1)),
    rosters: [{ teamId: TEAM, playerId: "p-1" }],
    playerPotential: Array.from({ length: 40 }, (_, i) => ({ playerId: `p-${i + 1}`, hiddenPotentialScore: 40 + i })),
    contracts: [], transferListings: [], transferHistory: [], logs: [], disciplines: [],
  } as unknown as GameState;
}

const gesichtet = (gs: GameState) => {
  const r = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" } });
  if (!r.ok) throw new Error(r.fehler);
  const nach = fuehreScoutAuftraegeAus(r.gameState, { matchdayId: "md-1", jetzt: "2026-12-18T00:00:00.000Z" });
  return scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet.length;
};

describe("Scout-Tempo (Stempel scoutTempo)", () => {
  it("Tabelle: neues Tempo ist je Stufe höher als das alte und steigt mit dem Office", () => {
    SCOUT_AUFTRAG_STUFEN.forEach((s, i) => expect(SCOUT_TEMPO_NEU[i]!).toBeGreaterThan(s.tempo));
    expect([...SCOUT_TEMPO_NEU].sort((a, b) => a - b)).toEqual([...SCOUT_TEMPO_NEU]);
    expect(scoutAuftragStufe(0, true).tempo).toBe(SCOUT_TEMPO_NEU[0]);
    expect(scoutAuftragStufe(0).tempo).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
  });
  it("ohne Stempel und mit Rückweg „alt“ sichtet ein Auftrag wie bisher, mit „neu“ mehr", () => {
    expect(gesichtet(spielstand(false))).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
    expect(gesichtet(spielstand("alt"))).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
    expect(gesichtet(spielstand("neu"))).toBe(SCOUT_TEMPO_NEU[0]);
    expect(gesichtet(spielstand("neu", 3))).toBe(SCOUT_TEMPO_NEU[3]);
  });
  it("die Seite zeigt dasselbe Tempo, das gebucht wird (gezeigt = gebucht)", () => {
    expect(baueScoutAuftraegeAnsicht(spielstand("neu", 2), TEAM).tempo).toBe(SCOUT_TEMPO_NEU[2]);
    expect(baueScoutAuftraegeAnsicht(spielstand("alt", 2), TEAM).tempo).toBe(SCOUT_AUFTRAG_STUFEN[2]!.tempo);
  });
});

describe("Scout-Potenzial als Spanne", () => {
  it("der wahre Wert liegt immer drin, die Breite folgt der Stufe, Stufe 5 ist genau", () => {
    for (const wahr of [1, 5, 33, 50, 77, 95, 99]) {
      for (const anteil of [0, 0.3, 0.7, 0.99]) {
        for (let stufe = 0; stufe <= 5; stufe += 1) {
          const sp = potenzialSpanne(wahr, stufe, anteil, false);
          expect(sp.von).toBeLessThanOrEqual(wahr);
          expect(sp.bis).toBeGreaterThanOrEqual(wahr);
          expect(sp.bis - sp.von + 1).toBe(SCOUT_POTENZIAL_BREITE[stufe]);
          expect(sp.von).toBeGreaterThanOrEqual(1);
          expect(sp.bis).toBeLessThanOrEqual(100);
        }
      }
    }
    expect(potenzialSpanne(72, 5, 0.4, false)).toEqual({ von: 72, bis: 72, exakt: true });
    expect(potenzialSpanne(72, 0, 0.4, true).exakt).toBe(true);
  });
  it("Nebel: die Mitte verrät den Wert nicht, und die enge Spanne liegt in der breiten", () => {
    const mitten = new Set<number>();
    for (const anteil of [0, 0.25, 0.5, 0.75, 0.99]) {
      const sp = potenzialSpanne(60, 0, anteil, false);
      mitten.add((sp.von + sp.bis) / 2);
      const eng = potenzialSpanne(60, 2, anteil, false);
      expect(eng.von).toBeGreaterThanOrEqual(sp.von);
      expect(eng.bis).toBeLessThanOrEqual(sp.bis);
    }
    expect(mitten.size).toBeGreaterThan(1);
  });
  it("gleiche Spanne bei jedem Ansehen; eigener Kader sieht genau; Talent nur bei klarem Abstand", () => {
    const gs = spielstand("neu");
    const fremd = gs.players.find((p) => p.id === "p-30")!;
    expect(scoutPotenzialFuer(gs, TEAM, fremd, 0)).toEqual(scoutPotenzialFuer(gs, TEAM, fremd, 0));
    const eigen = scoutPotenzialFuer(gs, TEAM, gs.players.find((p) => p.id === "p-1")!, 0)!;
    expect(eigen.exakt).toBe(true);
    expect(potenzialText(eigen)).toBe("40");
    const sp = scoutPotenzialFuer(gs, TEAM, fremd, 0)!;
    expect(sp.talent).toBe(sp.von >= sp.heute + 10);
    expect(scoutPotenzialFuer({ ...gs, playerPotential: [] } as GameState, TEAM, fremd, 0)).toBeNull();
  });
});
