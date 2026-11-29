import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * HOCKEY-ROLLEN IM MOTOR (28.11., docs/design/hockey-rollen-bau-28-11.md).
 *
 *  1. RUECKWEG BIT-IDENTISCH: `hockeyRollen("alt")` und der Umschlag `formatByDisciplineId.hockey = "neu"` rechnen exakt die
 *     Torwart-Regel vom 22.11. (Fingerabdruck `spiele hockey/rollen-alt` = die frueheren `spiele hockey`-Zeilen
 *     1e83d67c8161/86de5c3617bf/d7bf5303d471); der Standard (Regel "rollen") rechnet anders.
 *  2. ROLLEN JE FELDGROESSE: 2 gegen 2 genau ein Offensiver und ein Defensiver, ab 3 je Seite genau ein Torwart.
 *  3. GEZEIGT = GEBUCHT: Offensiv- plus Abwehrteil minus Abzuege (Boxscore O/D) = gebuchter Spielerwert.
 *  4. VERHALTEN: die Defensive steht laenger in der eigenen Haelfte als die Offensiven, der Torwart bleibt im Tor, keine
 *     Spruenge ausserhalb der Bullys.
 */

type Hk = { rolle: string | null; off: number; def: number; minus: number; xgv: number };
type Teilnehmer = { n: string; seite: number; eig: number; wert: number; torwart?: boolean; slotId?: string; hk?: Hk };
type Spiel = { teilnehmer: Teilnehmer[]; hkRegel?: string; hkTore?: number[] };
type Probe = { varianten: Array<{ spiele: Spiel[] }> };
type Sonde = { ticks: number; stapelTicks: number; spieler: Array<{ rolle: string | null; spruenge: number; maxSchrittPx: number; eigeneHaelfte: number; zitternJeMin: number; torwartMaxPx?: number }> };
type Arena = {
  disziplinProbe: (d: string, o: Record<string, unknown>) => Probe;
  spiele: (d: string, saat: number) => unknown;
  hockeyRollen: (r: unknown) => unknown;
  hockeyRollenStand: () => { regel: string; spieler: Array<{ wert: number; torwart: boolean; rolle: string | null; teile: { off: number; def: number; minus: number } | null }> };
  hockeyBewegungsSonde: (saat: number, jeSeite: number) => Sonde;
  feldspielRollen: () => Record<string, Record<string, { fokus: string; marke?: string }>>;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = JSON.parse(
  readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"),
).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;

function oeffne(kader: boolean, umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (kader) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({
      heim: familie[0]!.heim, gast: familie[0]!.gast, aufstellung: {}, mutatoren: [],
      ...(umschlag ? { formatByDisciplineId: umschlag } : {}),
    });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  return kontext;
}
async function warteAuf(kontext: ReturnType<typeof baueMotorKontext>) {
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

let ohneKader: ReturnType<typeof baueMotorKontext>;
let standard: ReturnType<typeof baueMotorKontext>;
let gebuchtNeu: ReturnType<typeof baueMotorKontext>;
let A0: Arena;
let A: Arena;
let ANeu: Arena;

beforeAll(async () => {
  ohneKader = oeffne(false);
  standard = oeffne(true);
  gebuchtNeu = oeffne(true, { hockey: "neu" });
  A0 = await warteAuf(ohneKader);
  A = await warteAuf(standard);
  ANeu = await warteAuf(gebuchtNeu);
}, 120_000);

afterAll(() => {
  ohneKader?.aufraeumen();
  standard?.aufraeumen();
  gebuchtNeu?.aufraeumen();
});

const json = (x: unknown) => {
  const auf = new WeakSet<object>();
  return JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); }
    return w;
  });
};
const hash = (x: unknown) => createHash("sha256").update(json(x)).digest("hex").slice(0, 12);

describe("Hockey-Rollen: Rueckweg und Umschlag", () => {
  it("die Regel 'alt' trifft bit-genau die Torwart-Regel vom 22.11.; der Standard rechnet anders", () => {
    const erwartet: Record<number, string> = { 1: "1e83d67c8161", 7: "86de5c3617bf", 42: "d7bf5303d471" };
    A0.hockeyRollen("alt");
    try {
      for (const saat of [1, 7, 42]) expect(hash(A0.spiele("hockey", saat)), `Saat ${saat}`).toBe(erwartet[saat]);
    } finally {
      A0.hockeyRollen(null);
    }
    for (const saat of [1, 7, 42]) expect(hash(A0.spiele("hockey", saat)), `Saat ${saat}`).not.toBe(erwartet[saat]);
  });

  it("der Umschlag 'neu' rechnet wie der Messhebel 'alt' (gezeigt = gebucht)", () => {
    const rollen = json(A.spiele("hockey", 7));
    const umschlag = json(ANeu.spiele("hockey", 7));
    A.hockeyRollen("alt");
    const hebel = json(A.spiele("hockey", 7));
    A.hockeyRollen(null);
    expect(umschlag).toBe(hebel);
    expect(rollen).not.toBe(hebel);
    expect(json(A.spiele("hockey", 7))).toBe(rollen);
  });

  it("die Rollentabelle fuehrt Hockey mit Fokus und Marke je Slot (Slot 'transition', wie im Motor)", () => {
    const r = A.feldspielRollen().hockey!;
    expect(r.defensivewall).toEqual(expect.objectContaining({ fokus: "abwehr", marke: "D" }));
    expect(r.slotfinisher!.fokus).toBe("abschluss");
    expect(r.powerforward!.fokus).toBe("abschluss");
    expect(r.playmaker!.fokus).toBe("aufbau");
    expect(r.transition!.fokus).toBe("aufbau");
    expect(r.goaltender!.fokus).toBe("tor");
  });
});

