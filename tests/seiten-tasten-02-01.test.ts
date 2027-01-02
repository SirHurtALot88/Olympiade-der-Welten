import { describe, expect, it } from "vitest";

import { nachbarReiter, pfeilFuerBuchstabe } from "@/lib/foundation/seiten-tasten";
import { blaetterReihe, kennungenAus } from "@/lib/foundation/spieler-reihe";

describe("Seiten-Tasten (Chris 02.01.)", () => {
  it("W A S D sind die Pfeile, mit Zusatztaste nicht", () => {
    expect(["w", "a", "S", "d"].map((key) => pfeilFuerBuchstabe({ key }))).toEqual(["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]);
    expect(pfeilFuerBuchstabe({ key: "w", ctrlKey: true })).toBeNull();
    expect(pfeilFuerBuchstabe({ key: "t" })).toBeNull();
  });

  it("Reiter laufen im Kreis, ohne aktiven Reiter passiert nichts", () => {
    expect(nachbarReiter(4, 3, true)).toBe(0);
    expect(nachbarReiter(4, 0, false)).toBe(3);
    expect(nachbarReiter(4, -1, true)).toBeNull();
    expect(nachbarReiter(1, 0, true)).toBeNull();
  });

  it("das Profil blättert durch die Liste, aus der man kam, sonst durch den Kader", () => {
    const zeile = (attribut: string, id: string) => ({ getAttribute: (name: string) => (name === attribut ? id : null) });
    const liste = kennungenAus([zeile("data-player-id", "c"), zeile("data-spieler-id", "a"), zeile("data-player-id", "c")]);
    expect(liste).toEqual(["c", "a"]);
    expect(blaetterReihe("a", ["x", "a"], liste)).toEqual(["c", "a"]);
    expect(blaetterReihe("x", ["x", "a"], liste)).toEqual(["x", "a"]);
  });
});
