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
 * FOOTBALL-GOAL-LINE-STAND (30.11., docs/design/football-goalline-bau-30-11.md).
 *  1. ANKER UND REFERENZ: C2 `footballGoalline`, E1 `duellGoalline`/`duellGoallineSolo`, PPS-Referenz `feldgroessenGoalline`.
 *  2. MOTOR: Umschlag `formatByDisciplineId.footballFormat = "goalline"`; ohne Umschlag bleibt das Football-Spiel; Stand = Touchdowns
 *     bzw. gewonnene Duelle (gezeigt = gebucht); jeder Spieler ist in jedem Versuch beteiligt; Wege statt Spruenge.
 */
describe("Anker und PP-Referenz des Goal-Line-Stands", () => {
  it("C2-, E1-Anker und Referenz je Feldgroesse sind da und weichen vom Football-Spiel ab", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      expect(ppSkalaAnker("football", n, "goalline")).not.toBeNull();
      expect(ergebnisSkalaAnker("football", "duell", n, "goalline")).not.toBeNull();
      expect(ergebnisSkalaAnker("football", "duell", n, "goallineSolo")).not.toBeNull();
      const ref = resolveArenaPpsReferenz("football", n, "feld", "goalline");
      expect(ref.feldgroesseGenutzt).toBe(n);
      expect(ref.referenz.iMittel).not.toBe(resolveArenaPpsReferenz("football", n, "feld", "neu").referenz.iMittel);
      expect(arenaPpsQuantile("football", n, "feld", "goalline")).not.toBeNull();
    }
    const pp = (regel: "neu" | "goalline") => ppFuerArenaBoxscoreEintrag({ disciplineId: "football", wert: 30, playerCount: 6, ppSkala: "an", regel });
    expect(pp("goalline")).toBeGreaterThan(0);
    expect(pp("goalline")).not.toBe(pp("neu"));
  });

  it("das Wertungsmass-Band nennt Touchdowns bzw. den Impact", () => {
    expect(hudWertungsMass("football", "team", 6, false, null, "goalline").satz).toContain("Touchdowns");
    expect(hudWertungsMass("football", "solo", 6, false, null, "goalline").marke).toBe("Solo-Duelle");
    expect(hudWertungsMass("football", "team", 6, false).satz).not.toContain("Goal-Line");
  });
});

type Arena = {
  spieleFeldspiel: (d: string, saat: number) => { seiten: number[]; touchdowns?: number[]; footballFormat?: string; wertungsModus?: string };
  footballFormat: (m: unknown) => unknown;
  footballGoallineBewegung: (saat: number, js: number) => { ticks: number; spieler: Array<{ spruenge: number; maxSchritt: number }> };
  disziplinProbe: (d: string, o: Record<string, unknown>) => {
    spiele: Array<{ gfTd?: number[]; gfN?: number; teilnehmer: Array<{ gf?: { bloecke: number; tds: number; guete: number } }> }>;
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

describe("Goal-Line-Stand im Motor", () => {
  let standard: Arena;
  let gl: Arena;
  let solo: Arena;
  beforeAll(async () => {
    standard = await motor();
    gl = await motor({ footballFormat: "goalline" });
    solo = await motor({ footballFormat: "goalline", wertungsModus: { football: "solo" } });
  }, 120_000);

  it("ohne Umschlag bleibt das Football-Spiel; der Umschlag schaltet den Goal-Line-Stand, gezeigt = gebucht", () => {
    expect(standard.spieleFeldspiel("football", 7).footballFormat).toBeUndefined();
    const a = gl.spieleFeldspiel("football", 7);
    expect(a.footballFormat).toBe("goalline");
    expect(a.wertungsModus).toBe("team");
    expect(a.seiten).toEqual(a.touchdowns);
    standard.footballFormat("goalline");
    expect(h(standard.spieleFeldspiel("football", 7))).toBe(h(a));
    standard.footballFormat(null);
    expect(standard.spieleFeldspiel("football", 7).footballFormat).toBeUndefined();
    const s = solo.spieleFeldspiel("football", 7);
    expect(s.wertungsModus).toBe("solo");
    expect(s.touchdowns).toEqual(a.touchdowns);
    expect(s.seiten[0]! + s.seiten[1]!).toBe(6);
  });

  it("jeder Spieler ist in jedem Versuch beteiligt (Blocks, Schub), Touchdowns summieren sich auf den Stand", () => {
    for (const js of [2, 4, 6]) {
      gl.footballFormat({ jeSeite: js });
      const x = gl.disziplinProbe("football", { n: 2, jeSeite: js, goallineDiag: true });
      gl.footballFormat(null);
      for (const sp of x.spiele) {
        expect(sp.gfN).toBe(js);
        for (const t of sp.teilnehmer) {
          expect(t.gf!.bloecke).toBeGreaterThan(8);
          expect(t.gf!.guete).toBeGreaterThan(0);
        }
        expect(sp.gfTd![0]! + sp.gfTd![1]!).toBe(sp.teilnehmer.reduce((a, t) => a + (t.gf?.tds ?? 0), 0));
      }
    }
  });

  it("Bewegung ohne Spruenge (Wege statt Teleports)", () => {
    const b = gl.footballGoallineBewegung(42, 6);
    expect(b.ticks).toBeGreaterThan(60 * 150);
    for (const sp of b.spieler) {
      expect(sp.spruenge).toBe(0);
      expect(sp.maxSchritt).toBeLessThan(14);
    }
  });
});
