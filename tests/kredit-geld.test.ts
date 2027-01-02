/** Chris 01.01.: ein Kredit fuellt weder Puffer noch Ueberzug, er ist voll fuer Transfers und Gebaeude da (`lib/finance/kredit-geld.ts`). */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { kreditGeldStand } from "@/lib/finance/kredit-geld";
import { applyEarlyPayoff, originateLoan } from "@/lib/finance/loan-service";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";

const TEAM = "A-A";

/** Saison 3, Kasse 200 C, Topf durch fruehere Kaeufe weit ueberzogen. */
function ueberzogen(): GameState {
  const gs = createFreshSeasonOneGameState();
  return {
    ...gs,
    // Voller Kader, damit keine Kaderpflicht-Freigabe dazwischenfunkt.
    rosters: [...gs.rosters.filter((r) => r.teamId !== TEAM), ...Array.from({ length: 16 }, (_, i) => ({ id: `r${i}`, teamId: TEAM, playerId: `p${i}`, salary: 1 }) as never)],
    season: { ...gs.season, id: "season-3" },
    seasonState: { ...gs.seasonState, boardConfidence: { [TEAM]: { value: 3 } as never } },
    teams: gs.teams.map((t) => (t.teamId === TEAM ? { ...t, cash: 200 } : t)),
    transferHistory: [{ id: "alt-kauf", seasonId: "season-3", transferType: "buy", toTeamId: TEAM, playerId: "p1", fee: 4000 } as never],
  };
}

function mitKredit(gs: GameState, betrag = 15) {
  const r = originateLoan(gs, { borrowerTeamId: TEAM, principal: betrag, termSeasons: 5 }, { execute: true });
  expect(r.reason).toBeNull();
  return r;
}

function ausgeben(gs: GameState, betrag: number, seasonId = gs.season.id): GameState {
  return {
    ...gs,
    teams: gs.teams.map((t) => (t.teamId === TEAM ? { ...t, cash: t.cash - betrag } : t)),
    transferHistory: [...gs.transferHistory, { id: `k-${seasonId}-${betrag}`, seasonId, transferType: "buy", toTeamId: TEAM, playerId: "p2", fee: betrag } as never],
  };
}

const topf = (gs: GameState) => berechneVorstandBudgetStand(gs, TEAM).investition;

describe("Kreditgeld", () => {
  it("ist trotz Ueberzug voll frei und hebt das Gehaltsbudget nicht", () => {
    const vorher = ueberzogen();
    expect(topf(vorher).frei).toBe(0);
    const nach = mitKredit(vorher).gameState;
    expect(topf(nach).frei).toBe(15);
    expect(topf(nach).freiAbloese).toBe(15);
    expect(berechneVorstandBudgetStand(nach, TEAM).gehalt.frei).toBe(berechneVorstandBudgetStand(vorher, TEAM).gehalt.frei);
  });

  it("wird zuerst verbraucht, nur einmal, und laeuft ueber den Saisonwechsel weiter", () => {
    const nach = ausgeben(mitKredit(ueberzogen()).gameState, 6);
    expect(topf(nach).frei).toBe(9);
    const naechste = { ...nach, season: { ...nach.season, id: "season-4" } };
    expect(kreditGeldStand(naechste, TEAM).offen).toBe(9);
    expect(kreditGeldStand(ausgeben(naechste, 20), TEAM).offen).toBe(0);
  });

  it("vorzeitig zurueckgezahlt ist es weg", () => {
    const kredit = mitKredit(ausgeben(ueberzogen(), 0));
    const zurueck = applyEarlyPayoff(kredit.gameState, kredit.loan!.loanId, { execute: true });
    expect(zurueck.ok).toBe(true);
    expect(kreditGeldStand(zurueck.gameState, TEAM).offen).toBe(0);
    expect(kreditGeldStand(ausgeben(zurueck.gameState, 5), TEAM).verbrauchtImTopf).toBe(0);
  });

  it("Saison-Kredit und Rueckweg geben keinen Posten", () => {
    const saison = originateLoan(ueberzogen(), { borrowerTeamId: TEAM, principal: 5, termSeasons: 5 }, { execute: true, emergency: true });
    expect(saison.loan!.kreditGeld).toBeUndefined();
    process.env.OLY_KREDIT_GELD = "alt";
    try {
      expect(mitKredit(ueberzogen()).loan!.kreditGeld).toBeUndefined();
    } finally {
      delete process.env.OLY_KREDIT_GELD;
    }
  });
});
