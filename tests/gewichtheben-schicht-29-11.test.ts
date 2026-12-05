import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaPpsQuantile, ppFuerArenaBoxscoreEintrag, resolveArenaPpsReferenz } from "@/lib/resolve/arena-pp-referenz";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { hudWertungsMass } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

/**
 * GEWICHTHEBEN „DIE SCHICHT“ (29.11., docs/design/gewichtheben-schicht-bau-29-11.md).
 *
 *  1. ANKER UND REFERENZ: C2 `gewichthebenSchicht`, E1 `duellSchicht`/`duellSchichtSolo`, PPS-Referenz `feldgroessenSchicht`.
 *  2. MOTOR: der Umschlag `formatByDisciplineId.gewichthebenFormat = "schicht"` schaltet die Sandsack-Schicht; ohne Umschlag bleiben es die
 *     sechs Hantel-Duelle (Fingerabdruck GESAMT); Stand = Silo-kg (Team-Score) bzw. gewonnene Slot-Duelle (Solo-Duelle), gezeigt = gebucht;
 *     jeder Spieler traegt (kein Nicht-Teilnehmer); die Beitraege je Seite summieren sich auf das Silo-kg der Seite.
 */

describe("Anker und PP-Referenz der Schicht", () => {
  it("C2-, E1-Anker und Referenz je Feldgroesse sind da und weichen vom Hantel-Duell ab", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      expect(ppSkalaAnker("gewichtheben", n, "schicht")).not.toBeNull();
      expect(ergebnisSkalaAnker("gewichtheben", "duell", n, "schicht")).not.toBeNull();
      expect(ergebnisSkalaAnker("gewichtheben", "duell", n, "schichtSolo")).not.toBeNull();
      const ref = resolveArenaPpsReferenz("gewichtheben", n, "feld", "schicht");
      expect(ref.feldgroesseGenutzt).toBe(n);
      expect(ref.referenz.iMittel).not.toBe(resolveArenaPpsReferenz("gewichtheben", n, "feld", "neu").referenz.iMittel);
      expect(arenaPpsQuantile("gewichtheben", n, "feld", "schicht")).not.toBeNull();
    }
    expect(ergebnisSkalaAnker("gewichtheben", "duell", 6, "schicht")!.knoten).not.toEqual(ergebnisSkalaAnker("gewichtheben", "duell", 6)!.knoten);
    const pp = (regel: "neu" | "schicht") => ppFuerArenaBoxscoreEintrag({ disciplineId: "gewichtheben", wert: 600, playerCount: 6, ppSkala: "an", regel });
    expect(pp("schicht")).toBeGreaterThan(0);
    expect(pp("schicht")).not.toBe(pp("neu"));
  });

  it("das Wertungsmass-Band nennt Silo-kg bzw. Slot-Duelle", () => {
    const team = hudWertungsMass("gewichtheben", "team", 6, false, null, "schicht");
    expect(team.marke).toBe("Team-Score");
    expect(team.satz).toContain("Silo-kg");
    const solo = hudWertungsMass("gewichtheben", "solo", 6, false, null, "schicht");
    expect(solo.marke).toBe("Solo-Duelle");
    expect(solo.satz).toContain("Slot gegen Slot");
    expect(hudWertungsMass("gewichtheben", "team", 6, false).satz).not.toContain("Die Schicht");
  });
});

// ------------------------------------------------------------------------------------------------------------------------
type Arena = {
  spieleBuehneHeben: (d: string, saat: number) => {
    seiten: number[];
    gesamtKg?: number[];
    kg?: number[];
    gewichthebenFormat?: string;
    wertungsModus?: string;
    boxscore: Array<{ name: string; wert: number }>;
    sandsackWegC?: { abgeliefertKg: number[] };
  };
  gewichthebenFormat: (m: unknown) => unknown;
  spieleSandsackWegC: (d: string, saat: number, o?: Record<string, unknown>) => { boxscore: Array<{ name: string; seite: number; wert: number; lastKg: number }> } | null;
  disziplinProbe: (d: string, o: Record<string, unknown>) => {
    spiele: Array<{ seiten?: number[]; teilnehmer: Array<{ n: string; side?: number; wert: number }> }>;
  };
};
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
async function motor(umschlag?: Record<string, unknown>): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim: familie[0]!.heim, gast: familie[0]!.gast, aufstellung: {}, mutatoren: [], ...(umschlag ? { formatByDisciplineId: umschlag } : {}) });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}
const h = (x: unknown) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);

