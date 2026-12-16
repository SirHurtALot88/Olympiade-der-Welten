/**
 * FECHTEN PLANKE, SPRUCH-FUNDUS (Scheibe 2, 15.12., arena-engine/44-11). Reiner Text: 5 Themen x (3 Spott- und 3 Konter-Stufen) = 30 Sprueche. Die Auswahl laeuft ueber einen festen Hash
 * und zieht kein rr(); die Wertung bleibt (Fingerabdruck gleich Soll). Hier: Fundus ist vollstaendig und sprechblasentauglich, die Stufe folgt Torment und Awareness, die Auswahl ist fest.
 */
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Wort = { sprecher: number; konter: boolean; spruch: number; thema: number; spottStufe: number; konterStufe: number | null; spott: string; antwort: string };
type Brett = { brett: number; planke: boolean; gaenge: Array<{ wort: Wort } | null> };
type Fundus = { fundus: Array<{ thema: string; spott: string[]; konter: string[] }>; stumm: string[]; spott: number; stufe: (v: number) => number };
type Arena = {
  fechtenPlankeFundus: () => Fundus;
  fechtenPlankeSonde: (saat: number, jeSeite?: number) => { bretter: Brett[] };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

async function oeffne(): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: { fechtenPlanke: "planke" } });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("Fechten Planke: Spruch-Fundus", () => {
  it("30 Sprueche, alle verschieden, kurz genug fuer eine Sprechblase, drei Stufen je Thema", async () => {
    const f = (await oeffne()).fechtenPlankeFundus();
    expect(f.fundus).toHaveLength(5);
    const alle: string[] = [];
    for (const t of f.fundus) {
      expect(t.spott).toHaveLength(3);
      expect(t.konter).toHaveLength(3);
      alle.push(...t.spott, ...t.konter);
    }
    expect(alle).toHaveLength(30);
    expect(new Set(alle).size).toBe(30);
    for (const text of [...alle, ...f.stumm]) {
      expect(text.length).toBeGreaterThan(8);
      expect(text.length).toBeLessThanOrEqual(95);
    }
    expect(f.spott).toBe(15);
  }, 120000);

  it("die Stufe folgt dem Attribut (unter 40 schwach, ab 65 stark)", async () => {
    const f = (await oeffne()).fechtenPlankeFundus();
    expect([0, 39, 40, 64, 65, 100].map(f.stufe)).toEqual([0, 0, 1, 1, 2, 2]);
  }, 120000);

  it("jeder Wortgang traegt Spott und Antwort aus dem Fundus, Thema wechselt am Brett, Auswahl ist fest", async () => {
    const arena = await oeffne();
    const f = arena.fechtenPlankeFundus();
    const spotts = new Set(f.fundus.flatMap((t) => t.spott));
    const konters = new Set(f.fundus.flatMap((t) => t.konter));
    const a = arena.fechtenPlankeSonde(5, 3);
    const b = arena.fechtenPlankeSonde(5, 3);
    let gaenge = 0;
    for (const brett of a.bretter) {
      let letztes = -1;
      for (const g of brett.gaenge) {
        if (!g) continue;
        gaenge += 1;
        expect(spotts.has(g.wort.spott)).toBe(true);
        if (g.wort.konter) expect(konters.has(g.wort.antwort)).toBe(true);
        else expect(f.stumm).toContain(g.wort.antwort);
        expect(g.wort.konterStufe === null).toBe(!g.wort.konter);
        expect(g.wort.spruch).toBe(g.wort.thema * 3 + g.wort.spottStufe);
        expect(g.wort.thema).not.toBe(letztes);
        letztes = g.wort.thema;
      }
    }
    expect(gaenge).toBeGreaterThan(10);
    expect(JSON.stringify(a.bretter.map((x) => x.gaenge.map((g) => g && [g.wort.spott, g.wort.antwort])))).toBe(JSON.stringify(b.bretter.map((x) => x.gaenge.map((g) => g && [g.wort.spott, g.wort.antwort]))));
  }, 120000);

  it("Stufen kommen im Spiel vor: Konter alle drei, Spott mindestens zwei (das Beispiel-Kader hat wenig mittleres Torment)", async () => {
    const arena = await oeffne();
    const spott = new Set<number>();
    const konter = new Set<number>();
    for (const saat of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const brett of arena.fechtenPlankeSonde(saat, 6).bretter) {
        for (const g of brett.gaenge) {
          if (!g) continue;
          spott.add(g.wort.spottStufe);
          if (g.wort.konterStufe !== null) konter.add(g.wort.konterStufe);
        }
      }
    }
    expect(spott.size).toBeGreaterThanOrEqual(2);
    expect([...konter].sort()).toEqual([0, 1, 2]);
  }, 180000);
});
