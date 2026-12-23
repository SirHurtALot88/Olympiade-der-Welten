import { describe, expect, it } from "vitest";

import { ueberblickKartenRaster } from "@/lib/foundation/ueberblick-kartenraster";

describe("Kartenraster im Teamprofil fremder Kader", () => {
  it("bringt 12 bis 18 Spieler in 1920- und 2560-Flächen unter, ohne Karten zu Streifen zu machen", () => {
    for (const [breite, hoehe] of [
      [1000, 640],
      [1350, 900],
    ]) {
      for (let n = 12; n <= 18; n += 1) {
        const { spalten, zeilen } = ueberblickKartenRaster(n, breite, hoehe);
        expect(spalten * zeilen).toBeGreaterThanOrEqual(n);
        expect(spalten * (zeilen - 1)).toBeLessThan(n);
        const verhaeltnis = (breite - 8 * (spalten - 1)) / spalten / ((hoehe - 8 * (zeilen - 1)) / zeilen);
        expect(verhaeltnis).toBeGreaterThan(0.4);
        expect(verhaeltnis).toBeLessThan(1.3);
      }
    }
  });

  it("liefert auch ohne gemessene Fläche ein brauchbares Raster", () => {
    expect(ueberblickKartenRaster(13, 0, 0)).toEqual({ spalten: 7, zeilen: 2 });
    expect(ueberblickKartenRaster(16, 0, 0)).toEqual({ spalten: 6, zeilen: 3 });
  });
});
