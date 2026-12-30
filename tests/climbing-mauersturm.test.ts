/**
 * CLIMBING "MAUERSTURM" (Rechnung, 30.12., docs/design/climbing-format-30-12.md, docs/regeln/abnahme-arena.md) -- Node-Motor, kein Chromium.
 * Je Teamgroesse 2..6: ein Seil je Team, jeder klettert UND verteidigt genau einmal, Wurfvorrat, Seil hoechstens 3 m, Kontakte nur bei Naehe,
 * gleiche Saat = gleiches Ergebnis. Dazu Spiegel-Fairness (gleiche Kader auf beiden Seiten).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Spieler = { n: string; d: Record<string, number> };
type Eintrag = {
  t: number; phase: number; art: string; a: number; z: number; ax: number | null; ay: number | null; zx: number | null; zy: number | null;
  abstand: number | null; b: number; waffe?: string; stand?: number[]; wx?: number; wy?: number; seite?: number; kletterer?: number[];
  verteidiger?: number[]; vorrat?: Record<string, number>; flug?: number; radius?: number; hub?: number;
};
type Messung = {
  zeit: number; dauern: number[]; seilMax: number; seiten: number[]; protokoll: Eintrag[];
  phasen: { seite: number; seil: number; kletterer: string[]; verteidiger: string[] }[];
  laeufer: { id: number; n: string; seite: number; seilNr: number; hoehe: number; wert: number; verletzt: boolean }[];
};
type Arena = {
  bahnFlags: (neu?: unknown) => Record<string, unknown>;
  kaderSetzen: (kader: { heim: Spieler[]; gast: Spieler[] }) => void;
  spieleBahn: (d: string, saat: number) => { seiten: number[] };
  mauersturmMessung: () => Messung;
  wertungsModus: (r: unknown) => unknown;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie: { heim: Spieler[]; gast: Spieler[] }[] = JSON.parse(
  readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"),
).varianten;
const beste = (l: Spieler[], k: number) => [...l].sort((x, y) => y.d.climbing - x.d.climbing).slice(0, k);
const mitZusatz = (l: Spieler[], z: string) => l.map((p) => ({ ...p, n: `${p.n} ${z}` }));

let kontext: ReturnType<typeof baueMotorKontext>;
let A: Arena;

function lauf(heim: Spieler[], gast: Spieler[], saat: number): { seiten: number[]; m: Messung } {
  A.kaderSetzen({ heim, gast });
  const erg = A.spieleBahn("climbing", saat);
  return JSON.parse(JSON.stringify({ seiten: erg.seiten, m: A.mauersturmMessung() }));
}

beforeAll(async () => {
  const skripte = ladeMotorSkripte(MOCKUPS);
  kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: familie[0].heim.slice(0, 6), gast: familie[0].gast.slice(0, 6), aufstellung: {}, mutatoren: [], seedByDisciplineId: {} });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 5000 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  A = kontext.fenster.__arena as Arena;
  A.bahnFlags({ climbingFormat: "mauersturm" });
}, 120_000);

afterAll(() => kontext?.aufraeumen());

const WAFFEN = ["stein", "oel", "fass", "bienen", "balken"];
const abstandVon = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
/** Arten, die bei jeder Teamgroesse in 60 Spielen vorkommen muessen. */
const HAEUFIG = ["durchgang", "rat", "wurf", "treffer", "vorbei", "warnung", "ausweichen", "schild", "raeuberleiter", "zug", "halt", "rast", "leiter", "ende"];
/** Seltene Arten: ueber alle Teamgroessen zusammen. */
const SELTEN = ["oben", "zurueck", "zurueck_treffer", "abriss", "sturz", "verletzt", "kappen", "kappen_rot"];
const gesehen = new Set<string>();

