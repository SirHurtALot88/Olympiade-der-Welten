import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

// Gemeinsames Best-of (arena-engine/71-09): die reine Auswahl und die Lagekarte, aus dem Modul herausgeschnitten.
const quelle = readFileSync(path.resolve(__dirname, "../arena-engine/71-09-kern-bestof.js"), "utf8");
const stueck = (von: string, bis: string) => quelle.slice(quelle.indexOf(von), quelle.indexOf(bis));
const { BO, boMomente, boFenster, boLageText } = new Function(
  stueck("const BO=Object.freeze", "let bo=null") +
    stueck("function boMomente", "// ---- ANZEIGE") +
    "return {BO,boMomente,boFenster,boLageText};",
)();

const T = 60;
const CFG = { lauf: 7, klar: 12 };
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
    expect(boFenster(boMomente(spiel(100, 5), 100 * T, CFG), 100 * T, T)).toEqual([{ von: 0, bis: 100 * T }]);
  });

  it("kuerzt ein langes Spiel auf hoechstens rund zwei Minuten samt Karten, mit Anfang und Schluss", () => {
    for (const jede of [3, 12, 60]) {
      const f = boFenster(boMomente(spiel(250, jede), 250 * T, CFG), 250 * T, T);
      expect(f[0].von).toBe(0);
      expect(f[f.length - 1].bis).toBe(250 * T);
      expect(dauer(f) + (f.length - 1) * BO.karte).toBeLessThanOrEqual(120);
      for (let i = 1; i < f.length; i++) expect(f[i].von).toBeGreaterThan(f[i - 1].bis);
    }
  });

  it("zeigt Fuehrungswechsel, Ausgleich und den entscheidenden Lauf vor allem anderen", () => {
    // Viele kleine Momente, dann ab Sekunde 150 von 17:17 zehn Punkte am Stueck.
    const p: Probe[] = [];
    for (let s = 0; s <= 250; s++) {
      const a = Math.min(17, Math.floor(s / 8)) + (s >= 150 ? Math.min(10, Math.floor((s - 148) / 2) * 2) : 0);
      p.push({ n: s * T, a, b: Math.min(17, Math.floor((s + 4) / 8)), v: 0, w: [s % 7] });
    }
    const { momente } = boMomente(p, 250 * T, CFG);
    expect(momente.filter((m: { art: string }) => m.art === "entscheidung")).toHaveLength(1);
    const f = boFenster(boMomente(p, 250 * T, CFG), 250 * T, T);
    for (const s of [150, 152, 154, 156, 158]) expect(f.some((x: { von: number; bis: number }) => x.von <= s * T && x.bis >= s * T)).toBe(true);
  });

  it("zeigt nach der Entscheidung nur noch eine Szene und den Schluss", () => {
    const p: Probe[] = [];
    for (let s = 0; s <= 240; s++) p.push({ n: s * T, a: [20, 40, 60].filter((x) => s >= x).length, b: 0, v: 0, w: [s % 5 === 0 ? s : 0] });
    const f = boFenster(boMomente(p, 240 * T, { lauf: 2, klar: 3 }), 240 * T, T);
    expect(f.filter((x: { von: number }) => x.von > 63 * T).length).toBeLessThanOrEqual(2);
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

// Spoiler-Waechter: der Vorlauf rechnet das ganze Spiel. Danach darf nichts davon sichtbar sein (Pausentafel mit Endstand, Stand, Merker).
describe("Best-of verraet das Ergebnis nicht", () => {
  const mockups = path.resolve(__dirname, "../public/mockups");
  const liste = [...stueck("const BO_DISZ", "// Alle Zeiten").matchAll(/"([a-z-]+)":\{ein/g)].map((m) => m[1]);

  it.each(liste)("%s", async (disziplin) => {
    const skripte = ladeMotorSkripte(mockups);
    const kontext = baueMotorKontext();
    try {
      kontext.fenster.__olyArenaKader = { heim: [], gast: [], aufstellung: {}, mutatoren: [] };
      skripte.rezepte.runInContext(kontext.fenster);
      skripte.engine.runInContext(kontext.fenster);
      for (let i = 0; i < 100 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
      const motor = kontext.fenster.__arena as unknown as { bestofProbe: (d: string) => Record<string, unknown> };
      const r = motor.bestofProbe(disziplin);
      expect(r).toMatchObject({ stand: [0, 0], done: false, pause: false, merker: 0, endeVorgemerkt: false });
      expect((r.endstand as number[])[0] + (r.endstand as number[])[1]).toBeGreaterThan(0);
    } finally {
      kontext.aufraeumen();
    }
  }, 120_000);
});