function spiele(arena: Arena, n: number, jeSeite: number) {
  return arena.disziplinProbe("hockey", { n, kaderFamilie: familie, jeSeite, hockeyRollenDiag: true }).varianten.flatMap((v) => v.spiele);
}

describe("Hockey-Rollen: Feldgroessen und gezeigt = gebucht", () => {
  it("2 gegen 2: je Team genau ein Defensiver und ein Offensiver, kein Torwart; ab 3 je Seite genau ein Torwart", () => {
    for (const s of spiele(A, 2, 2)) {
      expect(s.hkRegel).toBe("rollen");
      for (const seite of [0, 1]) {
        const team = s.teilnehmer.filter((t) => t.seite === seite);
        expect(team.some((t) => t.torwart)).toBe(false);
        expect(team.filter((t) => t.hk!.rolle === "abwehr")).toHaveLength(1);
        expect(team.filter((t) => t.hk!.rolle === "abschluss" || t.hk!.rolle === "aufbau")).toHaveLength(1);
      }
    }
    for (const js of [3, 4, 6]) for (const s of spiele(A, 1, js)) for (const seite of [0, 1]) {
      expect(s.teilnehmer.filter((t) => t.seite === seite && t.torwart), `${js} je Seite`).toHaveLength(1);
    }
  }, 240_000);

  it("Offensiv- plus Abwehrteil minus Abzuege = gebuchter Spielerwert; Abwehr zaehlt (xGV > 0)", () => {
    for (const js of [2, 6]) {
      const liste = spiele(A, 2, js);
      let xgv = 0;
      for (const s of liste) for (const t of s.teilnehmer) {
        if (t.torwart) continue;
        expect(t.hk!.off + t.hk!.def - t.hk!.minus).toBeCloseTo(t.wert, 1);
        xgv += t.hk!.xgv;
      }
      expect(xgv, `${js} je Seite`).toBeGreaterThan(0);
    }
    A.spiele("hockey", 7);
    const stand = A.hockeyRollenStand();
    expect(stand.regel).toBe("rollen");
    for (const sp of stand.spieler) if (!sp.torwart) expect(sp.teile!.off + sp.teile!.def - sp.teile!.minus).toBeCloseTo(sp.wert, 6);
  }, 240_000);

  it("Rueckweg 'alt': keine Rollen, keine Abwehr-Buchung", () => {
    A.hockeyRollen("alt");
    try {
      const liste = spiele(A, 2, 2);
      expect(liste.every((s) => s.hkRegel === "neu")).toBe(true);
      expect(liste.flatMap((s) => s.teilnehmer).every((t) => t.hk!.rolle === null && t.hk!.xgv === 0)).toBe(true);
    } finally {
      A.hockeyRollen(null);
    }
  }, 240_000);
});

describe("Hockey-Rollen: Verhalten (Bewegungs-Sonde)", () => {
  it("die Defensive bleibt hinten, der Torwart im Tor, keine Spruenge ausser den Bullys", () => {
    for (const js of [2, 3, 6]) {
      const s = A.hockeyBewegungsSonde(7, js);
      const d = s.spieler.filter((x) => x.rolle === "abwehr");
      const o = s.spieler.filter((x) => x.rolle === "abschluss" || x.rolle === "aufbau");
      const mittel = (l: typeof d) => l.reduce((a, x) => a + x.eigeneHaelfte, 0) / l.length;
      expect(d.length, `${js} je Seite`).toBeGreaterThan(0);
      expect(mittel(d), `${js} je Seite`).toBeGreaterThan(mittel(o));
      for (const tw of s.spieler.filter((x) => x.rolle === "tor")) expect(tw.torwartMaxPx!).toBeLessThan(80);
      for (const x of s.spieler) expect(x.maxSchrittPx).toBeLessThan(12);
    }
  }, 240_000);
});
