/** Ruhestaendler zwischen Karriereende und Wiedergeburt: auch unsere Klubs duerfen sie nicht verpflichten. */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { ruhestaendlerIds } from "@/lib/alter/karriere-aus-lesen";
import { freieSpielerKennungen, listLocalTransfermarktFreeAgents, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";

function mitRuhestand(gs: GameState, playerId: string, wiedergeboren: boolean): GameState {
  const entscheidungen = [{ playerId, teamId: null, alter: 38, zusatzJahre: 1, chance: 0.2, ende: true }];
  return { ...gs, seasonState: { ...gs.seasonState, karriereBuch: { seasonId: gs.season.id, saison: 1, spieltag: 10, ausgefuehrt: true, wiedergeboren, entscheidungen } } };
}

describe("Ruhestaendler am Markt unserer Klubs", () => {
  it("wer seine letzte Saison noch spielt, ist kein Ruhestaendler", () => {
    const frisch = createFreshSeasonOneGameState();
    const gs = mitRuhestand(frisch, frisch.players[0]!.id, false);
    const laeuft = { ...gs, seasonState: { ...gs.seasonState, karriereBuch: { ...gs.seasonState.karriereBuch!, ausgefuehrt: false } } };
    expect(ruhestaendlerIds(laeuft).size).toBe(0);
  });

  it.each([[false], [true]])("wiedergeboren=%s", (wiedergeboren) => {
    const frisch = createFreshSeasonOneGameState();
    const vergeben = new Set(frisch.rosters.map((r) => r.playerId));
    const id = frisch.players.find((p) => !vergeben.has(p.id))!.id;
    const saveId = `ruhestand-${wiedergeboren}`;
    createSaveRepository().saveGameState({ saveId, gameState: mitRuhestand(frisch, id, wiedergeboren) });
    const teamId = frisch.teams[0]!.teamId;
    const vorschau = previewLocalTransfermarktBuy({ saveId, seasonId: frisch.season.id, teamId, playerId: id, transferSource: "economy_invariant_test_buy" });
    const liste = listLocalTransfermarktFreeAgents({ saveId, seasonId: frisch.season.id, teamId, limit: 5000 }).items.map((i) => i.playerId);
    const kennungen = freieSpielerKennungen({ saveId, teamId });
    expect({ gesperrt: vorschau.blockingReasons.includes("unverkaeuflich"), inListe: liste.includes(id), beiKi: kennungen.includes(id) }).toEqual(
      wiedergeboren ? { gesperrt: false, inListe: true, beiKi: true } : { gesperrt: true, inListe: false, beiKi: false },
    );
  });
});
