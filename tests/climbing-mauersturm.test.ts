/**
 * CLIMBING "MAUERSTURM" (Rechnung, 30.12., docs/design/climbing-format-30-12.md, docs/regeln/abnahme-arena.md) -- Node-Motor, kein Chromium.
 * Je Teamgroesse 2..6: zwei Burgen gleichzeitig, ein Werfer je Burg beim Gegner, neutrale Schiris, Wurfvorrat, Seil hoechstens 3 m, Kontakte nur bei Naehe,
 * gleiche Saat = gleiches Ergebnis. Dazu Spiegel-Fairness (gleiche Kader auf beiden Seiten).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Spieler = { n: string; d: Record<string, number> };
type Eintrag = {
  t: number; burg: number; schiri?: boolean; art: string; a: number; z: number; ax: number | null; ay: number | null; zx: number | null; zy: number | null;
  abstand: number | null; b: number; waffe?: string; stand?: number[]; wx?: number; wy?: number; seite?: number; kletterer?: number[];
  werfer?: number; schiris?: number[]; vorrat?: Record<string, number>; flug?: number; radius?: number; hub?: number;
};
type Messung = {
  zeit: number; dauern: number[]; seilMax: number; seiten: number[]; protokoll: Eintrag[];
  burgen: { seite: number; kletterer: string[]; werfer: string | null; schiris: number }[];
  laeufer: { id: number; n: string; seite: number; seilNr: number; werfer: boolean; hoehe: number; wert: number; verletzt: boolean }[];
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
const HAEUFIG = ["start", "rat", "wurf", "treffer", "vorbei", "ausweichen", "leiter", "rast", "ende"];
/** Mit Seilpartner (ab 3 je Seite). */
const HAEUFIG_SEIL = ["warnung", "schild", "raeuberleiter", "zug", "halt"];
/** Seltene Arten: ueber alle Teamgroessen zusammen. */
const SELTEN = ["oben", "zurueck", "zurueck_treffer", "abriss", "sturz", "verletzt", "kappen", "kappen_rot"];
const gesehen = new Set<string>();

describe.each([2, 3, 4, 5, 6])("Mauersturm mit %i je Seite", (k) => {
  const heim = () => beste(familie[0].heim, k);
  const gast = () => beste(familie[0].gast, k);

  it("zwei Burgen: je Seite ein Werfer beim Gegner, alle anderen klettern, ein Lauf von hoechstens 90 s", () => {
    const { m } = lauf(heim(), gast(), 4711);
    expect(m.burgen.map((b) => b.seite)).toEqual([0, 1]);
    for (const seite of [0, 1]) {
      const namen = (seite === 0 ? heim() : gast()).map((p) => p.n).sort();
      const eigene = [...m.burgen[seite].kletterer, m.burgen[1 - seite].werfer!].sort();
      expect(eigene, `Seite ${seite}: klettert oder wirft`).toEqual(namen);
      expect(m.burgen[seite].kletterer.length).toBe(k - 1);
      expect(m.burgen[seite].schiris).toBe(k >= 5 ? 2 : k >= 3 ? 1 : 0);
    }
    expect(m.laeufer.length).toBe(2 * k);
    expect(m.laeufer.filter((l) => l.werfer).map((l) => l.hoehe)).toEqual([0, 0]);
    expect(m.dauern.length).toBe(1);
    expect(m.dauern[0]).toBeLessThanOrEqual(90.05);
  });

  it("Schiris: beide Burgen bekommen zur selben Zeit denselben Wurf", () => {
    for (let s = 0; s < 10; s += 1) {
      const { m } = lauf(heim(), gast(), 300 + s * 7919);
      const je = [0, 1].map((b) => m.protokoll.filter((e) => e.burg === b && e.art === "wurf" && e.schiri));
      if (k === 2) {
        expect(je[0].length + je[1].length).toBe(0);
        continue;
      }
      const n = Math.min(je[0].length, je[1].length);
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i += 1) expect([je[0][i].t, je[0][i].waffe]).toEqual([je[1][i].t, je[1][i].waffe]);
    }
  });

  it("Wurfvorrat des Werfers: begrenzt, mit der Zahl der Kletterer skaliert, nie ueberzogen", () => {
    for (let s = 0; s < 20; s += 1) {
      const { m } = lauf(heim(), gast(), 200 + s * 7919);
      for (const burg of [0, 1]) {
        const start = m.protokoll.find((e) => e.burg === burg && e.art === "start")!;
        const c = k - 1;
        expect(start.vorrat).toEqual({ stein: 12 + 2 * c, oel: 1 + Math.ceil(0.5 * c), fass: 1 + Math.ceil(0.4 * c), bienen: 1 + Math.ceil(0.4 * c), balken: 1 + Math.ceil(0.4 * c) });
        for (const w of WAFFEN) {
          const wuerfe = m.protokoll.filter((e) => e.burg === burg && e.art === "wurf" && !e.schiri && e.waffe === w).length;
          expect(wuerfe, `${w} Burg ${burg}`).toBeLessThanOrEqual(start.vorrat![w]);
        }
      }
    }
  });

  it("Stand: Start 0:0, Ende = gebuchtes Ergebnis", () => {
    const { seiten, m } = lauf(heim(), gast(), 4711);
    for (const e of m.protokoll.filter((x) => x.art === "start")) expect(e.stand).toEqual([0, 0]);
    expect(m.protokoll[m.protokoll.length - 1].art).toBe("ende");
    expect(m.protokoll[m.protokoll.length - 1].stand).toEqual(seiten);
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
          expect(e.b, info).toBe(-1);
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
          expect(e.ay!, info).toBeGreaterThanOrEqual(8 - 0.001);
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
    expect([...HAEUFIG, ...(k > 2 ? HAEUFIG_SEIL : [])].filter((a) => !arten.has(a))).toEqual([]);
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
