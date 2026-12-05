import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { arenaPpsQuantile, arenaPpsRolle } from "@/lib/resolve/arena-pp-referenz";
import { SPIELZEIT_KONSTANTE, spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";

/**
 * HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): das Hockey-Feldspiel der Regel "rollen" spielt unter der Spielzeit-Regel
 * "kurz" drei Drittel zu 40 statt 80 Sim-s, dazu das Paket der Regel (Zweikampf-Schaerfe, Spielerwert-Gewichte, Torwart-Basis je Feldgroesse).
 *  1. MOTOR: kurz -> Drittel 40 und Paket; alt -> Drittel 80 und bit-gleich zu den frueheren Zeilen (SPIELZEIT-ALT); ohne die Rollen-Regel
 *     (Rollen-alt, Torwart-alt) bleiben die Drittel auch unter "kurz" bei 80.
 *  2. GEZEIGT = GEBUCHT: der Boxscore (O, D, Abzuege) und der Spielerwert rechnen dieselben Gewichte der Regel.
 *  3. ANKER: "spielzeitAlt" fuer Hockey nur im Feldspiel der Regel "rollen"; Referenz und Anker der alten Spielzeit stehen unter
 *     `feldgroessenSpielzeitAlt` / `hockeySpielzeitAlt` / `duellSpielzeitAlt` und sind die Werte von vor dem 01.12.
 */

type Arena = {
  spielzeit: (r: unknown) => unknown;
  spielzeitStand: () => { regel: { hk?: { schaerfe: number; wert: Record<string, number> } }; hockeyDauer: number };
  spiele: (d: string, saat: number) => unknown;
  hockeyRollen: (r: unknown) => unknown;
  disziplinProbe: (d: string, o: Record<string, unknown>) => {
    spiele: Array<{ teilnehmer: Array<{ wert: number; torwart?: boolean; hk: { off: number; def: number; minus: number; roh: { wert: number } } }> }>;
  };
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const sicher = (x: unknown) => {
  const auf = new WeakSet();
  return JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") {
      if (auf.has(w)) return "[verweis]";
      auf.add(w);
    }
    return w;
  });
};
const h = (x: unknown) => createHash("sha256").update(sicher(x)).digest("hex").slice(0, 12);

// `spiele hockey 1|7|42` auf main vor dem 01.12. (GESAMT 342399285fff) -- heute SPIELZEIT-ALT.
const ALT_HOCKEY = ["61abc6949cc7", "0a5906b97aeb", "90f40ebd443e"];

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

function battleSave(opts: { seasonId: string; gebucht: string[]; hockeyRollen?: "neu" | "rollen" }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.hockeyRollen ? { hockeyRollen: { seasonId: opts.seasonId, wechsel: [{ ab: null, format: opts.hockeyRollen }] } } : {}),
    },
  } as never;
}

