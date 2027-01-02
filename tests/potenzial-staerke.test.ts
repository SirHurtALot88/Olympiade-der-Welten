/** 02.01.: Potenzial und Wachstum rechnen auf einer Skala (Stempel `potenzialStaerke`, nur neue Spiele). */
import { describe, expect, it } from "vitest";

import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import { buildPlayerPotentialRecordsForSave } from "@/lib/progression/player-potential-service";
import { potenzialStaerkeFuer } from "@/lib/resolve/potenzial-staerke";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";

const spiel = () => buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "potenzial-staerke" }).gameState;

describe("Potenzial auf der Trainingsskala", () => {
  it("neues Spiel: kein Potenzial liegt unter der Stärke, mit der das Wachstum rechnet", () => {
    const gs = spiel();
    expect(gs.seasonState.potenzialStaerke).toBe("neu");
    const spielerVon = new Map(gs.players.map((p) => [p.id, p] as const));
    const zuTief = (records: NonNullable<typeof gs.playerPotential>) =>
      records.filter((r) => {
        const staerke = potenzialStaerkeFuer(gs, spielerVon.get(r.playerId)!)!;
        return r.hiddenPotentialScore < Math.min(99, staerke) - 0.5;
      }).length;
    expect(zuTief(gs.playerPotential!)).toBe(0);
    // Gegenprobe ohne Stempel: dieselbe Welt hat den Fehler.
    const ohne = buildPlayerPotentialRecordsForSave({ saveId: "potenzial-staerke", players: gs.players, gameState: { ...gs, seasonState: { ...gs.seasonState, potenzialStaerke: undefined } } });
    expect(zuTief(ohne)).toBeGreaterThan(gs.players.length / 10);
  }, 180_000);

  it("Rückweg: kein Stempel, Stärke wie vorher aus den Kernwerten", () => {
    process.env.OLY_POTENZIAL_STAERKE = "alt";
    try {
      const gs = spiel();
      expect(gs.seasonState.potenzialStaerke).toBeUndefined();
      const p = gs.players[0]!;
      expect(potenzialStaerkeFuer(gs, p)).toBe(computeCurrentAbilityScore(p.coreStats));
    } finally {
      delete process.env.OLY_POTENZIAL_STAERKE;
    }
  }, 180_000);
});
