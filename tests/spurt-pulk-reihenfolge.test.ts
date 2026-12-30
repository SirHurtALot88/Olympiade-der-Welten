/**
 * Spurt, freie Lauflinie (30.12., reine Anzeige): der Bild-Versatz des Pulks darf nie eine falsche Reihenfolge zeigen
 * und ist an Ziellinie und Fallgitter null. Geprueft wird der Loeser aus arena-engine/65-03-spurt-iso.js selbst.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const quelle = readFileSync("arena-engine/65-03-spurt-iso.js", "utf8");
const block = quelle.slice(quelle.indexOf("const SPF=Object.freeze"), quelle.indexOf("// Ein Takt je Bild (Huerden und Hatz)"));

type Laeufer = { id: number; x: number; v: number; q0: number; fest: boolean; xd?: number };
const motor = new Function(
  "jetztMs",
  "kernHash",
  "SPURT_NAEHE",
  "rennT",
  "window",
  block + "; return { spiLoese, spiEndeZiel, spiEndeGitter, SPF };",
)(
  (() => { let t = 0; return () => (t += 16); })(),
  (a: number, b: number, c: number) => ((Math.imul(a * 73856093 ^ b * 19349663 ^ c, 83492791) >>> 0) % 1000) / 1000,
  { maxM: 1.4 },
  1,
  { location: { search: "" }, localStorage: { getItem: () => null } },
);

function laufe(ende: (x: number) => number, engen: number[], saat: number, bis: number, nullStellen: (x: number) => boolean) {
  let z = saat;
  const wuerfel = () => (z = (z * 48271) % 2147483647) / 2147483647;
  const feld = Array.from({ length: 12 }, (_, id) => ({ id: id + saat * 100, x: 0, v: 8 + wuerfel() * 3, q0: 0.5 + id * 0.95 }));
  let groesster = 0;
  for (let schritt = 0; schritt < 4000 && feld.some((u) => u.x < bis); schritt++) {
    for (const u of feld) {
      u.v = Math.max(6, Math.min(12, u.v + (wuerfel() - 0.5)));
      u.x += u.v * 0.012;
    }
    const liste: Laeufer[] = feld.map((u) => ({ ...u, fest: false }));
    motor.spiLoese(liste, { B: 11.4, pulk: true, engen, ende });
    for (const a of liste) {
      const off = a.x - a.xd!;
      groesster = Math.max(groesster, off);
      expect(off).toBeGreaterThanOrEqual(-1e-9);
      expect(off).toBeLessThanOrEqual(motor.SPF.versatz + 1e-9);
      if (nullStellen(a.x)) expect(off).toBeCloseTo(0, 9);
      for (const b of liste) if (a.x > b.x) expect(a.xd!).toBeGreaterThanOrEqual(b.xd! - 1e-9);
    }
  }
  return groesster;
}

describe("Spurt-Pulk: Bild-Versatz", () => {
  it("zeigt nie eine falsche Reihenfolge und ist an der Ziellinie null (Huerden)", () => {
    const hindernisse = [28.6, 52.6, 76.6, 100.6, 124.6, 148.6, 172.6];
    let groesster = 0;
    for (let saat = 1; saat <= 5; saat++) groesster = Math.max(groesster, laufe(motor.spiEndeZiel(200), hindernisse, saat, 200, (x) => x >= 192));
    // der Test prueft etwas: es wird wirklich versetzt
    expect(groesster).toBeGreaterThan(1);
  });

  it("ist um jedes Fallgitter herum null (Hatz)", () => {
    const gitter = [150, 300];
    for (let saat = 1; saat <= 5; saat++)
      laufe(motor.spiEndeGitter(gitter), gitter, saat, 300, (x) => gitter.some((g) => x >= g - 4 && x <= g + 6));
  });
});
