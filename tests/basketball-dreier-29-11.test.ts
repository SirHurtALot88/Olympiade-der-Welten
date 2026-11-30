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
 * BASKETBALL-DREIER-SHOOTOUT (29.11., docs/design/basketball-dreier-bau-29-11.md).
 *
 *  1. ANKER UND REFERENZ: C2 `basketballDreier`, E1 `duellDreier`/`duellDreierSolo`, PPS-Referenz `feldgroessenDreier`.
 *  2. MOTOR: der Umschlag `formatByDisciplineId.basketballFormat = "dreier"` schaltet den Dreier-Shootout; ohne Umschlag bleibt
 *     das Feldspiel (Fingerabdruck GESAMT); Stand = Treffer-Punkte bzw. gewonnene Duelle (gezeigt = gebucht); jeder Spieler wirft
 *     in jedem Durchgang (kein Nicht-Teilnehmer); Hoechstwert 31 je Durchgang; Wege statt Spruenge.
 */

describe("Anker und PP-Referenz des Dreier-Shootouts", () => {
  it("C2-, E1-Anker und Referenz je Feldgroesse sind da und weichen vom Feldspiel ab", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      expect(ppSkalaAnker("basketball", n, "dreier")).not.toBeNull();
      expect(ergebnisSkalaAnker("basketball", "duell", n, "dreier")).not.toBeNull();
      expect(ergebnisSkalaAnker("basketball", "duell", n, "dreierSolo")).not.toBeNull();
      const ref = resolveArenaPpsReferenz("basketball", n, "feld", "dreier");
      expect(ref.feldgroesseGenutzt).toBe(n);
      expect(ref.referenz.iMittel).not.toBe(resolveArenaPpsReferenz("basketball", n, "feld", "neu").referenz.iMittel);
      expect(arenaPpsQuantile("basketball", n, "feld", "dreier")).not.toBeNull();
    }
    expect(ergebnisSkalaAnker("basketball", "duell", 6, "dreier")!.knoten).not.toEqual(ergebnisSkalaAnker("basketball", "duell", 6)!.knoten);
    const pp = (regel: "defense" | "dreier") => ppFuerArenaBoxscoreEintrag({ disciplineId: "basketball", wert: 20, playerCount: 6, ppSkala: "an", regel });
    expect(pp("dreier")).toBeGreaterThan(0);
    expect(pp("dreier")).not.toBe(pp("defense"));
  });

  it("das Wertungsmass-Band nennt das Ergebnis nur nach Treffern", () => {
    const team = hudWertungsMass("basketball", "team", 6, false, null, "dreier");
    expect(team.marke).toBe("Team-Score");
    expect(team.satz).toContain("Wurfgüte zählt nicht fürs Ergebnis");
    expect(hudWertungsMass("basketball", "solo", 6, false, null, "dreier").marke).toBe("Solo-Duelle");
    expect(hudWertungsMass("basketball", "team", 6, false).satz).not.toContain("Dreier-Shootout");
  });
});

// ------------------------------------------------------------------------------------------------------------------------
type Arena = {
  spieleFeldspiel: (d: string, saat: number) => { seiten: number[]; punkte?: number[]; basketballFormat?: string; wertungsModus?: string; boxscore: Array<{ name: string; wert: number }> };
  basketballFormat: (m: unknown) => unknown;
  basketballDreierStand: () => unknown;
  basketballDreierBewegung: (saat: number, js: number) => { ticks: number; stapel: number; spieler: Array<{ spruenge: number; maxSchritt: number }> };
  disziplinProbe: (d: string, o: Record<string, unknown>) => {
    spiele: Array<{ bdPunkte?: number[]; bdSeiten?: number[]; bdN?: number; teilnehmer: Array<{ n: string; bd?: { punkte: number; guete: number; wuerfe: number; treffer: number; money: number; tief: number } }> }>;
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

describe("Dreier-Shootout im Motor", () => {
  let standard: Arena;
  let dreier: Arena;
  let solo: Arena;
  beforeAll(async () => {
    standard = await motor();
    dreier = await motor({ basketballFormat: "dreier" });
    solo = await motor({ basketballFormat: "dreier", wertungsModus: { basketball: "solo" } });
  }, 120_000);

  it("ohne Umschlag bleibt das Feldspiel; der Umschlag schaltet den Dreier-Shootout, gezeigt = gebucht", () => {
    expect(standard.spieleFeldspiel("basketball", 7).basketballFormat).toBeUndefined();
    const a = dreier.spieleFeldspiel("basketball", 7);
    expect(a.basketballFormat).toBe("dreier");
    expect(a.wertungsModus).toBe("team");
    expect(a.seiten).toEqual(a.punkte);
    // Der Messhebel rechnet dasselbe wie der Umschlag.
    standard.basketballFormat("dreier");
    expect(h(standard.spieleFeldspiel("basketball", 7))).toBe(h(a));
    standard.basketballFormat(null);
    expect(standard.spieleFeldspiel("basketball", 7).basketballFormat).toBeUndefined();
    const s = solo.spieleFeldspiel("basketball", 7);
    expect(s.wertungsModus).toBe("solo");
    expect(s.punkte).toEqual(a.punkte);
    // Sechs Duelle bei 6 je Seite: die Duellpunkte summieren sich auf 6.
    expect(s.seiten[0]! + s.seiten[1]!).toBe(6);
  });

  it("jeder Spieler wirft in jedem Durchgang (je Feldgroesse 3/2/2/1/1), nie mehr als 31 Punkte je Durchgang", () => {
    const durchgaenge: Record<number, number> = { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1 };
    for (const js of [2, 3, 4, 5, 6]) {
      dreier.basketballFormat({ jeSeite: js });
      const x = dreier.disziplinProbe("basketball", { n: 2, jeSeite: js, dreierDiag: true });
      dreier.basketballFormat(null);
      for (const sp of x.spiele) {
        expect(sp.bdN).toBe(js);
        for (const t of sp.teilnehmer) {
          // Mindestens die Haelfte der 22 Baelle je Durchgang kommt zum Wurf (kein Nicht-Teilnehmer).
          expect(t.bd!.wuerfe).toBeGreaterThan(11 * durchgaenge[js]!);
          expect(t.bd!.wuerfe).toBeLessThanOrEqual(22 * durchgaenge[js]!);
          expect(t.bd!.punkte).toBeLessThanOrEqual(31 * durchgaenge[js]!);
          expect(t.bd!.guete).toBeGreaterThan(0);
        }
        expect(sp.bdPunkte![0]! + sp.bdPunkte![1]!).toBe(sp.teilnehmer.reduce((a, t) => a + (t.bd?.punkte ?? 0), 0));
      }
    }
  });

  it("Bewegung ohne Spruenge (Wege statt Teleports)", () => {
    const b = dreier.basketballDreierBewegung(42, 6);
    expect(b.ticks).toBeGreaterThan(60 * 150);
    for (const sp of b.spieler) {
      expect(sp.spruenge).toBe(0);
      expect(sp.maxSchritt).toBeLessThan(14);
    }
  });
});
