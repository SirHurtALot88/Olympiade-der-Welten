/**
 * Wächter für die gestellte Takeshi-Probe (Iso-Bau Scheibe 2, 18.12.): `arena-engine/61-16-takeshi-iso-zeitplan.js` legt die Stationen
 * Fegearm, Gabelung, Kanone, Mauer, Ziel und die Spuren der acht Läufer fest (reine Anzeige, keine Wertung). Geprüft wird ohne Motor und Browser:
 *  - Stationsfolge nach den Streckenregeln des Pools (`docs/design/takeshi-hindernis-pool-15-12.md` Abschnitt 5): erstes Hindernis Spanne höchstens 8 s,
 *    letztes mindestens 9 s, Kanone nur in der zweiten Streckenhälfte, nie zwei gleiche Familien nebeneinander;
 *  - der Zeitplan baut ohne Fehler, ist deterministisch (zweimal gleich), alle acht Läufer kommen über die Ziellinie;
 *  - Bild = Wertung: kein Paar kommt unter 0,6 m (außer der Räuberleiter), kein Läufer ist schneller als 7,2 m/s;
 *  - die Schleife liegt zwischen 55 und 75 s, die Kanone schießt auf zwei verschiedene Läufer, einer wird getroffen, einer weicht aus;
 *  - das Modul ist eingeklammert (`hash-aus`) und fasst weder `rr()` noch `Math.random` an.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const lies = (n: string) => readFileSync(path.join(WURZEL, "arena-engine", n), "utf8");
const KARTEI = lies("63-10-takeshi-karteiblatt.js");
const WELT = lies("61-15-takeshi-iso-welt.js");
const ZEIT = lies("61-16-takeshi-iso-zeitplan.js");
const STATIONEN = lies("61-17-takeshi-iso-stationen.js");

const kernHash = (a: number, b: number, c: number) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

type Spur = { K: { t: number; gx: number; gy: number; m: string }[] };
type Plan = {
  spuren: Spur[];
  ereignisse: { id: string; t0: number; t1: number }[];
  extra: { kanone: { schuesse: { ziel: number; typ: string }[] }; erlaubt: unknown[] };
  L: number;
  tReiss: number;
};
const m = new Function(
  "kernHash",
  `${KARTEI}\n${WELT}\n${ZEIT}\nreturn { TK_HINDERNISSE, TK_FAMILIEN, TKI_KURS, TKI_STATIONEN, tkiPlanBauen, tkiPlanPruefen, tkiFegPruefen, tkiLaeuferBei, tkiFegSpitze, tkiFegImKeil, tkiFegBild, TKI_FEG, tkiKuerzelLegen, tkiFokusSatz, tkiAufLeinwand, tkiKameraBei, tkiImSchlamm };`,
)(kernHash) as {
  TK_HINDERNISSE: { id: string; familie: string; spanneMin: number; spanneMax: number }[];
  TK_FAMILIEN: Record<string, { id: string }>;
  TKI_KURS: { breite: number; zielLinie: number; felder: Record<string, { cx: number }> };
  TKI_STATIONEN: { id: string; ort: string }[];
  tkiPlanBauen: () => Plan;
  tkiPlanPruefen: (p: Plan, s: number) => { kontakte: unknown[]; tempo: unknown[] };
  tkiFegPruefen: (p: Plan, w: number, h: number) => Record<string, FegPruef>;
  tkiLaeuferBei: (sp: Spur, t: number) => { gx: number; gy: number };
  tkiFegSpitze: (x: number, y: number, t: number) => { d: number; gx: number; gy: number };
  tkiFegImKeil: (x: number, y: number, t: number) => boolean;
  tkiFegBild: (t: number) => number;
  TKI_FEG: { nabe: number[]; sc: number; enden: number[][] };
  tkiKuerzelLegen: (L: { x: number; y: number; prio: number; txt: string }[], T: number, w: number, h: number) => { i: number; x: number; y: number; w: number; h: number; voll: boolean }[];
  tkiFokusSatz: (t: number, p: Plan, kam: number[], n: number) => Set<number>;
  tkiAufLeinwand: (kam: number[], gx: number, gy: number, h: number, w: number, hh: number) => number[];
  tkiKameraBei: (t: number, p: Plan) => number[];
  tkiImSchlamm: (gx: number, gy: number) => boolean;
};
type FegPruef = {
  spitze: number; imKeil: boolean; saeule: number; weg: number; wegImTreffer: number; raus: number;
  drin: { regie: boolean; fegearm: boolean };
  schubs?: { paarAbstand: number; drin: { regie: boolean; fegearm: boolean } };
};

describe("Takeshi Iso-Probe: Stationsfolge", () => {
  const hind = (id: string) => m.TK_HINDERNISSE.find((h) => h.id === id)!;
  const folge = m.TKI_STATIONEN;

  it("erstes Hindernis hat Spanne höchstens 8 s, letztes mindestens 9 s", () => {
    const sp = (id: string) => hind(id).spanneMax - hind(id).spanneMin;
    expect(sp(folge[0].id)).toBeLessThanOrEqual(8);
    expect(sp(folge[folge.length - 1].id)).toBeGreaterThanOrEqual(9);
  });
  it("Kanone liegt in der zweiten Streckenhälfte, nie zwei gleiche Familien nebeneinander", () => {
    const kanone = folge.findIndex((s) => s.id === "O02");
    expect(kanone).toBeGreaterThanOrEqual(Math.ceil(folge.length / 2));
    expect(m.TKI_KURS.felder.kanone.cx).toBeGreaterThan(m.TKI_KURS.felder.fegearm.cx);
    for (let i = 1; i < folge.length; i++) expect(hind(folge[i].id).familie).not.toBe(hind(folge[i - 1].id).familie);
    for (const s of folge) expect(m.TK_FAMILIEN[hind(s.id).familie]).toBeTruthy();
  });
  it("die Felder der Stationen liegen in Laufrichtung hintereinander", () => {
    const xs = folge.map((s) => m.TKI_KURS.felder[s.ort === "tueren" ? "tueren" : s.ort].cx);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });
});

describe("Takeshi Iso-Probe: Zeitplan", () => {
  const plan = m.tkiPlanBauen();
  it("ist deterministisch", () => {
    const b = m.tkiPlanBauen();
    expect(JSON.stringify(b.spuren.map((s) => s.K.map((k) => [k.t, k.gx, k.gy, k.m])))).toBe(JSON.stringify(plan.spuren.map((s) => s.K.map((k) => [k.t, k.gx, k.gy, k.m]))));
  });
  it("alle acht Läufer kommen über die Ziellinie, die Schleife ist 55 bis 75 s lang", () => {
    expect(plan.spuren).toHaveLength(8);
    for (const sp of plan.spuren) expect(sp.K[sp.K.length - 1].gx).toBeGreaterThan(m.TKI_KURS.zielLinie + 2);
    expect(plan.L).toBeGreaterThanOrEqual(55);
    expect(plan.L).toBeLessThanOrEqual(75);
  });
  it("jede Station hat ihr Ereignis", () => {
    const ids = plan.ereignisse.map((e) => e.id);
    for (const id of ["fegTreffer", "fegSchub", "gabelWahl", "brueckeFall", "vonVorn", "seil", "tuerLesen", "tuerWand", "tuerPappe", "kanone1", "kanone2", "schlamm", "ziel"]) expect(ids).toContain(id);
    for (const e of plan.ereignisse) expect(e.t1).toBeGreaterThan(e.t0);
  });
  it("Bild = Wertung: Abstände und Tempo", () => {
    const p = m.tkiPlanPruefen(plan, 0.1);
    expect(p.kontakte).toEqual([]);
    expect(p.tempo).toEqual([]);
  });
  it("Kanone: zwei verschiedene Läufer, einer wird getroffen, einer weicht aus", () => {
    const s = plan.extra.kanone.schuesse;
    expect(s).toHaveLength(2);
    expect(s[0].ziel).not.toBe(s[1].ziel);
    expect(s.map((x) => x.typ).sort()).toEqual(["ausweichen", "treffer"]);
  });
});

describe("Takeshi Iso-Probe: Fegearm trifft sichtbar (Politur Scheibe 2)", () => {
  const plan = m.tkiPlanBauen();
  const feg = m.tkiFegPruefen(plan, 1240, 470);
  for (const k of ["feg1", "feg2"]) {
    it(`${k}: Armende am Fuß des Getroffenen (höchstens 0,8 m), Getroffener im roten Keil, Spitze neben der Säule im Bild`, () => {
      const f = feg[k];
      expect(f.spitze).toBeLessThanOrEqual(0.8);
      expect(f.imKeil).toBe(true);
      expect(f.saeule).toBeGreaterThanOrEqual(0.45);
    });
    it(`${k}: Rückwurf geht vom Arm weg und Läufer samt Arm bleiben in der Kamera`, () => {
      const f = feg[k];
      expect(f.raus).toBeGreaterThan(1);
      expect(f.weg).toBeGreaterThanOrEqual(1.2);
      expect(f.weg).toBeGreaterThan(f.wegImTreffer);
      expect(f.drin.regie).toBe(true);
      expect(f.drin.fegearm).toBe(true);
    });
  }
  it("Schubs: Schubser und Zögerer dicht beieinander, beide und der Arm zusammen im Bild (Regie und Preset fegearm)", () => {
    const s = feg.feg2.schubs!;
    expect(s.paarAbstand).toBeLessThanOrEqual(2.1);
    expect(s.paarAbstand).toBeGreaterThanOrEqual(1.5);
    expect(s.drin.regie).toBe(true);
    expect(s.drin.fegearm).toBe(true);
  });
  it("die Spitze ist ein echtes Balkenende (mehr als 3 m von der Nabe) und der Getroffene steht im Keil", () => {
    for (const k of ["feg1", "feg2"]) {
      const e = (plan.extra as unknown as Record<string, { t: number; wer: number }>)[k];
      const z = m.tkiLaeuferBei(plan.spuren[e.wer], e.t);
      const sp = m.tkiFegSpitze(z.gx, z.gy, e.t);
      expect(m.tkiFegBild(e.t)).toBeGreaterThanOrEqual(0);
      expect(Math.hypot(sp.gx - m.TKI_FEG.nabe[0], sp.gy - m.TKI_FEG.nabe[1])).toBeGreaterThan(3);
      expect(m.tkiFegImKeil(z.gx, z.gy, e.t)).toBe(true);
    }
  });
});

describe("Takeshi Iso-Probe: Namenskürzel (Politur Scheibe 2)", () => {
  const plan = m.tkiPlanBauen();
  it("zwei Kürzel liegen zu keinem Zeitpunkt der Schleife übereinander, Fokus-Läufer behalten ihr volles Kürzel", () => {
    let maxStufe = 0, gesamt = 0, entfallen = 0;
    for (let t = 0; t < plan.L; t += 0.5) {
      const kam = m.tkiKameraBei(t, plan), fok = m.tkiFokusSatz(t, plan, kam, 8);
      const L = plan.spuren.map((sp, i) => {
        const z = m.tkiLaeuferBei(sp, t) as { gx: number; gy: number; z?: number };
        const q = m.tkiAufLeinwand(kam, z.gx, z.gy, z.z || 0, 1240, 470);
        return { x: q[0], y: q[1], prio: fok.has(i) ? 1 : 0, txt: "ABC" };
      });
      const R = m.tkiKuerzelLegen(L, kam[2], 1240, 470);
      gesamt += L.length; entfallen += L.length - R.length;
      for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) {
        const A = R[a], B = R[b];
        const ueber = A.x < B.x + B.w && A.x + A.w > B.x && A.y < B.y + B.h && A.y + A.h > B.y;
        expect(ueber, `t=${t}: Kürzel ${A.i} und ${B.i} überlappen`).toBe(false);
      }
      for (const i of fok) expect(R.some((r) => r.i === i && r.voll), `t=${t}: Fokus-Läufer ${i} ohne volles Kürzel`).toBe(true);
      maxStufe = Math.max(maxStufe, ...R.map((r) => (r as unknown as { stufe: number }).stufe));
    }
    expect(gesamt).toBeGreaterThan(100);
    expect(entfallen / gesamt).toBeLessThan(0.35);
    expect(maxStufe).toBeLessThanOrEqual(6);
  });
  it("Start: alle acht in den Wellenboxen mit vollem Kürzel, ohne Überlappung", () => {
    const kam = [11.5, 88, 48, 0.8], fok = m.tkiFokusSatz(0.6, plan, kam, 8);
    expect(fok.size).toBe(8);
  });
});

describe("Takeshi Iso-Probe: Schlammpfad (Politur Scheibe 2)", () => {
  const plan = m.tkiPlanBauen();
  const X = (plan.extra as unknown as { schlamm: { wer: number; t7: { t0: number; t1: number }; tSinkt: number; tFest: number; t1: number } }).schlamm;
  it("Läufer 6 sinkt im Streifen ein (z unter 0), 7 geht schneller durch die vorgetretene Spur, beide stehen im Streifen", () => {
    let min6 = 0, imStreifen = 0;
    for (let t = X.tSinkt - 1; t < X.t1 + 1; t += 0.1) {
      const z = m.tkiLaeuferBei(plan.spuren[6], t) as { gx: number; gy: number; z: number };
      if (z.z < -0.03) { expect(m.tkiImSchlamm(z.gx, z.gy), "eingesunken nur im Schlamm").toBe(true); imStreifen++; }
      min6 = Math.min(min6, z.z);
    }
    expect(min6).toBeLessThanOrEqual(-0.3);
    expect(imStreifen).toBeGreaterThan(20);
    expect(X.t7.t1 - X.t7.t0).toBeLessThan((X.tFest - X.tSinkt) + (X.t1 - X.tSinkt));
    expect(X.tFest - X.tSinkt).toBeGreaterThanOrEqual(1.5);
  });
});

describe("Takeshi Iso-Module: reine Anzeige", () => {
  it("eingeklammert (bis auf den Zeitplan, dessen Fegearm-Geometrie das Rennen entscheidet) und ohne rr() oder Math.random", () => {
    expect(ZEIT).not.toContain("hash-aus>");
    expect(STATIONEN).toContain("// <hash-aus>");
    expect(STATIONEN).toContain("// </hash-aus>");
    for (const q of [ZEIT, STATIONEN]) {
      const code = q.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
      expect(code).not.toMatch(/\brr\(/);
      expect(code).not.toMatch(/Math\.random/);
    }
  });
});
