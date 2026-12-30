import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// Gemeinsames Best-of (arena-engine/71-09): die reine Auswahl und die Lagekarte, aus dem Modul herausgeschnitten.
const quelle = readFileSync(path.resolve(__dirname, "../arena-engine/71-09-kern-bestof.js"), "utf8");
const stueck = (von: string, bis: string) => quelle.slice(quelle.indexOf(von), quelle.indexOf(bis));
const { BO, boMomente, boFenster, boLageText } = new Function(
  stueck("const BO=Object.freeze", "let bo=null") +
    stueck("function boMomente", "// ---- ANZEIGE") +
    "return {BO,boMomente,boFenster,boLageText};",
)();

const T = 60;
type Probe = { n: number; a: number; b: number; v: number; w: number[] };
// Ein Spiel von `sekunden`, alle `jede` Sekunden faellt abwechselnd ein Punkt.
const spiel = (sekunden: number, jede: number): Probe[] => {
  const aus: Probe[] = [];
  for (let n = 0, i = 0; n <= sekunden * T; n += T / 2, i++) {
    const tore = Math.floor(n / T / jede);
    aus.push({ n, a: Math.ceil(tore / 2), b: Math.floor(tore / 2), v: 0, w: [i % 7] });
  }
  return aus;
};
const dauer = (f: { von: number; bis: number }[]) => f.reduce((a, x) => a + (x.bis - x.von) / T, 0);

describe("gemeinsames Best-of", () => {
  it("laesst kurze Spiele ganz", () => {
    expect(boFenster(boMomente(spiel(100, 5), 100 * T), 100 * T, T)).toEqual([{ von: 0, bis: 100 * T }]);
  });

  it("kuerzt ein langes Spiel auf hoechstens rund zwei Minuten samt Karten, mit Anfang und Schluss", () => {
    for (const jede of [3, 12, 60]) {
      const f = boFenster(boMomente(spiel(250, jede), 250 * T), 250 * T, T);
      expect(f[0].von).toBe(0);
      expect(f[f.length - 1].bis).toBe(250 * T);
      expect(dauer(f) + (f.length - 1) * BO.karte).toBeLessThanOrEqual(120);
      for (let i = 1; i < f.length; i++) expect(f[i].von).toBeGreaterThan(f[i - 1].bis);
    }
  });

  it("gewichtet eine neue Fuehrung hoeher als den Ausbau", () => {
    const p = [0, 1, 2].map((i) => ({ n: i * T, a: i ? 1 : 0, b: 0, v: 0, w: [] }));
    p[2].a = 2;
    const m = boMomente(p, 100 * T);
    expect(m[0].g).toBeGreaterThan(m[1].g);
  });

  it("nennt Stand, Fuehrung und Abstand in Worten", () => {
    const e = { ein: "Tor", mehr: "Toren" };
    expect(boLageText([2, 0], ["A", "B"], e, [1, 0])).toEqual({
      stands: "A 2 : 0 B",
      fuehrt: "A führt mit 2 Toren",
      inzwischen: "Seit der letzten Szene: A +1, B +0",
    });
    expect(boLageText([1, 1], ["A", "B"], e, [1, 1])).toEqual({ stands: "A 1 : 1 B", fuehrt: "Gleichstand", inzwischen: "" });
  });
});
