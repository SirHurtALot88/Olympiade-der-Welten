import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// Klangkulisse Zeitfahren (arena-engine/64-10): Auswahl und Deckel aus dem <rein>-Block, ohne Engine.
const quelle = readFileSync(path.join(process.cwd(), "arena-engine", "64-10-zeitfahren-ton.js"), "utf8");
const block = quelle.slice(quelle.indexOf("// <rein>"), quelle.indexOf("// </rein>"));
const rein = new Function(
  `${block}\nreturn {zftBelag,zftDarf,zftNaehe,zftSchrittQuellen,zftPublikum,ZFT_UMGEBUNG,ZFT_QUELLEN};`,
)() as any;

describe("Zeitfahren-Klangkulisse", () => {
  it("Belag: Abschnitt vor Streckentyp vor Gebiet", () => {
    expect(rein.zftBelag("hoellenschlund", null, null)).toBe("stein");
    expect(rein.zftBelag("hoellenschlund", "schnee", "pflaster")).toBe("schnee");
    expect(rein.zftBelag("wuestenpfad", null, "pflaster")).toBe("stein");
    expect(rein.zftBelag("frostpass", null, "dirt")).toBe("erde");
    expect(rein.zftBelag("moorwald", null, null)).toBe("erde");
    expect(rein.zftBelag(null, null, null)).toBe("erde");
  });

  it("jede Umgebungs-Datei liegt im Grundstock", () => {
    for (const dateien of Object.values(rein.ZFT_UMGEBUNG) as Record<string, number>[])
      for (const d of Object.keys(dateien)) expect(existsSync(path.join(process.cwd(), "public/sound/grundstock", d)), d).toBe(true);
    for (const m of block.concat(quelle).matchAll(/"([a-z0-9_]+\.mp3)"/g))
      expect(existsSync(path.join(process.cwd(), "public/sound/grundstock", m[1])), m[1]).toBe(true);
  });

  it("Mindestabstand in Wandzeit je Schluessel (kein Sturm bei 4x)", () => {
    const merker = new Map();
    let n = 0;
    for (let t = 0; t < 10; t += 0.04) if (rein.zftDarf(merker, "schritt", t, 0.17)) n++;
    expect(n).toBeLessThanOrEqual(59);
    expect(rein.zftDarf(merker, "anderer", 9.99, 0.17)).toBe(true);
  });

  it("nur was im Bild ist klingt, nah am lautesten", () => {
    expect(rein.zftNaehe(500, 300, 1000, 600)).toBe(1);
    expect(rein.zftNaehe(1000, 300, 1000, 600)).toBeCloseTo(0.4);
    expect(rein.zftNaehe(-5, 300, 1000, 600)).toBe(0);
  });

  it("Schrittquellen gedeckelt, der Gefilmte zuerst", () => {
    const k = [1, 2, 3, 4].map((id) => ({ id, naehe: id === 4 ? 0 : id / 10 }));
    const q = rein.zftSchrittQuellen(k, 1, rein.ZFT_QUELLEN);
    expect(q.map((x: any) => x.id)).toEqual([1, 3]);
  });

  it("Publikum nur am Start und im Zielanlauf, anschwellend", () => {
    expect(rein.zftPublikum(0.5, false)).toBe(0);
    expect(rein.zftPublikum(0.02, false)).toBeGreaterThan(0);
    expect(rein.zftPublikum(0.98, false)).toBeGreaterThan(rein.zftPublikum(0.85, false));
  });
});
