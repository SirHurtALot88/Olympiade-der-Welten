import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * KAMPFSYSTEM K4 (16.12., docs/design/kampfsystem-leicht-15-12.md Abschnitt 6): Ruestung gegen Durchdringung, Taumeln, Selbstheilung im TDM (Respawn).
 * Alles hinter dem Stempel `kampfLeicht` (Messhebel `kampfLeicht("an"|"aus"|null)`); ohne ihn rechnet das Gefecht wie vorher.
 */
type Ereignis = { typ: string; wer?: number | null; ziel?: number; l?: Array<[number, number]> };
type Figur = { x: number; y: number; stand: number; raus: boolean };
type Takt = { t: number; ereignisse: Ereignis[]; k: Figur[] };
type Kaempfer = { idx: number; side: number; stand0: number };
type Ergebnis = { gefecht: { takte: Takt[]; kaempfer: Kaempfer[] } };
type Arena = {
  kampfLeicht: (v: unknown) => unknown;
  tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => Ergebnis;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
const daten = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kampfrollen.json"), "utf8")) as {
  figuren: Record<string, { waffe: string; ruestung?: string }>;
};

async function oeffne() {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const spiele = (A: Arena, saat: number, f: number) => A.tdmGefecht([familie[f]!.heim.slice(0, 6), familie[f]!.gast.slice(0, 6)], saat, 6).gefecht;
const SAATEN = [1, 7, 22, 42, 99, 123];

describe("Kampf leicht K4: Tabelle", () => {
  // Waechter: die doppelt ausgeglichene Tabelle in 82-02 stimmt noch mit der echten Verteilung der Figuren ueberein (jede Klasse im Schnitt 1,00).
  it("jede Waffenklasse teilt im Schnitt 1,00 aus, jede Ruestungsklasse steckt im Schnitt 1,00 ein", () => {
    const modul = readFileSync(path.join(process.cwd(), "arena-engine/82-02-tdm-best-of-3-verdrahtung.js"), "utf8");
    const tabelle = JSON.parse(/const KL_TABELLE=Object\.freeze\((\[\[.*?\]\])\)/.exec(modul)![1]!) as number[][];
    const dwaffe = JSON.parse(/const KL_D_WAFFE=Object\.freeze\((\{.*?\})\)/.exec(modul)![1]!.replace(/(\w+):/g, '"$1":')) as Record<string, number>;
    const stufe: Record<string, number> = { keine: 0, leicht: 1, mittel: 2, schwer: 3 };
    const wd = [0, 0, 0, 0], wr = [0, 0, 0, 0];
    let n = 0;
    for (const e of Object.values(daten.figuren)) {
      if (e.ruestung === undefined || dwaffe[e.waffe] === undefined) continue;
      wd[dwaffe[e.waffe]!]! += 1; wr[stufe[e.ruestung]!]! += 1; n += 1;
    }
    for (let d = 0; d < 4; d += 1) expect(tabelle[d]!.reduce((s, v, r) => s + v * (wr[r]! / n), 0), `Durchdringung ${d}`).toBeCloseTo(1, 1);
    for (let r = 0; r < 4; r += 1) expect(tabelle.reduce((s, zeile, d) => s + zeile[r]! * (wd[d]! / n), 0), `Ruestung ${r}`).toBeCloseTo(1, 1);
    // Roh: Faust gegen schwere Ruestung deutlich schwaecher als Armbrust (Konzept 1,17 gegen 0,90).
    expect(tabelle[3]![3]!).toBeGreaterThan(tabelle[0]![3]! + 0.2);
  });
});

describe("Kampf leicht K4: Gefecht", () => {
  let A: Arena;
  beforeAll(async () => {
    A = await oeffne();
  }, 60_000);

  it("ohne Stempel keine neuen Ereignisse; Hebel aus = Standard", () => {
    for (const saat of SAATEN.slice(0, 2)) {
      A.kampfLeicht(null);
      const standard = JSON.stringify(spiele(A, saat, 0));
      A.kampfLeicht("aus");
      const aus = JSON.stringify(spiele(A, saat, 0));
      A.kampfLeicht(null);
      expect(aus).toBe(standard);
      expect(standard).not.toMatch(/"typ":"(regen|taumeln)"/);
    }
  }, 120_000);

  it("mit Stempel: Selbstheilung nie ueber das volle Leben, Taumeln verliert den naechsten Zug, vier Takte immun", () => {
    A.kampfLeicht("an");
    let regen = 0, taumeln = 0;
    try {
      for (const saat of SAATEN) for (let f = 0; f < familie.length; f += 1) {
        const g = spiele(A, saat, f);
        const immunBis = new Map<number, number>();
        for (const tk of g.takte) {
          for (const e of tk.ereignisse) if (e.typ === "regen") { regen += 1; for (const [i, h] of e.l!) { expect(h).toBeGreaterThan(0); expect(tk.k[i]!.stand).toBeLessThanOrEqual(g.kaempfer[i]!.stand0 + 0.1); } }
          for (const e of tk.ereignisse) {
            if (e.typ !== "taumeln") continue;
            taumeln += 1;
            const z = e.ziel!;
            expect((immunBis.get(z) ?? 0) < tk.t, `Takt ${tk.t}: immun`).toBe(true);
            immunBis.set(z, tk.t + 5);
            const danach = g.takte.find((x) => x.t === tk.t + 1);
            if (danach && !danach.k[z]!.raus) {
              expect(danach.ereignisse.some((x) => x.wer === z && ["treffer", "schwachstelle", "daneben", "anlauf", "heilen"].includes(x.typ)), `Saat ${saat} Takt ${tk.t + 1}`).toBe(false);
              expect(danach.k[z]!.x).toBe(tk.k[z]!.x);
              expect(danach.k[z]!.y).toBe(tk.k[z]!.y);
            }
          }
        }
      }
    } finally {
      A.kampfLeicht(null);
    }
    expect(regen).toBeGreaterThan(0);
    expect(taumeln).toBeGreaterThan(0);
  }, 240_000);
});