describe.each([2, 3, 4, 5, 6])("Mauersturm mit %i je Seite", (k) => {
  const heim = () => beste(familie[0].heim, k);
  const gast = () => beste(familie[0].gast, k);

  it("Durchgangsplan: ein Seil je Team, jeder klettert und verteidigt genau einmal, hoechstens 50 s", () => {
    const { m } = lauf(heim(), gast(), 4711);
    expect(m.phasen.length).toBe(2);
    expect(m.phasen.map((p) => p.seite)).toEqual([0, 1]);
    for (const seite of [0, 1]) {
      const namen = (seite === 0 ? heim() : gast()).map((p) => p.n).sort();
      expect([...m.phasen[seite].kletterer].sort(), `klettert ${seite}`).toEqual(namen);
      expect([...m.phasen[1 - seite].verteidiger].sort(), `verteidigt ${seite}`).toEqual(namen);
    }
    expect(m.laeufer.length).toBe(2 * k);
    expect(m.dauern.length).toBe(2);
    for (const d of m.dauern) expect(d).toBeLessThanOrEqual(50.05);
  });

  it("Wurfvorrat: begrenzt, mit der Teamgroesse skaliert, nie ueberzogen", () => {
    for (let s = 0; s < 20; s += 1) {
      const { m } = lauf(heim(), gast(), 200 + s * 7919);
      for (const phase of [1, 2]) {
        const start = m.protokoll.find((e) => e.phase === phase && e.art === "durchgang")!;
        expect(start.vorrat).toEqual({ stein: 6 * k, oel: Math.ceil(k / 2), fass: Math.ceil(0.4 * k), bienen: Math.ceil(0.4 * k), balken: Math.ceil(0.4 * k) });
        for (const w of WAFFEN) {
          const wuerfe = m.protokoll.filter((e) => e.phase === phase && e.art === "wurf" && e.waffe === w).length;
          expect(wuerfe, `${w} Phase ${phase}`).toBeLessThanOrEqual(start.vorrat![w]);
        }
      }
    }
  });

  it("Live-Stand: vor dem eigenen Klettern 0 m, auch wer oben verteidigt; letzter Stand = Endstand", () => {
    const { seiten, m } = lauf(heim(), gast(), 4711);
    const staende = m.protokoll.filter((e) => e.art === "durchgang" || e.art === "ende");
    expect(staende.length).toBe(m.phasen.length * 2);
    expect(staende[0].stand).toEqual([0, 0]);
    expect(staende[1].stand![1], "Gast hat im ersten Durchgang noch nicht geklettert").toBe(0);
    expect(staende[2].stand![1], "Gast hat beim Start des zweiten Durchgangs noch nicht geklettert").toBe(0);
    // Beim Start eines Durchgangs zaehlt genau, was beim Ende des vorigen stand.
    for (let i = 2; i < staende.length; i += 2) expect(staende[i].stand).toEqual(staende[i - 1].stand);
    expect(staende[staende.length - 1].stand).toEqual(seiten);
  });

  it("Seil hoechstens 3 m, Kontakte nur bei echter Naehe, Antworten der Kletterer", () => {
    const arten = new Set<string>();
    for (let s = 0; s < 60; s += 1) {
      const { m } = lauf(heim(), gast(), 100 + s * 7919);
      expect(m.seilMax).toBeLessThanOrEqual(3.001);
      for (const e of m.protokoll) {
        arten.add(e.art);
        gesehen.add(e.art);
        const info = JSON.stringify(e);
        expect(e.b, info).toBeTypeOf("number");
        if (e.art === "rat" || e.art === "wurf" || e.art === "treffer" || e.art === "vorbei") expect(WAFFEN, info).toContain(e.waffe);
        if (e.art === "wurf") {
          // Zu zweit (oel, balken) nur mit Partner in <= 1,5 m; alle anderen ohne.
          if (e.waffe === "oel" || e.waffe === "balken") {
            expect(e.b, info).toBeGreaterThanOrEqual(0);
            expect(e.abstand!, info).toBeLessThanOrEqual(1.501);
          } else expect(e.b, info).toBe(-1);
        }
        if (e.art === "treffer") {
          if (e.waffe === "balken") {
            expect(Math.abs(e.zx! - e.wx!), info).toBeLessThanOrEqual(1.501);
            expect(Math.abs(e.zy! - e.wy!), info).toBeLessThanOrEqual(0.501);
          } else {
            const radius = { stein: 0.6, oel: 0.8, fass: 1.3, bienen: 1.1 }[e.waffe as "stein"];
            expect(abstandVon(e.zx!, e.zy!, e.wx!, e.wy!), info).toBeLessThanOrEqual(radius + 0.001);
          }
        }
        if (e.art === "warnung") expect(abstandVon(e.ax!, e.ay!, e.zx!, e.zy!), info).toBeLessThanOrEqual(3.001);
        if (e.art === "schild") expect(abstandVon(e.ax!, e.ay!, e.zx!, e.zy!), info).toBeLessThanOrEqual(1.001);
        if (e.art === "raeuberleiter") {
          expect(e.zy! - e.ay!, info).toBeGreaterThanOrEqual(0.199);
          expect(e.zy! - e.ay!, info).toBeLessThanOrEqual(1.201);
          expect(Math.abs(e.ax! - e.zx!), info).toBeLessThanOrEqual(1.001);
        }
        if (e.art === "zurueck") {
          expect(e.ay!, info).toBeGreaterThanOrEqual(10 - 0.001);
          expect(Math.abs(e.ax! - e.zx!), info).toBeLessThanOrEqual(2.001);
        }
        if (e.art === "zurueck_treffer") expect(e.abstand!, info).toBeLessThanOrEqual(2.001);
        if (e.art === "kappen" || e.art === "kappen_rot") {
          expect(e.ay).toBe(12);
          expect(e.abstand).toBeLessThanOrEqual(0.8);
        }
        if (e.art === "leiter") {
          expect(e.zy!).toBeGreaterThanOrEqual(8.6);
          expect(Math.abs(e.ax! - e.zx!)).toBeLessThanOrEqual(1.001);
        }
        if (e.art === "zug" || e.art === "halt" || e.art === "abriss") expect(abstandVon(e.ax!, e.ay!, e.zx!, e.zy!), info).toBeLessThanOrEqual(3.001);
      }
    }
    expect(HAEUFIG.filter((a) => !arten.has(a))).toEqual([]);
  }, 60_000);

  it("gleiche Saat = gleiches Ergebnis und Protokoll", () => {
    const a = lauf(heim(), gast(), 31);
    lauf(heim(), gast(), 32);
    expect(lauf(heim(), gast(), 31)).toEqual(a);
  });

  it("Spiegel-Fairness: dieselben Spieler auf beiden Seiten, keine Seite bevorzugt", () => {
    const h = mitZusatz(heim(), "A");
    const g = mitZusatz(heim(), "B");
    const siege = [0, 0];
    const meter = [0, 0];
    const n = 120;
    for (let s = 0; s < n; s += 1) {
      const { seiten } = lauf(h, g, 1337 + s * 7919);
      meter[0] += seiten[0] / n;
      meter[1] += seiten[1] / n;
      if (seiten[0] !== seiten[1]) siege[seiten[0] > seiten[1] ? 0 : 1] += 1;
    }
    const anteilHeim = siege[0] / (siege[0] + siege[1]);
    expect(anteilHeim).toBeGreaterThan(0.36);
    expect(anteilHeim).toBeLessThan(0.64);
    expect(Math.abs(meter[0] - meter[1]) / Math.max(meter[0], meter[1])).toBeLessThan(0.04);
  }, 120_000);
});

