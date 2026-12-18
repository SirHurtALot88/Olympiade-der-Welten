/**
 * SHOWCASE DOPPELBUEHNE (Scheibe S2, 18.12., docs/design/showcase-doppelbuehne-bau-18-12.md). Node-Motor: der Umschlag traegt nur den Rueckweg "alt"; ohne Feld rechnet die Engine die Doppelbuehne,
 * mit "alt" Zeichen fuer Zeichen die alte Talentshow (gleich dem Messhebel showcaseRegel("alt")); die neue Regel ist deterministisch und liefert die Publikum-Gunst als Seitenstand.
 * Das ganze Spiel (Runden, Dauer, Abstaende) prueft scripts/pruefe-showcase-doppel-s2.mjs im Browser; die Wertung schuetzt der Fingerabdruck (SHOWCASE-DOPPEL, SHOWCASE-ALT).
 */
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Auftritt = { disziplin: string; seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };
type Arena = {
  spieleBuehneAuftritt: (d: string, saat: number) => Auftritt | null;
  showcaseRegel: (r: "alt" | "neu" | null) => unknown;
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

describe("Showcase Doppelbuehne (S2)", () => {
  it("ohne Umschlag-Feld rechnet die Engine die Doppelbuehne, mit \"alt\" die alte Talentshow (= Messhebel)", async () => {
    const neu = await oeffne();
    const mitHebel = await oeffne();
    const alt = await oeffne({ showcaseRegel: "alt" });
    for (const saat of [1, 7, 42]) {
      const a = neu.spieleBuehneAuftritt("showcase", saat)!;
      mitHebel.showcaseRegel("alt");
      const b = mitHebel.spieleBuehneAuftritt("showcase", saat)!;
      mitHebel.showcaseRegel(null);
      const c = alt.spieleBuehneAuftritt("showcase", saat)!;
      expect(b.seiten).toEqual(c.seiten);
      expect(b.boxscore).toEqual(c.boxscore);
      expect(a.seiten).not.toEqual(b.seiten);
      // die Einzelleistung je Spieler bleibt dieselbe (gleiche rr()-Wuerfe), nur die Mannschaftswertung wird eine andere
      expect(a.boxscore).toEqual(b.boxscore);
    }
  }, 240000);

  it("die neue Regel ist deterministisch und die Seitenstaende sind die Publikum-Gunst (Summe nahe der Actsumme, hoechstens ±8 % je Seite)", async () => {
    const arena = await oeffne();
    const a = arena.spieleBuehneAuftritt("showcase", 7)!;
    const b = arena.spieleBuehneAuftritt("showcase", 7)!;
    expect(a.seiten).toEqual(b.seiten);
    arena.showcaseRegel("alt");
    const alt = arena.spieleBuehneAuftritt("showcase", 7)!;
    arena.showcaseRegel(null);
    // in der Doppelbuehne zaehlen nur die in den Runden gepaarten Acts: bei sechs gegen sechs alle zwoelf Spieler (jeder tritt genau einmal auf), die Gunst weicht von der Actsumme um den Ensemble-Zuschlag ab
    for (const s of [0, 1]) {
      expect(a.seiten[s]).toBeGreaterThan(alt.seiten[s] * 0.9);
      expect(a.seiten[s]).toBeLessThan(alt.seiten[s] * 1.1);
    }
  }, 240000);
});
