import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reine Anzeige (arena-engine/64-11): Schwaeche-Stufen und Spruchwahl, direkt aus dem Modul ausgefuehrt.
const quelle = readFileSync(path.resolve(__dirname, "../arena-engine/64-11-zeitfahren-schwaeche.js"), "utf8");
const teil = (von: string, bis: string) => quelle.slice(quelle.indexOf(von), quelle.indexOf(bis));
const M = new Function(
  teil("const ZF_SW=", "const zfSwRn=") + "return { zfSwStufeVon, zfSwSpruch, ZF_SW_SPRUCH, ZF_SW_TON };",
)() as {
  zfSwStufeVon: (rf: number, leer: boolean, alt?: number) => number;
  zfSwSpruch: (art: string, pers: string, zahl: number, zuletzt: string[]) => string;
  ZF_SW_SPRUCH: Record<string, Record<string, string[]>>;
  ZF_SW_TON: Record<string, string>;
};

describe("Zeitfahren: Schwaeche an der Figur", () => {
  it("stuft nach Kraft ab: frisch, muede, am Ende, eingebrochen", () => {
    expect(M.zfSwStufeVon(0.8, false)).toBe(0);
    expect(M.zfSwStufeVon(0.3, false)).toBe(1);
    expect(M.zfSwStufeVon(0.1, false)).toBe(2);
    expect(M.zfSwStufeVon(0.6, true)).toBe(3);
  });
  it("flackert nicht an der Schwelle", () => {
    expect(M.zfSwStufeVon(0.47, false, 1)).toBe(1);
    expect(M.zfSwStufeVon(0.47, false, 0)).toBe(0);
    expect(M.zfSwStufeVon(0.17, false, 2)).toBe(2);
    expect(M.zfSwStufeVon(0.6, false, 2)).toBe(0);
  });
});

describe("Zeitfahren: Rufe", () => {
  it("bietet je Lage und Ton 4 bis 6 Zeilen und kennt jede Persoenlichkeit", () => {
    for (const art of Object.keys(M.ZF_SW_SPRUCH))
      for (const ton of ["hart", "treu", "still"]) {
        const n = M.ZF_SW_SPRUCH[art][ton].length;
        expect(n).toBeGreaterThanOrEqual(4);
        expect(n).toBeLessThanOrEqual(6);
      }
    for (const p of ["draufgaenger", "duellant", "schleicher", "beschuetzer", "bollwerk", "opportunist"]) expect(M.ZF_SW_TON[p]).toBeTruthy();
  });
  it("waehlt deterministisch und wiederholt die letzten Zeilen nicht", () => {
    expect(M.zfSwSpruch("rivale", "duellant", 0.42, [])).toBe(M.zfSwSpruch("rivale", "duellant", 0.42, []));
    const zuletzt: string[] = [];
    for (let i = 0; i < 4; i++) {
      const s = M.zfSwSpruch("rivale", "duellant", 0.42, zuletzt);
      expect(zuletzt).not.toContain(s);
      zuletzt.push(s);
    }
  });
});