describe("Mauersturm: seltene Aktionen", () => {
  it("jede Aktionsart kommt vor (alle Teamgroessen zusammen)", () => {
    for (let s = 0; s < 150 && !SELTEN.every((a) => gesehen.has(a)); s += 1) {
      for (const k of [4, 6]) for (const e of lauf(beste(familie[0].heim, k), beste(familie[0].gast, k), 90_000 + s * 7919).m.protokoll) gesehen.add(e.art);
    }
    expect(SELTEN.filter((a) => !gesehen.has(a))).toEqual([]);
  }, 120_000);
});

describe("Mauersturm in Solo-Duelle-Spielen", () => {
  it("bucht wie im Teamspiel die Hoehenmeter, keine Duellpunkte", () => {
    const heim = beste(familie[0].heim, 4);
    const gast = beste(familie[0].gast, 4);
    const team = lauf(heim, gast, 99);
    A.wertungsModus({ climbing: "solo" });
    try {
      expect([...lauf(heim, gast, 99).seiten]).toEqual(team.seiten);
    } finally {
      A.wertungsModus(null);
    }
  });
});

describe("Mauersturm: Schalter im Motor", () => {
  it("bleibt ohne ausdrueckliches Flag aus", () => {
    A.bahnFlags({ climbingFormat: null });
    try {
      expect(A.bahnFlags().climbingFormat).toBe("canyon");
    } finally {
      A.bahnFlags({ climbingFormat: "mauersturm" });
    }
  });
});
