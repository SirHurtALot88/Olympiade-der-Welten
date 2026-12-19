/**
 * SHOWCASE S3 (18.12.): Sabotage, Publikum wirft, Schiri-Urteil in der Doppelbuehne (arena-engine/46-08, docs/design/showcase-sabotage-bau-18-12.md).
 *  - der JS-Port des Schiri-Kerns in 46-08 ist Zeile fuer Zeile der aus 61-14 (Zeitfahren) und entscheidet wie `lib/resolve/schiri-kern.ts`;
 *  - die Wertung bleibt eine Gunst: mit Sabotage und Wuerfen weicht ein Spiel hoechstens wenig von der alten Actsumme ab (Sabotage stoert, entscheidet nicht);
 *  - der Schiri-Schalter (Hebel showcaseSchiri) kann die Gunst nur ABSENKEN (Strafe trifft den Saboteur), nie anheben, und ist ohne Schalter ein Nichts;
 *  - Spiel mit gleicher Saat ist deterministisch (kein rr()).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

import { SCHIRI_POOL, bewerteInteraktion, neuerSchiriZustand, waehleSchiri, type SchiriEreignis } from "../lib/resolve/schiri-kern";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const MODUL = readFileSync(path.resolve(process.cwd(), "arena-engine", "46-08-showcase-sabotage.js"), "utf8");
const ZF = readFileSync(path.resolve(process.cwd(), "arena-engine", "61-14-zeitfahren-schiri.js"), "utf8");

const kernBlock = (q: string, vor: string) => { const a = q.indexOf("// <schiri-kern-start>"), b = q.indexOf("// <schiri-kern-ende>"); expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); return q.slice(a, b).replaceAll(vor === "zf" ? "zfSchiri" : "scSchiri", "KERN").replaceAll(vor === "zf" ? "ZF_SCHIRI" : "SC_SCHIRI", "KERNK"); };

type Js = {
  pool: Array<{ id: string }>;
  wahl: (saat: number | string, disz: string, tag?: string | null) => { id: string };
  bewerte: (s: unknown, st: Map<string, unknown>, prot: unknown[], e: SchiriEreignis, saat: number | string) => {
    entscheidung: string; foul: boolean; zeitstrafeS: number; vomPlatz: boolean; anzeige: { text: string; symbol: string | null; art: string } | null;
  };
};
function ladeKern(): Js {
  const code = MODUL.slice(MODUL.indexOf("// <schiri-kern-start>"), MODUL.indexOf("// <schiri-kern-ende>"));
  // eslint-disable-next-line no-new-func
  return new Function(`${code}; return { pool: SC_SCHIRI_POOL, wahl: scSchiriWahl, bewerte: scSchiriBewerte };`)() as Js;
}

describe("Showcase S3: Schiri-Kern (Port)", () => {
  it("der Port in 46-08 ist derselbe Text wie der Kern in 61-14 (bis auf die Vorsilbe)", () => {
    expect(kernBlock(MODUL, "sc")).toBe(kernBlock(ZF, "zf"));
  });
  const js = ladeKern();
  it("gleicher Pool und gleiche Auswahl je Saat wie das TypeScript-Modul", () => {
    expect(js.pool.map((p) => p.id)).toEqual(SCHIRI_POOL.map((p) => p.id));
    for (let saat = 1; saat <= 40; saat++) expect(js.wahl(saat * 7919, "showcase", "").id).toBe(waehleSchiri({ saat: saat * 7919, disziplinId: "showcase", spieltagId: "" }).id);
  });
  it("gleiche Urteile fuer Sabotage-Ereignisse (Abstand 0,8 m, Haerte 0,4, Sicht 0 bis 1)", () => {
    const pers = ["draufgaenger", "opportunist", "duellant", "schleicher", "beschuetzer", "bollwerk"] as const;
    let n = 0;
    for (const s of SCHIRI_POOL) {
      let zustand = neuerSchiriZustand();
      const st = new Map<string, unknown>(), prot: unknown[] = [];
      for (let i = 0; i < 30; i++) {
        const e: SchiriEreignis = {
          art: "sabotage", disziplinId: "showcase", zeitS: 100 + i, aktor: { id: String(i % 3), name: `S${i % 3}`, persoenlichkeit: pers[i % 6], disziplin: (i * 17) % 101 }, ziel: { id: "9", name: "Z" },
          abstandM: 0.8, inRechnung: true, imBild: true, haerte: 0.4, beziehung: 0, schiriAbstandM: 5 + (i * 2.3) % 30, sicht: [0, 1 / 3, 2 / 3, 1][i % 4]!, bestechung: 0, zeitstrafeS: 0,
        };
        const t = bewerteInteraktion(s, zustand, e, "showcase|x");
        zustand = t.zustand;
        const j = js.bewerte(s, st, prot, e, "showcase|x");
        expect(j.entscheidung, `${s.id} #${i}`).toBe(t.entscheidung);
        expect(j.foul).toBe(t.foul);
        expect(j.anzeige?.text ?? null).toBe(t.anzeige?.text ?? null);
        n++;
      }
    }
    expect(n).toBe(SCHIRI_POOL.length * 30);
  });
});

type Auftritt = { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };
type Arena = { spieleBuehneAuftritt: (d: string, saat: number) => Auftritt | null; showcaseRegel: (r: "alt" | "neu" | null) => unknown; showcaseSchiri: (a: boolean | null) => unknown };
async function oeffne(): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  void vm;
  return kontext.fenster.__arena as Arena;
}

describe("Showcase S3: Wertung bleibt eine Gunst (Node-Motor)", () => {
  it("deterministisch, nah an der Actsumme, und der Schiri-Schalter kann nur absenken", async () => {
    const A = await oeffne();
    for (const saat of [1, 7, 42, 99]) {
      A.showcaseSchiri(null);
      const ohne = A.spieleBuehneAuftritt("showcase", saat)!, ohne2 = A.spieleBuehneAuftritt("showcase", saat)!;
      expect(ohne.seiten).toEqual(ohne2.seiten);
      A.showcaseRegel("alt");
      const alt = A.spieleBuehneAuftritt("showcase", saat)!;
      A.showcaseRegel(null);
      A.showcaseSchiri(true);
      const mit = A.spieleBuehneAuftritt("showcase", saat)!, mit2 = A.spieleBuehneAuftritt("showcase", saat)!;
      A.showcaseSchiri(null);
      expect(mit.seiten).toEqual(mit2.seiten);
      for (const s of [0, 1]) {
        // Sabotage, Wuerfe und Ensemble verschieben die Gunst um wenige Prozent (Ensemble hoechstens ±8 %, Sabotage etwa 1,8 %, Wuerfe 3 % je Durchgang)
        expect(ohne.seiten[s]).toBeGreaterThan(alt.seiten[s] * 0.88);
        expect(ohne.seiten[s]).toBeLessThan(alt.seiten[s] * 1.12);
        // der Schiri trifft nur den Saboteur: je Seite nie mehr Gunst als ohne Schiri, und hoechstens die Strafe (hoechstens 3 Versuche je Seite, je bis 2 % der Runde)
        expect(mit.seiten[s]).toBeLessThanOrEqual(ohne.seiten[s] + 1e-6);
        expect(mit.seiten[s]).toBeGreaterThan(ohne.seiten[s] * 0.9);
      }
      // die Einzelleistung bleibt die alte
      expect(ohne.boxscore).toEqual(alt.boxscore);
    }
  }, 300000);
});
