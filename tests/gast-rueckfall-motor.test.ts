import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * GAST-RUECKFALL SYMMETRISCH (07.12., lib/resolve/gast-rueckfall.ts, gastRueckfallReihe in arena-engine/51-01): Paritaet des
 * Umschlags. Ohne Aufstellung stellt die Gastseite unter "neu" (kein Umschlagfeld) ihre besten n nach `d[disz]`, unter dem
 * Rueckweg `formatByDisciplineId.gastRueckfall = "alt"` die ersten n ihres Kader-Arrays. Je ein Weg aus Kampf (TDM, 82-02 und
 * 51-01), Buehne (Tennis, Showcase, 40-21), Feldspiel (Basketball, 30-08) und Bahn (Spurt, 63-02).
 *
 * Der Fingerabdruck deckt das in den 18 Disziplinen ausser TDM/Spurt nicht ab: der Standalone-Gastkader traegt dort keine
 * Disziplinwerte (`d[X]` = 0), die stabile Sortierung ist dann die Identitaet. Deshalb dieser Test mit eigenem Gastkader.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

type Spieler = { n: string; d?: Record<string, number> };
type Arena = {
  opp: () => Spieler[];
  kaderSetzen: (k: { heim?: unknown[]; gast?: unknown[] }) => void;
  spiele: (d: string, saat: number) => { namen: string[] };
};

async function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

const DISZIPLINEN = ["tdm", "tennis", "showcase", "basketball", "spurt"];

/** Gastkader mit 9 Spielern, im Array AUFSTEIGEND nach Disziplinwert (die schwaechsten zuerst). */
function gastKader(A: Arena, d: string): Spieler[] {
  const basis = A.opp();
  return Array.from({ length: 9 }, (_, i) => {
    const vorlage = JSON.parse(JSON.stringify(basis[i % basis.length])) as Spieler;
    return { ...vorlage, n: `Gast-${i}`, d: { ...(vorlage.d ?? {}), [d]: 10 + i * 5 } };
  });
}

async function gastStarter(umschlag: Record<string, unknown> | undefined, d: string) {
  const A = await oeffne(umschlag);
  const gast = gastKader(A, d);
  A.kaderSetzen({ gast });
  // `namen` fuehrt alle Teilnehmer des gespielten Spiels (Heim und Gast); die Gast-Starter tragen das Praefix "Gast-".
  return { gast, starter: A.spiele(d, 1).namen.filter((name) => name.startsWith("Gast-")) };
}

describe("Gast-Rueckfall ohne Aufstellung: Umschlag kommt im Motor an", () => {
  for (const d of DISZIPLINEN) {
    it(`${d}: neu = die besten n; alt = die ersten n im Array`, async () => {
      const neu = await gastStarter(undefined, d);
      const n = neu.starter.length;
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(9);
      const besteN = [...neu.gast].reverse().slice(0, n).map((p) => p.n);
      expect([...neu.starter].sort()).toEqual([...besteN].sort());
      expect(neu.starter).toContain("Gast-8");

      const alt = await gastStarter({ gastRueckfall: "alt" }, d);
      expect(alt.starter.length).toBe(n);
      expect([...alt.starter].sort()).toEqual(alt.gast.slice(0, n).map((p) => p.n).sort());
    });
  }
});
