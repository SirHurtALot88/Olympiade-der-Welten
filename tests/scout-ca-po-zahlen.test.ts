import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { scoutCaPoZahlen } from "@/lib/scouting/scout-ca-po-zahlen";
import { SCOUT_POTENZIAL_REST } from "@/lib/scouting/scout-potenzial";

const spieler = { id: "p-1", coreStats: { pow: 70, spe: 50, men: 40, soc: 40 } } as unknown as Player;
const stand = (nebelAus = false) =>
  ({ season: { id: "season-1" }, scenarioMeta: { gameMode: "battle", ...(nebelAus ? { scoutingNebelAus: true } : {}) }, playerPotential: [{ playerId: "p-1", hiddenPotentialScore: 72 }], rosters: [] }) as unknown as GameState;

describe("Scouting: CA und PO als Zahlen statt Sterne (19.12.)", () => {
  it("Stufe 0: CA als zehner Bereich, PO als etwa 30 Punkte breite Spanne, nie Sterne", () => {
    const z = scoutCaPoZahlen({ gameState: stand(), player: spieler, scoutingLevel: 0, wissenProzent: 0 });
    expect(z.caText).toMatch(/^\d+–\d+$/);
    const [von, bis] = z.caText!.split("–").map(Number);
    expect(bis! - von!).toBe(9);
    expect(z.poText).toMatch(/^\d+–\d+$/);
    expect(z.poText).not.toMatch(/★/);
  });

  it("mehr Wissen macht die Zahlen schärfer: ab Stufe 5 ist die CA genau, das PO bleibt eine Restspanne (Chris, 21.12.)", () => {
    const grob = scoutCaPoZahlen({ gameState: stand(), player: spieler, scoutingLevel: 2, wissenProzent: 40 });
    const [cv, cb] = grob.caText!.split("–").map(Number);
    expect(cb! - cv!).toBe(4);
    const genau = scoutCaPoZahlen({ gameState: stand(), player: spieler, scoutingLevel: 5, wissenProzent: 10 });
    // PO: nie ganz aufgedeckt, eine Restspanne von SCOUT_POTENZIAL_REST Punkten bleibt, der wahre Wert (72) liegt drin.
    expect(genau.poText).toMatch(/^\d+–\d+$/);
    const [pv, pb] = genau.poText!.split("–").map(Number);
    expect(pb! - pv! + 1).toBe(SCOUT_POTENZIAL_REST);
    expect(pv!).toBeLessThanOrEqual(72);
    expect(pb!).toBeGreaterThanOrEqual(72);
    expect(genau.caText).toMatch(/^\d+$/);
  });

  it("die PO-Spanne enthält immer den wahren Wert und wird bei höherem Wissen schmaler", () => {
    const breite = (w: number) => {
      const [v, b] = scoutCaPoZahlen({ gameState: stand(), player: spieler, scoutingLevel: 1, wissenProzent: w }).poText!.split("–").map(Number);
      expect(v!).toBeLessThanOrEqual(72);
      expect(b!).toBeGreaterThanOrEqual(72);
      return b! - v!;
    };
    expect(breite(0)).toBeGreaterThan(breite(60));
    expect(breite(60)).toBeGreaterThan(breite(80));
  });

  it("ohne Potenzialwert im Spielstand bleibt PO leer (dann gilt die alte Anzeige)", () => {
    const ohne = { ...stand(), playerPotential: [] } as unknown as GameState;
    expect(scoutCaPoZahlen({ gameState: ohne, player: spieler, scoutingLevel: 3 }).poText).toBeNull();
  });
});
