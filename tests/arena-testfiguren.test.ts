import { describe, expect, it } from "vitest";

import type { ArenaSpieler } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { spielerHatFigur, tauscheSpielerOhneFigur, waehleFigurSpenderTeams } from "@/lib/foundation/battle-arena/arena-testfiguren";

// Testarena (16.12.): nur Spieler mit PixelLab-Figur treten an. "a-kalya" und "abu-t" haben eine Figur im Index, "kahl-*" nicht.
const sp = (id: string, tdm: number): ArenaSpieler =>
  ({ id, n: id.toUpperCase(), c: "", r: "", sub: [], tp: [], tn: [], d: { tdm }, groesse: null, a: {} }) as unknown as ArenaSpieler;

describe("Testarena: Spieler ohne Figur tauschen", () => {
  it("erkennt Figuren ueber den Figuren-Index", () => {
    expect(spielerHatFigur("a-kalya")).toBe(true);
    expect(spielerHatFigur("kahl-1")).toBe(false);
  });

  it("tauscht kahle Spieler gegen den staerkenaehnlichsten Spender, nie doppelt", () => {
    const belegt = new Set<string>();
    const heim = tauscheSpielerOhneFigur([sp("kahl-1", 80), sp("kahl-2", 40)], [sp("a-kalya", 45), sp("abu-t", 78)], belegt);
    expect(heim.map((s) => s.id)).toEqual(["abu-t", "a-kalya"]);
    const gast = tauscheSpielerOhneFigur([sp("kahl-3", 50)], [sp("a-kalya", 45), sp("abu-t", 78)], belegt);
    expect(gast.map((s) => s.id)).toEqual(["kahl-3"]);
  });

  it("laesst Spieler mit Figur und denselben Kader ohne Tausch unveraendert", () => {
    const kader = [sp("a-kalya", 50)];
    expect(tauscheSpielerOhneFigur(kader, [sp("abu-t", 50)], new Set())).toBe(kader);
  });

  it("waehlt Spender-Teams nach Figurenzahl und lässt die gezeigten Teams aus", () => {
    const gs = {
      rosters: [
        { teamId: "A", playerId: "a-kalya" },
        { teamId: "B", playerId: "abu-t" },
        { teamId: "B", playerId: "a-kalya" },
        { teamId: "C", playerId: "kahl-1" },
      ],
    } as never;
    expect(waehleFigurSpenderTeams(gs, ["A"])).toEqual(["B"]);
  });
});
