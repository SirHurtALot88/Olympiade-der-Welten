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
  `${KARTEI}\n${WELT}\n${ZEIT}\nreturn { TK_HINDERNISSE, TK_FAMILIEN, TKI_KURS, TKI_STATIONEN, tkiPlanBauen, tkiPlanPruefen };`,
)(kernHash) as {
  TK_HINDERNISSE: { id: string; familie: string; spanneMin: number; spanneMax: number }[];
  TK_FAMILIEN: Record<string, { id: string }>;
  TKI_KURS: { breite: number; zielLinie: number; felder: Record<string, { cx: number }> };
  TKI_STATIONEN: { id: string; ort: string }[];
  tkiPlanBauen: () => Plan;
  tkiPlanPruefen: (p: Plan, s: number) => { kontakte: unknown[]; tempo: unknown[] };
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
    for (const id of ["fegTreffer", "fegSchub", "gabelWahl", "brueckeFall", "vonVorn", "seil", "tuerLesen", "tuerWand", "tuerPappe", "kanone1", "kanone2", "ziel"]) expect(ids).toContain(id);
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

describe("Takeshi Iso-Module: reine Anzeige", () => {
  it("eingeklammert und ohne rr() oder Math.random", () => {
    for (const q of [ZEIT, STATIONEN]) {
      expect(q).toContain("// <hash-aus>");
      expect(q).toContain("// </hash-aus>");
      const code = q.split("\n").filter((z) => !z.trim().startsWith("//")).join("\n");
      expect(code).not.toMatch(/\brr\(/);
      expect(code).not.toMatch(/Math\.random/);
    }
  });
});
