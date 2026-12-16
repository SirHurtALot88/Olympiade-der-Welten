import { describe, expect, it } from "vitest";

import { absoluteStufenKlasse } from "@/lib/foundation/stufen-farbe";

// Chris, 16.12.: Attribute 0 bis 100 nach fester Skala, nicht nach der Liga-Verteilung.
// 46 und 47 sind Mittelfeld (gelb), nicht blau; blau erst ab 80.
describe("absolute Stufenfarbe für Attribute", () => {
  it("hält 46 und 47 im Mittelfeld", () => {
    expect(absoluteStufenKlasse(46)).toBe("sf-gelb");
    expect(absoluteStufenKlasse(47)).toBe("sf-gelb");
  });
  it("vergibt Blau erst ab 80", () => {
    expect(absoluteStufenKlasse(79)).toBe("sf-gruen");
    expect(absoluteStufenKlasse(80)).toBe("sf-blau");
    expect(absoluteStufenKlasse(95)).toBe("sf-blau");
  });
  it("stuft unten nach Rot", () => {
    expect(absoluteStufenKlasse(44)).toBe("sf-orange");
    expect(absoluteStufenKlasse(29)).toBe("sf-rot");
  });
  it("leer ohne Wert", () => {
    expect(absoluteStufenKlasse(null)).toBe("");
    expect(absoluteStufenKlasse(undefined)).toBe("");
  });
});
