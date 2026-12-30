import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * Charakter, alle neun Werte (30.12., docs/regeln/charakter-anweisungen.md): nur mit `charakterNeun` entscheiden EHR, NER, FAI, LOY, RAM und FUE mit,
 * jede Entscheidung steht als Ereignis "wesen" im Protokoll (damit man sie an der Figur sieht), und gezogen wird nur aus der Spielsaat.
 */
type Spieler = { n: string; cw?: Record<string, number> };
type Ereignis = { typ: string; art?: string; wer?: number; ziel?: number };
type Gefecht = { punkte: number[]; takte: Array<{ ereignisse: Ereignis[] }> };
type Arena = { tdmGefecht: (seiten: unknown[], saat: number, jeSeite?: number) => { gefecht: Gefecht } };

const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>;
const SCHLUESSEL = ["AGG", "PRO", "EHR", "NER", "FAI", "LOY", "TEA", "RAM", "FUE"];
// Jede Figur bekommt andere Werte, teils hoch, teils niedrig (feste Folge, kein Zufall).
const mitWerten = (l: Spieler[], versatz: number): Spieler[] => l.slice(0, 6).map((s, i) => ({ ...s, cw: Object.fromEntries(SCHLUESSEL.map((k, j) => [k, ((i + versatz) * 37 + j * 53) % 2 === 0 ? 85 : 15])) }));

async function oeffne(charakterNeun: boolean): Promise<Arena> {
  const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
  const kontext = baueMotorKontext();
  const [f] = familie;
  (kontext.fenster as unknown as { __olyArenaKader: unknown }).__olyArenaKader = {
    heim: f.heim.slice(0, 6),
    gast: f.gast.slice(0, 6),
    formatByDisciplineId: { kampf: "neu", charakter: "neu", ...(charakterNeun ? { charakterNeun: "neu" } : {}) },
  };
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  return kontext.fenster.__arena as Arena;
}

const lauf = (A: Arena) => [1, 7, 22].flatMap((saat) => familie.slice(0, 3).map((f) => A.tdmGefecht([mitWerten(f.heim, 0), mitWerten(f.gast, 1)], saat, 6).gefecht));
const wesen = (spiele: Gefecht[]) => spiele.flatMap((g) => g.takte.flatMap((t) => t.ereignisse.filter((e) => e.typ === "wesen")));

describe("Charakter: neun Werte im TDM", () => {
  it("ohne charakterNeun gibt es kein Ereignis, mit ihm mehrere Anlaesse, deterministisch", async () => {
    expect(wesen(lauf(await oeffne(false)))).toHaveLength(0);
    const A = await oeffne(true);
    const eins = lauf(A);
    const arten = new Set(wesen(eins).map((e) => e.art));
    for (const art of ["zoegert", "pose"]) expect(arten).toContain(art);
    expect(arten.size).toBeGreaterThanOrEqual(5);
    expect(wesen(lauf(A))).toEqual(wesen(eins));
  }, 120_000);
});
