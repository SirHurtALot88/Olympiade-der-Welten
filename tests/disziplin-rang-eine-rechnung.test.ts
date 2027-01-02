// Waechter (02.01.): Kader-Seite (`team-discipline-rank-engine`) und Transfermarkt (`transfermarkt-kaderstaerke`) zeigen je Disziplin
// denselben Liga-Rang. Anlass: Late Bloomers, Time Trial 13 gegen 16, weil der Markt Verletzte wegliess und Gleitkomma-Gleichstaende trennte.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { Discipline, GameState } from "@/lib/data/olyDataTypes";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { baueLigaStaerken, rangGegenLiga } from "@/lib/market/transfermarkt-kaderstaerke";

// Je Team sieben Eignungen; B und C haben dieselbe Summe der besten sechs, aber als Gleitkommazahl nicht bitgleich.
const KADER: Record<string, number[]> = {
  A: [60, 55, 50, 45, 40, 35, 30],
  B: [60.4, 45.4, 44.5, 41.8, 38.3, 34.4, 1],
  C: [48, 46, 46, 42.2, 41.7, 40.9, 1],
  D: [30, 30, 30, 30, 30, 30, 30],
};

describe("ein Disziplin-Rang fuer Kader-Seite und Transfermarkt", () => {
  const teamIds = Object.keys(KADER);
  const spieler = teamIds.flatMap((teamId) => KADER[teamId]!.map((wert, i) => ({ playerId: `${teamId}-${i}`, teamId, ratings: { hockey: wert } })));
  const gameState = {
    season: { id: "season-1" },
    seasonState: {},
    teams: teamIds.map((teamId) => ({ teamId, name: teamId })),
    players: spieler.map((s) => ({ id: s.playerId, disciplineRatings: s.ratings })),
    rosters: spieler.map((s) => ({ playerId: s.playerId, teamId: s.teamId })),
  } as unknown as GameState;

  it("beide Rechnungen liefern je Team denselben Rang", () => {
    const zeilen = buildTeamDisciplineRankRowsFromGameState(gameState, [{ id: "hockey", category: "power" }] as unknown as Discipline[]);
    const staerken = baueLigaStaerken({ spieler, teamIds, disziplinIds: ["hockey"] });
    for (const teamId of teamIds) {
      expect(rangGegenLiga(staerken, teamId, "hockey", staerken[teamId]!.hockey!), teamId).toBe(zeilen.find((z) => z.teamId === teamId)!.disciplineRanks.hockey);
    }
  });

  it("der Transfermarkt laesst in seiner Rang-Rechnung niemanden weg", () => {
    for (const datei of ["app/foundation/transfermarkt-modern/TransfermarktModern.tsx", "app/foundation/transfermarkt-modern/KaderAnsichten.tsx"]) {
      expect(readFileSync(datei, "utf8"), datei).not.toMatch(/ausgeschlossen:/);
    }
  });
});
