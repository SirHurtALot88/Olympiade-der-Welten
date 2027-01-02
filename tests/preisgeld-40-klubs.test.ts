/**
 * PREISGELD BIS RANG 40 (02.01.): Die Tabelle hat 32 Ränge. Im Manager Mode (40 Klubs in einer Tabelle) blieben ab Rang 33 Preisgeld,
 * Sponsor-Basis und Rangbonus leer. Die Kurve läuft jetzt flach aus, die Ränge 1 bis 32 bleiben, wie sie waren.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildPrizeMoneyPreview } from "@/lib/season/prize-money-preview";

describe("Preisgeld-Vorschau mit 40 Klubs", () => {
  const vorher = process.env.OLY_LIGA_FORMAT;
  beforeAll(() => {
    process.env.OLY_LIGA_FORMAT = "40";
  });
  afterAll(() => {
    if (vorher === undefined) delete process.env.OLY_LIGA_FORMAT;
    else process.env.OLY_LIGA_FORMAT = vorher;
  });

  it("hat für jeden Rang einen Wert und endet flach auf dem Wert von Rang 32", async () => {
    const persistence = createPersistenceService();
    const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2027-01-02T12:00:00.000Z" } as const;
    const { confirmToken } = previewNewGameSetup(eingabe);
    const angelegt = await applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
    const gs = persistence.getSaveById(angelegt.save.saveId)!.gameState;
    expect(gs.teams).toHaveLength(40);
    const standings = Object.fromEntries(
      gs.teams.map((t, i) => [t.teamId, { ...gs.seasonState.standings[t.teamId], rank: i + 1, points: 100 - i, startplatz: 40 - i }]),
    );
    persistence.saveSingleplayerState(angelegt.save.saveId, { ...gs, seasonState: { ...gs.seasonState, standings } as typeof gs.seasonState });

    const vorschau = await buildPrizeMoneyPreview({ saveId: angelegt.save.saveId, seasonId: gs.season.id, source: "sqlite" }, persistence);
    const nachRang = new Map(vorschau.items.map((item) => [item.rank!, item]));
    for (let rang = 1; rang <= 40; rang += 1) {
      const zeile = nachRang.get(rang)!;
      expect(zeile.prizeMoney, `Rang ${rang}`).not.toBeNull();
      expect(zeile.basisCash, `Rang ${rang}`).not.toBeNull();
      expect(zeile.rankChangePrize.bonusMalus, `Rang ${rang}`).not.toBeNull();
    }
    for (let rang = 33; rang <= 40; rang += 1) expect(nachRang.get(rang)!.prizeMoney).toBe(nachRang.get(32)!.prizeMoney);
    expect(nachRang.get(1)!.prizeMoney!).toBeGreaterThan(nachRang.get(32)!.prizeMoney!);
  }, 180_000);
});
