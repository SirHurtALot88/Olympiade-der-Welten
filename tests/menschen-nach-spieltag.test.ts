import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { MENSCHEN_SCHRITTE, menschenNachSpieltag } from "@/lib/season/menschen-nach-spieltag";

const kontext = { saveId: "s", matchdayId: "md-2", gewertet: 2, naechster: 3 };

function spielstand(teile: string[] | null, gebucht?: string[]) {
  return {
    seasonState: {
      seasonId: "season-2",
      ...(teile ? { menschenRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
      ...(gebucht ? { menschenGebucht: gebucht } : {}),
    },
  } as unknown as GameState;
}

describe("Spur Menschen nach dem Spieltag", () => {
  it("feste Reihenfolge; ein Spiel ohne den jeweiligen Teil bleibt gleich", () => {
    expect(MENSCHEN_SCHRITTE.map((s) => s.name)).toEqual(["beziehungen", "gespraech", "presse", "presse-geruechte", "form", "derby", "reisen", "ansage", "herausforderung", "moral-verhalten", "karriere-vorzeichen", "chronik", "bewaehrung"]);
    const gs = spielstand(["anderes"]);
    for (const { schritt } of MENSCHEN_SCHRITTE) expect(schritt(gs, kontext)).toBe(gs);
  });

  it("ohne Stempel oder ohne Teile: dieselbe Referenz", () => {
    const ohne = spielstand(null);
    expect(menschenNachSpieltag(ohne, kontext)).toBe(ohne);
    const leer = spielstand([]);
    expect(menschenNachSpieltag(leer, kontext)).toBe(leer);
  });

  it("ein doppelt abgeschlossener Spieltag bucht nur einmal, alte Saisons fallen aus der Liste", () => {
    const lauf = vi.fn((gs: GameState) => gs);
    const schritte = [{ name: "test", schritt: lauf }];
    const einmal = menschenNachSpieltag(spielstand(["derby"], ["season-1:md-2", "season-2:md-1"]), kontext, schritte);
    expect(einmal.seasonState.menschenGebucht).toEqual(["season-2:md-1", "season-2:md-2"]);
    expect(menschenNachSpieltag(einmal, kontext, schritte)).toBe(einmal);
    expect(lauf).toHaveBeenCalledTimes(1);
  });

  it("eine Stoerung in einem Schritt haelt die anderen nicht auf", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const danach = vi.fn((gs: GameState) => gs);
    menschenNachSpieltag(spielstand(["derby"]), kontext, [
      { name: "kaputt", schritt: () => { throw new Error("x"); } },
      { name: "danach", schritt: danach },
    ]);
    expect(danach).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
