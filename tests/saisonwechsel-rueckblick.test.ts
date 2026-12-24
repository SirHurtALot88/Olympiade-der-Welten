/**
 * 23.12.: Käufe im Transferfenster zum Saisonwechsel tragen noch die alte Saison-Id. Sie dürfen „Bester Transfer“ und
 * „Lieblingsspieler gehalten“ der abgelaufenen Saison nicht mehr ändern (im echten Stand wechselte der Sieger).
 */
import { describe, expect, it } from "vitest";

import { saisonzielAnzeige } from "@/lib/board/saisonziel-anzeige";
import { LIEBLING_ZIEL_ID } from "@/lib/board/vorstand-ziele-erweitert";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildSeasonReview, rueckblickRangfolgen } from "@/lib/season/season-review-service";

const ABSCHLUSS = "2026-12-23T11:00:00.000Z";

function staende() {
  const gs = createPersistenceService().createFreshSeasonOneSave({ saveId: "rueckblick-wechsel", name: "rueckblick" }).gameState;
  const [inSaison, imFenster, gehalten] = gs.players.filter((p) => (p.marketValue ?? 0) > 0);
  const teamId = gs.teams[0]!.teamId;
  const kauf = (playerId: string, fee: number, happenedAt: string, transferType: "buy" | "sell" = "buy") =>
    ({
      id: `${transferType}-${playerId}`,
      playerId,
      seasonId: gs.season.id,
      seasonLabel: gs.season.name,
      transferType,
      fromTeamId: transferType === "sell" ? teamId : null,
      toTeamId: transferType === "buy" ? teamId : null,
      fee,
      salary: 1,
      marketValue: 100,
      remainingContractLength: 2,
      happenedAt,
    }) satisfies TransferHistoryEntry;
  const basis: GameState = { ...gs, transferHistory: [kauf(inSaison!.id, 50, "2026-12-20T10:00:00.000Z")] };
  // Im Fenster: ein viel besseres Geschäft und der Verkauf eines Spielers aus dem Kader.
  const liebling = gehalten!.id;
  // Der Liebling war bis zum Verkauf im Kader, jetzt nicht mehr.
  const nachFenster: GameState = {
    ...basis,
    rosters: basis.rosters.filter((r) => r.playerId !== liebling),
    transferHistory: [
      ...basis.transferHistory,
      kauf(imFenster!.id, 1, "2026-12-23T12:00:00.000Z"),
      kauf(liebling, 30, "2026-12-23T12:00:00.000Z", "sell"),
    ],
  };
  const archiv = { seasonId: gs.season.id, status: "completed", archivedAt: ABSCHLUSS, teams: [], finalStandings: [], playerPerformances: [] };
  const mit = (feld: "seasonSnapshots" | "foundationSeasonHistory"): GameState => ({
    ...nachFenster,
    seasonState: { ...nachFenster.seasonState, [feld]: [archiv] as never },
  });
  return { teamId, inSaison: inSaison!.id, liebling, server: mit("seasonSnapshots"), browser: mit("foundationSeasonHistory") };
}

describe("Rückblick nach dem Fenster zum Saisonwechsel", () => {
  it("Käufe nach dem Abschluss ändern „Bester Transfer“ nicht, auf dem Server wie im Browser", () => {
    const s = staende();
    for (const gs of [s.server, s.browser]) {
      expect(rueckblickRangfolgen(gs).best_transfer).toEqual([s.inSaison]);
      expect(buildSeasonReview(gs).awards.find((a) => a.awardId === "best_transfer")?.winnerId).toBe(s.inSaison);
    }
  }, 120_000);

  it("ein Verkauf im Saisonwechsel macht „Lieblingsspieler gehalten“ nicht rückgängig", () => {
    const s = staende();
    const row = { objectiveId: LIEBLING_ZIEL_ID, status: "open", targetValue: s.liebling };
    for (const gs of [s.server, s.browser]) {
      // „gehalten“ gibt es nur unter der alten Regel (Stempel `lieblingZiel` „alt“).
      const alt: GameState = { ...gs, seasonState: { ...gs.seasonState, lieblingZiel: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" }] } } };
      expect(saisonzielAnzeige({ gameState: alt, teamId: s.teamId, row, abgerechnet: true }).wort).toBe("gehalten");
      // Neue Regel (verlängern): auch hier ändert der Verkauf im Fenster nichts, er war nicht verlängert.
      expect(saisonzielAnzeige({ gameState: gs, teamId: s.teamId, row, abgerechnet: true }).wort).toBe("nicht verlängert");
    }
  }, 120_000);
});
