import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * DIE HATZ, DRAENGELN MIT WIRKUNG (30.12.): gerauft wird nur unter Gegnern, die in der gerechneten Aufstellung direkt beieinander sind; das Bild zeigt in
 * diesem Moment genau diese zwei nebeneinander; Band und Schild nennen dieselben; die Folge geht in die Raenge ein.
 */
type Plan = { ende: number; dauer: number; raus: number[]; duelle: { id: number; ziel: number; p: number; art: string; abstandM: number }[] }[];
type Stand = { rennT: number; rempelPaar: string[] | null; bande: string; lage: { n: string; x: number; y: number }[] };
type Motor = {
  bahnFlags: (f: object) => void;
  spurtDraengeln: (v: string) => void;
  setDisc: (d: string) => void;
  spurtVorlauf: (ziel: number, nach: number) => number;
  spurtIsoStand: () => Stand;
  spurtDraengelPlan: () => Plan;
  spurtDraengelLage: () => { id: number; n: string; seite: number }[];
  spurtDraengelLog: () => { id: number; ziel: number; art: string }[];
};

async function mitMotor(lauf: (a: Motor) => void) {
  const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
  const kontext = baueMotorKontext();
  try {
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 100 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const a = kontext.fenster.__arena as Motor;
    a.bahnFlags({ spurtFormat: "hatz" });
    lauf(a);
  } finally {
    kontext.aufraeumen();
  }
}

describe("Spurt-Hatz: Draengeln mit Wirkung", () => {
  it("ohne Regel keine Rangeleien, mit Regel nur unter nahen Gegnern und mit denselben Paaren im Bild", async () => {
    await mitMotor((a) => {
      a.spurtDraengeln("alt");
      a.setDisc("spurt");
      expect(a.spurtDraengelPlan().flatMap((w) => w.duelle)).toEqual([]);
      const rausAlt = a.spurtDraengelPlan().map((w) => [...w.raus]);

      a.spurtDraengeln("neu");
      a.setDisc("spurt");
      const plan = a.spurtDraengelPlan();
      const duelle = plan.flatMap((w) => w.duelle.map((d) => ({ ...d, t: w.ende - w.dauer + d.p * w.dauer })));
      const laeufer = new Map(a.spurtDraengelLage().map((u) => [u.id, u]));
      expect(duelle.length).toBeGreaterThanOrEqual(3);
      for (const d of duelle) {
        expect(laeufer.get(d.id)!.seite).not.toBe(laeufer.get(d.ziel)!.seite);
        expect(d.abstandM).toBeLessThanOrEqual(1.4);
      }
      // je Welle hat jeder hoechstens eine Rangelei mit Folge, und derselbe Laeufer nie zwei kurz nacheinander
      for (const w of plan) {
        for (const u of laeufer.keys()) {
          const seine = w.duelle.filter((d) => d.id === u || d.ziel === u);
          expect(seine.filter((d) => !["haelt", "leer"].includes(d.art)).length).toBeLessThanOrEqual(1);
          for (let i = 1; i < seine.length; i += 1) expect(seine[i]!.p - seine[i - 1]!.p).toBeGreaterThanOrEqual(0.11);
        }
      }
      expect(rausAlt.length).toBe(plan.length);

      let gezeigt = 0;
      for (const d of duelle.filter((x) => ["abgedraengt", "strauchelt", "foul"].includes(x.art))) {
        a.spurtVorlauf(d.t + 0.02, 0.5);
        const s = a.spurtIsoStand();
        const u = laeufer.get(d.id)!.n, z = laeufer.get(d.ziel)!.n;
        expect(s.rempelPaar, `t=${d.t.toFixed(2)} ${u} gegen ${z}`).toEqual([u, z]);
        expect(s.bande.startsWith(`${u} `), s.bande).toBe(true);
        expect(s.bande).toContain(` ${z}`);
        const bu = s.lage.find((l) => l.n === u)!, bz = s.lage.find((l) => l.n === z)!;
        expect(Math.hypot(bu.x - bz.x, bu.y - bz.y)).toBeLessThanOrEqual(1.4);
        gezeigt += 1;
      }
      expect(gezeigt).toBeGreaterThan(0);
    });
  }, 240_000);
});