describe("Hockey kuerzer: Motor", () => {
  it("kurz: drei Drittel zu 40 Sim-s mit dem Paket; die TS-Spiegelung stimmt", async () => {
    const A = await oeffne();
    A.spielzeit("kurz");
    A.spiele("hockey", 1);
    expect(A.spielzeitStand().hockeyDauer).toBe(40);
    expect(SPIELZEIT_KONSTANTE.kurz.hockeyDauer).toBe(40);
    const hk = A.spielzeitStand().regel.hk as unknown as {
      schaerfe: number; nur: string[]; twWahlGuete: boolean; twGueteEig: boolean; twEig: { ref: number; je: Record<string, [number, number]> };
    };
    expect(hk.schaerfe).toBe(2.5);
    expect(hk.nur).toContain("TECHNIK");
    // Stetige Torwart-Basis (05.12.): eine Gerade je Feldspielerzahl 2..5, steigend in der Eignung; Wahl nach der Torwart-Guete.
    for (const f of ["2", "3", "4", "5"]) expect(hk.twEig.je[f][1]).toBeGreaterThan(0);
    expect(hk.twWahlGuete && hk.twGueteEig).toBe(true);
    A.spielzeit("alt");
    A.spiele("hockey", 1);
    expect(A.spielzeitStand().hockeyDauer).toBe(80);
    A.spielzeit(null);
  });

  it("alt ist bit-gleich zum Motor vor dem 01.12., kurz rechnet anders", async () => {
    const A = await oeffne();
    A.spielzeit("alt");
    expect([1, 7, 42].map((s) => h(A.spiele("hockey", s)))).toEqual(ALT_HOCKEY);
    A.spielzeit("kurz");
    expect(h(A.spiele("hockey", 1))).not.toBe(ALT_HOCKEY[0]);
    A.spielzeit(null);
    const umschlagAlt = await oeffne({ spielzeit: "alt" });
    expect(h(umschlagAlt.spiele("hockey", 7))).toBe(ALT_HOCKEY[1]);
  });

  it("ohne die Rollen-Regel (Rollen-alt) bleiben die Drittel auch unter kurz bei 80", async () => {
    const A = await oeffne();
    A.spielzeit("kurz");
    A.hockeyRollen("alt");
    A.spiele("hockey", 1);
    expect(A.spielzeitStand().hockeyDauer).toBe(80);
    A.hockeyRollen(null);
    A.spielzeit(null);
  });

  it("gezeigt = gebucht: O + D - Abzuege ist der Spielerwert, auch unter den Gewichten der Regel kurz", async () => {
    const A = await oeffne();
    A.spielzeit("kurz");
    const x = A.disziplinProbe("hockey", { n: 2, hockeyRollenDiag: true });
    let geprueft = 0;
    for (const s of x.spiele)
      for (const t of s.teilnehmer) {
        expect(t.hk.roh.wert).toBeCloseTo(t.wert, 1);
        if (t.torwart) continue;
        expect(t.hk.off + t.hk.def - t.hk.minus).toBeCloseTo(t.hk.roh.wert, 6);
        geprueft += 1;
      }
    expect(geprueft).toBeGreaterThan(5);
    A.spielzeit(null);
  });
});

describe("Hockey kuerzer: Anker", () => {
  it("spielzeitAlt nur im Feldspiel der Regel rollen und nur mit der alten Spielzeit", () => {
    // Laufende Saison ohne Spielzeit-Stempel = alte Spielzeit; die Rollen-Regel steht im eigenen Stempel.
    const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"], hockeyRollen: "rollen" });
    const neu = battleSave({ seasonId: "season-1", gebucht: [] });
    expect(spielzeitAnkerVariante(alt, "hockey", "md-2")).toBe("spielzeitAlt");
    // Ohne Rollen-Stempel spielt eine begonnene Saison die Torwart-Regel ohne Rollen ("neu") -- die hat eigene Anker.
    expect(spielzeitAnkerVariante(battleSave({ seasonId: "season-2", gebucht: ["md-1"] }), "hockey", "md-2")).toBeUndefined();
    expect(spielzeitAnkerVariante(neu, "hockey", "md-1")).toBeUndefined();
    expect(spielzeitAnkerVariante(battleSave({ seasonId: "season-2", gebucht: ["md-1"], hockeyRollen: "neu" }), "hockey", "md-2")).toBeUndefined();
    expect(arenaPpsRolle("hockey", true, "spielzeitAlt")).toBe("feld");
  });

  it("kurz hat eigene Referenz und Anker, die alte Spielzeit behaelt die bisherigen", () => {
    const med = (q: ReturnType<typeof arenaPpsQuantile>) => q!.find(([p]) => p === 0.5)![1];
    for (const k of [2, 3, 4, 5, 6]) {
      const kurz = arenaPpsQuantile("hockey", k, "feld", "neu");
      const alt = arenaPpsQuantile("hockey", k, "feld", "spielzeitAlt");
      expect(kurz && alt).toBeTruthy();
      expect(med(kurz)).toBeLessThan(med(alt));
    }
    expect(ppSkalaAnker("hockey", 6, "spielzeitAlt")).toBeTruthy();
    expect(JSON.stringify(ppSkalaAnker("hockey", 6, "spielzeitAlt"))).not.toBe(JSON.stringify(ppSkalaAnker("hockey", 6)));
    expect(JSON.stringify(ergebnisSkalaAnker("hockey", "duell", 6, "spielzeitAlt"))).not.toBe(JSON.stringify(ergebnisSkalaAnker("hockey", "duell", 6)));
  });
});
