/**
 * GROSSE STAFFEL: Gebiet je Spiel aus dem Zeitfahr-Baukasten (18.12.). Wortlauttest auf den Quelltext (die Zeichnung läuft nur im Browser):
 * (a) 84-03 liest die Gebiete aus ZFH_GEBIET statt feste Dateinamen, (b) jedes Gebiet des Baukastens mit Boden und Wegstreifen
 * hat die Dateien, die die Staffel braucht, (c) die Welt streut aus der Saat des Rennens.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const wurzel = process.cwd();
const zeichnen = readFileSync(path.join(wurzel, "arena-engine/84-03-staffel-gross-zeichnen.js"), "utf8");
const welt = readFileSync(path.join(wurzel, "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");

describe("Große Staffel: Gebiet je Spiel", () => {
  it("liest die Gebiete aus dem Baukasten, keine festen Wüstenpfad-Dateien", () => {
    expect(zeichnen).toContain("ZFH_GEBIET");
    expect(zeichnen).toContain("sgzGebietWaehlen");
    expect(zeichnen).not.toMatch(/welten\/zf-wuestenpfad\//);
    expect(zeichnen).not.toMatch(/zf-requisiten\/wuestenpfad/);
  });
  it("die Welt streut aus der Saat des Rennens", () => {
    expect(zeichnen).toMatch(/function sgzWeltBauen\(kurs,saat\)/);
    expect(zeichnen).toContain("sgzWeltBauen(S.kurs,S.saat)");
    expect(zeichnen).toContain("sgzWeltBauen(a.S.kurs,a.S.saat)");
  });
  it("jedes Gebiet mit fertigem Wegstreifen hat Boden, Weg, Requisiten und breites Tor auf der Platte", () => {
    const ordner = /const ZFH_ORDNER=\{([^}]*)\}/.exec(welt)![1]!;
    const gebiete = [...ordner.matchAll(/(\w+):"(zf-[\w-]+)"/g)].map((m) => ({ id: m[1]!, dir: m[2]! }));
    expect(gebiete.length).toBeGreaterThanOrEqual(3);
    for (const g of gebiete) {
      for (const f of [`welten/${g.dir}/boden.png`, `welten/${g.dir}/weg.png`, `welten/zf-strecken/${g.id}/tor_8.png`, `welten/zf-requisiten/${g.id}/zuschauer.png`.replace("zuschauer", "baum_a")]) {
        expect(existsSync(path.join(wurzel, "public/sprites", f)), f).toBe(true);
      }
    }
  });
});
