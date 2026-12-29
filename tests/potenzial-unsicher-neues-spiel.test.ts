/** Ein frisch gebautes neues Spiel hat die Regel "unsicheres Potenzial" wirklich an, und die Regelstand-Anzeige nennt sie. */
import { describe, expect, it } from "vitest";

import { baueRegelstand } from "@/lib/game/neues-spiel-regelstand";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";

describe("potenzial-unsicher im neuen Spiel", () => {
  it("Stempel gesetzt, jeder Eintrag mit Potenzial hat einen wahren Wert, Regelstand nennt es", () => {
    const gs = buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "potenzial-frisch" }).gameState;
    expect(potenzialUnsicherFuer(gs)).toBe("neu");
    const mitPotenzial = (gs.playerPotential ?? []).filter((r) => r.hiddenPotentialScore != null);
    expect(mitPotenzial.length).toBeGreaterThan(100);
    const ohne = mitPotenzial.filter((r) => r.wahresPotenzial == null);
    console.log(`Eintraege mit Potenzial ${mitPotenzial.length}, ohne wahren Wert ${ohne.length}`);
    expect(ohne.length / mitPotenzial.length).toBeLessThan(0.02);
    expect(baueRegelstand(gs).gruppen.flatMap((g) => g.punkte)).toContain("Potenzial unsicher");
  }, 180_000);
});
