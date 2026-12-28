/**
 * AUSLAND IN DEN MARKTRUNDEN (Chris 28.12.: „die Regeln gelten für alle, auch im Ausland“; `docs/regeln/ki-marktrunden.md`): die
 * Auslandsklubs bieten in jeder Runde, je Schritt genau einmal, und nur dem Kreis, der in dem Schritt dran ist.
 */
import { describe, expect, it } from "vitest";
import { MARKT_SCHRITT } from "@/lib/ai/ki-markt-runde";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { imNachholFenster } from "@/lib/market/transfer-wechsel-fenster";
import { stempleAuslandMarktNeuesSpiel } from "@/lib/resolve/ausland-markt";
import { stempleAuslandsAngebote } from "@/lib/resolve/auslands-angebote";
import { stempleKiDirektAuslandNeuesSpiel } from "@/lib/resolve/ki-direkt-ausland";
import { stempleSchattenWelt } from "@/lib/resolve/schatten-welt";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { entscheidetMensch, erzeugeAuslandsAngebote, type AuslandsRunde } from "@/lib/schatten/auslands-angebote";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";

/** Neues Spiel mit Welt im Ausland in der Preseason, das erste Team in Menschenhand. */
function stand(): GameState {
  let gs = structuredClone(createSingleplayerGameState()) as GameState;
  gs = { ...gs, scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"], gamePhase: "season_active" };
  gs = stempleKiDirektAuslandNeuesSpiel(stempleAuslandMarktNeuesSpiel(stempleTransferWechsel(stempleAuslandsAngebote(stempleSchattenWelt(gs)))));
  gs = legeSchattenWeltBeiStart(gs);
  const teamId = gs.rosters[0]!.teamId;
  const bisher = gs.seasonState.teamControlSettings ?? {};
  return { ...gs, seasonState: { ...gs.seasonState, teamControlSettings: { ...bisher, [teamId]: { ...bisher[teamId], teamId, controlMode: "manual" } } } as GameState["seasonState"] };
}

const runde = (schritt: keyof typeof MARKT_SCHRITT): AuslandsRunde => ({ schritt, an: MARKT_SCHRITT[schritt].an, ...MARKT_SCHRITT[schritt].ausland! });
const welle = (gs: GameState, schritt: keyof typeof MARKT_SCHRITT) => imNachholFenster(() => erzeugeAuslandsAngebote(gs, "wechsel", runde(schritt)));

describe("Ausland in den Marktrunden", () => {
  it("alle drei Runden und der Deadline Day haben das Ausland, die Saisonende-Wochen nicht", () => {
    for (const schritt of ["auftakt", "runde1", "runde2", "runde3"] as const) expect(MARKT_SCHRITT[schritt].ausland, schritt).toBeDefined();
    expect(MARKT_SCHRITT.abend.ausland).toBeUndefined();
    expect(MARKT_SCHRITT.abschiede.ausland).toBeUndefined();
  });

  it("der Auftakt bietet nur Menschen, der Deadline Day nur der KI, jeder Schritt nur einmal", () => {
    const gs = stand();
    const auftakt = welle(gs, "auftakt");
    expect(auftakt.neu.length).toBeGreaterThan(0);
    expect(auftakt.neu.length).toBeLessThanOrEqual(MARKT_SCHRITT.auftakt.ausland!.welleMax);
    for (const a of auftakt.neu) {
      expect(entscheidetMensch(gs, a.teamId)).toBe(true);
      expect(a).toMatchObject({ marktRunde: "auftakt", fenster: "wechsel", status: "offen" });
      expect(a.betrag).toBeGreaterThan(0);
    }
    expect(welle(auftakt.gameState, "auftakt").neu).toHaveLength(0);

    const zweite = welle(auftakt.gameState, "runde1");
    expect(zweite.neu.length).toBeGreaterThan(0);
    const schon = new Set(auftakt.neu.map((a) => a.playerId));
    expect(zweite.neu.filter((a) => schon.has(a.playerId) && !a.nachgebote)).toHaveLength(0);

    const schluss = welle(zweite.gameState, "runde3");
    expect(schluss.neu.length).toBeGreaterThan(0);
    for (const a of schluss.neu) expect(entscheidetMensch(gs, a.teamId)).toBe(false);
  });
});
