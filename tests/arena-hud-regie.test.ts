import { describe, expect, it } from "vitest";

import {
  regieAnsageZeile,
  regieEtikettWoerter,
  regieFensterAnteile,
  regieFensterKopf,
  regieKartenAnsicht,
  regieKopfzeile,
} from "@/lib/foundation/battle-arena/arena-hud-regie";

/** TDM-Benchmark P5: die Festlegungen hinter Regie-Feld, kleinem Fenster und Karte (lib/foundation/battle-arena/arena-hud-regie.ts), ohne DOM. */
describe("Arena-HUD Regie: Texte und Masse", () => {
  it("Etiketten werden zu Woertern, ohne Doppelte; Unbekanntes bleibt", () => {
    expect(regieEtikettWoerter(["ko", "comeback"])).toEqual(["Ausschaltung", "dreht die Führung"]);
    expect(regieEtikettWoerter(["atem", "letzter-atem"])).toEqual(["letzter Atem"]);
    expect(regieEtikettWoerter(["ko", "letzter-gegner"])).toEqual(["Ausschaltung", "letzter Gegner"]);
    expect(regieEtikettWoerter(["neu-und-unbekannt"])).toEqual(["neu-und-unbekannt"]);
    expect(regieEtikettWoerter(null)).toEqual([]);
  });

  it("Kopfzeile: Regie mit Einstellung, Ort und Wichtigkeit; Totale ohne Ort; freie Kamera ohne Wichtigkeit", () => {
    expect(regieKopfzeile({ modus: "regie", einstellung: "Nahaufnahme", ortName: "rechte Flanke", wichtigkeit: 8, naehe: "nah" })).toBe("Regie · Nahaufnahme · rechte Flanke · Wichtigkeit 8");
    expect(regieKopfzeile({ modus: "regie", einstellung: "Totale", ortName: "Totale", wichtigkeit: 0, naehe: "weit" })).toBe("Regie · Totale");
    expect(regieKopfzeile({ modus: "frei", einstellung: "Mittel", ortName: "Mitte", wichtigkeit: 0, naehe: "mittel" })).toBe("Freie Kamera · Mittel · Mitte");
  });

  it("Kopf des kleinen Fensters nennt den Ort, sonst nur den Namen", () => {
    expect(regieFensterKopf({ ortName: "linke Flanke" })).toBe("Kleines Fenster · linke Flanke");
    expect(regieFensterKopf(null)).toBe("Kleines Fenster");
  });

  it("Rahmen des kleinen Fensters als Anteil der Leinwand; ausserhalb oder leer gibt nichts", () => {
    const cv = { left: 0, top: 287, width: 1920, height: 728 };
    const r = regieFensterAnteile({ left: 1600, top: 760, width: 312, height: 140 }, cv);
    expect(r).not.toBeNull();
    expect(r!.x).toBeCloseTo(1600 / 1920, 6);
    expect(r!.y).toBeCloseTo((760 - 287) / 728, 6);
    expect(r!.b).toBeCloseTo(312 / 1920, 6);
    expect(r!.h).toBeCloseTo(140 / 728, 6);
    expect(regieFensterAnteile({ left: 1600, top: 100, width: 312, height: 140 }, cv)).toBeNull();
    expect(regieFensterAnteile({ left: 0, top: 0, width: 0, height: 0 }, cv)).toBeNull();
    expect(regieFensterAnteile(null, cv)).toBeNull();
  });

  it("Karte: viewBox ueber den Boden mit Rand", () => {
    const a = regieKartenAnsicht({ umriss: [[0, 0], [14, 7], [5, 11.5], [-9, 4.5]] });
    expect(a.viewBox[0]).toBeLessThan(-9);
    expect(a.viewBox[1]).toBeLessThan(0);
    expect(a.viewBox[0] + a.viewBox[2]).toBeGreaterThan(14);
    expect(a.viewBox[1] + a.viewBox[3]).toBeGreaterThan(11.5);
    expect(a.umriss.split(" ")).toHaveLength(4);
  });

  it("Ansage: der fertige Satz der Engine, sonst nichts", () => {
    expect(regieAnsageZeile({ inSek: 1, text: "in 1,0 s: Schnitt → Mitte, weil X Y ausschaltet", naehe: "nah" })).toBe("in 1,0 s: Schnitt → Mitte, weil X Y ausschaltet");
    expect(regieAnsageZeile(null)).toBeNull();
  });
});
