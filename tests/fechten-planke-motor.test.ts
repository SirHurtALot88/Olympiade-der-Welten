/**
 * FECHTEN PLANKE MIT WORTGEFECHT, Motor (Scheibe 1, 15.12., arena-engine/44-11). Das Umschlag-Feld `formatByDisciplineId.fechtenPlanke = "planke"` schaltet die Planke ein:
 * Front und Durchgaenge statt Mensur, davor ein Wortgang je Gang-Paar, der die Trefferchance um etwa zehn Punkte verschiebt. Ohne das Feld rechnet Fechten wie vorher
 * (der Fingerabdruck der Wertung steht in `data/generated/wertung-fingerabdruck-soll.json`); mit dem Feld muss die gebuchte Wertung genau das sein, was die Gaenge zeigen.
 */
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Gang = { wort: { sprecher: number; sieger: number; konter: boolean; spruch: number; thema: number; spott: string; antwort: string; gunst: number; umschlag: string | null; durchgang: number }; front: number; dgHeim: number; dgGast: number; heimTrifft: boolean; gastTrifft: boolean };
type Brett = {
  brett: number; heim: string; gast: string; planke: boolean; dgHeim: number | null; dgGast: number | null; front: number | null;
  woerter: number; heimWort: number; gastWort: number; umschlaege: number; trefferHeim: number; trefferGast: number;
  heimSieg: boolean; gastSieg: boolean; remis: boolean; gaenge: Array<Gang | null>;
};
type Sonde = { rundenN: number; planke: { ende: number; wortBonus: number; gunstMax: number }; bretter: Brett[] };
type Arena = {
  fechtenPlanke: (v: "planke" | "alt" | null) => unknown;
  fechtenPlankeSonde: (saat: number, jeSeite?: number) => Sonde;
  spieleBuehneDuell: (d: string, saat: number) => { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

async function oeffne(umschlag?: Record<string, unknown>): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

describe("Fechten Planke im Motor", () => {
  it("ohne Umschlag-Feld rechnet Fechten wie vorher: keine Planke, Messhebel alt liefert dasselbe", async () => {
    const ohne = await oeffne();
    const hebelAlt = await oeffne();
    hebelAlt.fechtenPlanke("alt");
    for (const saat of [3, 7]) {
      const a = ohne.fechtenPlankeSonde(saat);
      const b = hebelAlt.fechtenPlankeSonde(saat);
      expect(a.bretter.every((x) => !x.planke)).toBe(true);
      expect(JSON.stringify(a.bretter.map((x) => [x.trefferHeim, x.trefferGast, x.heimSieg, x.remis]))).toBe(JSON.stringify(b.bretter.map((x) => [x.trefferHeim, x.trefferGast, x.heimSieg, x.remis])));
      expect(ohne.spieleBuehneDuell("fechten", saat).seiten).toEqual(hebelAlt.spieleBuehneDuell("fechten", saat).seiten);
    }
  }, 120000);

  it("Umschlag und Messhebel schalten die Planke ein; sie rechnet bei 1 bis 6 Fechtern je Seite", async () => {
    const arena = await oeffne({ fechtenPlanke: "planke" });
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const s = arena.fechtenPlankeSonde(11, n);
      expect(s.bretter).toHaveLength(n);
      expect(s.bretter.every((b) => b.planke)).toBe(true);
    }
    const hebel = await oeffne();
    expect(hebel.fechtenPlankeSonde(11, 3).bretter.every((b) => b.planke)).toBe(false);
    hebel.fechtenPlanke("planke");
    expect(hebel.fechtenPlankeSonde(11, 3).bretter.every((b) => b.planke)).toBe(true);
  }, 120000);

  it("gezeigt = gebucht: Front, Durchgaenge und Brettsieger folgen genau den Treffern der Gaenge", async () => {
    const arena = await oeffne({ fechtenPlanke: "planke" });
    for (const saat of [1, 2, 3, 4]) {
      const s = arena.fechtenPlankeSonde(saat);
      for (const b of s.bretter) {
        let front = 0, dgH = 0, dgG = 0;
        for (const g of b.gaenge) {
          expect(g).toBeTruthy();
          if (g!.heimTrifft && !g!.gastTrifft) front += 1;
          else if (g!.gastTrifft && !g!.heimTrifft) front -= 1;
          if (front >= s.planke.ende) { dgH += 1; front = 0; } else if (front <= -s.planke.ende) { dgG += 1; front = 0; }
          expect([g!.dgHeim, g!.dgGast, g!.front]).toEqual([dgH, dgG, front]);
        }
        expect([b.dgHeim, b.dgGast, b.front]).toEqual([dgH, dgG, front]);
        const heimVorn = dgH > dgG || (dgH === dgG && front > 0), gastVorn = dgG > dgH || (dgH === dgG && front < 0);
        expect(b.heimSieg).toBe(heimVorn);
        expect(b.gastSieg).toBe(gastVorn);
        expect(b.remis).toBe(!heimVorn && !gastVorn);
      }
    }
  }, 120000);

  it("Wortgefecht: Gunst bleibt in -5..+5, Sprecher wechseln, Sieger folgt dem Konter, Umschlaege sind selten (Bonus, kein Ersatz)", async () => {
    const arena = await oeffne({ fechtenPlanke: "planke" });
    let gaenge = 0, umschlaege = 0, konterSitzt = 0, heimSprecher = 0;
    for (let saat = 1; saat <= 8; saat += 1) {
      const s = arena.fechtenPlankeSonde(saat);
      for (const b of s.bretter) {
        expect(b.woerter).toBe(s.rundenN);
        expect(b.heimWort + b.gastWort).toBe(b.woerter);
        for (const [i, g] of b.gaenge.entries()) {
          const w = g!.wort;
          expect(Math.abs(w.gunst)).toBeLessThanOrEqual(s.planke.gunstMax);
          expect(w.sprecher).toBe(i % 2);
          expect(w.sieger).toBe(w.konter ? 1 - w.sprecher : w.sprecher);
          gaenge += 1;
          if (w.umschlag) umschlaege += 1;
          if (w.konter) konterSitzt += 1;
          if (w.sprecher === 0) heimSprecher += 1;
        }
      }
    }
    // Die zehn Punkte Bonus erzeugen etwa 0,1 Umschlaege je Seite und Gang-Paar (Erwartung), also einen kleinen Anteil der Gaenge.
    expect(umschlaege / gaenge).toBeGreaterThan(0.04);
    expect(umschlaege / gaenge).toBeLessThan(0.3);
    expect(konterSitzt / gaenge).toBeGreaterThan(0.2);
    expect(konterSitzt / gaenge).toBeLessThan(0.8);
    expect(heimSprecher / gaenge).toBeCloseTo(0.5, 1);
  }, 180000);

  it("die Einzelwertung (Spielerwert aus der Punktsumme) bleibt unberuehrt: Planke und alte Regel bewerten die Spieler gleich", async () => {
    const mit = await oeffne({ fechtenPlanke: "planke" });
    const ohne = await oeffne();
    for (const saat of [5, 9]) {
      const a = mit.spieleBuehneDuell("fechten", saat).boxscore;
      const b = ohne.spieleBuehneDuell("fechten", saat).boxscore;
      expect(a.map((x) => [x.name, x.wert])).toEqual(b.map((x) => [x.name, x.wert]));
    }
  }, 180000);
});