// Jeder Fall rechnet mehrere volle Motor-Spiele (bis 6); unter CI-Last lag einer bei 20,5 s (Lauf 05.12.).
describe("Schicht im Motor", { timeout: 90_000 }, () => {
  let standard: Arena;
  let team: Arena;
  let solo: Arena;
  beforeAll(async () => {
    standard = await motor();
    team = await motor({ gewichthebenFormat: "schicht", wertungsModus: { gewichtheben: "team" } });
    solo = await motor({ gewichthebenFormat: "schicht", wertungsModus: { gewichtheben: "solo" } });
  }, 120_000);

  it("ohne Umschlag bleiben es die Hantel-Duelle; der Umschlag schaltet die Schicht, gezeigt = gebucht", () => {
    const hantel = standard.spieleBuehneHeben("gewichtheben", 7);
    expect(hantel.gewichthebenFormat).toBeUndefined();
    const a = team.spieleBuehneHeben("gewichtheben", 7);
    expect(a.gewichthebenFormat).toBe("schicht");
    expect(a.wertungsModus).toBe("team");
    // Team-Score = Silo-kg je Seite, ein Mass: kein kg-Tiebreak, kein Los.
    expect(a.seiten).toEqual(a.kg);
    expect(a.gesamtKg).toBeUndefined();
    expect(a.seiten[0]! + a.seiten[1]!).toBeGreaterThan(1000);
    // Der Messhebel rechnet dasselbe wie der Umschlag.
    standard.gewichthebenFormat({ wertung: "team" });
    expect(h(standard.spieleBuehneHeben("gewichtheben", 7))).toBe(h(a));
    standard.gewichthebenFormat(null);
    expect(standard.spieleBuehneHeben("gewichtheben", 7).gewichthebenFormat).toBeUndefined();
    const s = solo.spieleBuehneHeben("gewichtheben", 7);
    expect(s.wertungsModus).toBe("solo");
    expect(s.kg).toEqual(a.kg);
    // Sechs Slot-Duelle bei 6 je Seite: die Duellpunkte summieren sich auf 6 (Remis = je ½).
    expect(s.seiten[0]! + s.seiten[1]!).toBe(6);
  });

  it("ein Mass: Team-Score = abgelieferte kg der Seite, die Solo-Beitraege summieren sich auf dasselbe Silo-kg", () => {
    for (const saat of [3, 11, 29]) {
      const t = team.spieleBuehneHeben("gewichtheben", saat);
      expect(t.seiten[0]).toBe(Math.round(t.sandsackWegC!.abgeliefertKg[0]!));
      expect(t.seiten[1]).toBe(Math.round(t.sandsackWegC!.abgeliefertKg[1]!));
      const s = solo.spieleBuehneHeben("gewichtheben", saat);
      expect(Math.abs(s.kg![0]! - t.seiten[0]!) + Math.abs(s.kg![1]! - t.seiten[1]!)).toBeLessThanOrEqual(2);
    }
  });

  it("jeder Spieler traegt (kein Nicht-Teilnehmer) und hat eine Note", () => {
    for (const saat of [1, 7, 42]) {
      const x = team.spieleSandsackWegC("gewichtheben", saat, { flag: 10 });
      expect(x).not.toBeNull();
      for (const b of x!.boxscore) {
        expect(b.lastKg).toBeGreaterThan(0);
        expect(b.wert).toBeGreaterThan(0);
      }
    }
  });

  it("die Spielerwerte der Probe gleichen der Buchung (gleiche Saat, gleicher Bau)", () => {
    team.gewichthebenFormat({ wertung: "team" });
    const p = team.disziplinProbe("gewichtheben", { n: 2, jeSeite: 4, seitenDiag: true, saat0: 500000 });
    expect(p.spiele.length).toBeGreaterThan(0);
    for (const sp of p.spiele) {
      expect(sp.seiten![0]! + sp.seiten![1]!).toBeGreaterThan(0);
      expect(sp.teilnehmer.length).toBe(8);
    }
    team.gewichthebenFormat(null);
  });
});
