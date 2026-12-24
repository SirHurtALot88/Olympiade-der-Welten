import { describe, expect, it } from "vitest";

import { kaderBekannteKarte, sichtbareBekannte } from "@/lib/beziehungen/kader-bekannte";
import type { SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";

const e = (laufend: number) => ({ laufend, narbe: 0 });
const stand: SpielerBeziehungenStand = {
  version: 1,
  von: {
    // Kader: a, b. Kandidaten: x (beide Richtungen), y (nur Gegensicht), z (nur Fremd).
    a: { x: e(35), b: e(50), z: e(5) },
    b: { x: e(-70) },
    x: { a: e(-20) },
    y: { b: e(40) },
  },
};
const name = (id: string) => id.toUpperCase();
const karte = () => kaderBekannteKarte(stand, ["a", "b"]);

describe("Bekannte im Kader", () => {
  it("ohne Stand nichts", () => {
    expect(kaderBekannteKarte(null, ["a"])).toBeNull();
    expect(sichtbareBekannte(null, () => true, name)).toBeNull();
  });

  it("verdeckt die Gegensicht: nur die eigene Sicht, reine Gegensicht taucht nicht auf", () => {
    const sicht = sichtbareBekannte(karte(), () => false, name)!;
    expect([...sicht.keys()]).toEqual(["x"]);
    expect(sicht.get("x")!.map((b) => [b.mateId, b.eigene, b.gegen, b.gegenVerdeckt, b.freund])).toEqual([
      ["b", "erzfeind", null, true, false],
      ["a", "freund", null, true, true],
    ]);
  });

  it("zeigt gescoutet beide Richtungen, Kader-interne Paare nie", () => {
    const sicht = sichtbareBekannte(karte(), () => true, name)!;
    expect([...sicht.keys()].sort()).toEqual(["x", "y"]);
    expect(sicht.get("x")!.find((b) => b.mateId === "a")).toMatchObject({ eigene: "freund", gegen: "reibung", gegenVerdeckt: false, freund: true });
    expect(sicht.get("y")![0]).toMatchObject({ mateId: "b", eigene: null, gegen: "freund", stufe: "freund" });
  });
});
