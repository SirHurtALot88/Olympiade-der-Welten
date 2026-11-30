import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

/**
 * BASKETBALL-REGEL "DEFENSE" IM MOTOR (28.11., docs/design/basketball-bau-28-11.md).
 *
 *  1. RUECKWEG BIT-IDENTISCH: `basketballRegel("puste")` und der Umschlag `formatByDisciplineId.basketball = "neu"` rechnen
 *     exakt den Stand vom 22.11. (Fingerabdruck `spiele basketball/defense-alt` = die frueheren `spiele basketball`-Zeilen
 *     1dcbd995722b/4aa24b3936d0/0478707f7e77); der Standard (Regel "defense") rechnet anders.
 *  2. GEZEIGT = GEBUCHT: die xStop-Summe aus den Ereignissen (Boxscore) ist die gebuchte Summe, die der Spielerwert liest;
 *     die Boxscore-Stops sind gestoerte Fehlwuerfe, Summe der Spieler = Team.
 *  3. WIRKUNG: Ballverlust-Arten, Help Defense mit Antizipation, Rollentabelle gemeinsam fuer Basketball und Hockey.
 */

type Bb = { gest: number; stops: number; dfgV: number; dfgT: number; xstop: number; xstopE: number; to: number; stl: number; p3V: number; pusteMin: number | null };
type Teilnehmer = { n: string; eig: number; wert: number; slotId?: string; bb?: Bb };
type Spiel = { teilnehmer: Teilnehmer[]; bbTeam: Array<{ stops: number; gest: number; toArt: Record<string, number> }>; bbRegel: string };
type Probe = { varianten: Array<{ spiele: Spiel[] }> };
type Arena = {
  disziplinProbe: (d: string, o: Record<string, unknown>) => Probe;
  spiele: (d: string, saat: number) => unknown;
  basketballRegel: (r: unknown) => unknown;
  feldspielRollen: () => Record<string, Record<string, { fokus: string }>>;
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
let gebuchtPuste: ReturnType<typeof baueMotorKontext>;
let A0: Arena;
let A: Arena;
let APuste: Arena;

beforeAll(async () => {
  ohneKader = oeffne(false);
  standard = oeffne(true);
  gebuchtPuste = oeffne(true, { basketball: "neu" });
  A0 = await warteAuf(ohneKader);
  A = await warteAuf(standard);
  APuste = await warteAuf(gebuchtPuste);
}, 120_000);

afterAll(() => {
  ohneKader?.aufraeumen();
  standard?.aufraeumen();
  gebuchtPuste?.aufraeumen();
});

const json = (x: unknown) => {
  const auf = new WeakSet<object>();
  return JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); }
    return w;
  });
};
const hash = (x: unknown) => createHash("sha256").update(json(x)).digest("hex").slice(0, 12);

describe("Basketball-Regel 'defense': Rueckweg und Umschlag", () => {
  it("die Regel 'puste' trifft bit-genau den Stand vom 22.11.; der Standard rechnet anders", () => {
    const erwartet: Record<number, string> = { 1: "1dcbd995722b", 7: "4aa24b3936d0", 42: "0478707f7e77" };
    // Der Stand vom 22.11. rechnet mit der alten Spielzeit (Viertel zu 90 Sim-s, vor dem 30.11.).
    (A0 as unknown as { spielzeit: (r: unknown) => unknown }).spielzeit("alt");
    A0.basketballRegel("puste");
    try {
      for (const saat of [1, 7, 42]) expect(hash(A0.spiele("basketball", saat)), `Saat ${saat}`).toBe(erwartet[saat]);
    } finally {
      A0.basketballRegel(null);
      (A0 as unknown as { spielzeit: (r: unknown) => unknown }).spielzeit(null);
    }
    for (const saat of [1, 7, 42]) expect(hash(A0.spiele("basketball", saat)), `Saat ${saat}`).not.toBe(erwartet[saat]);
  });

  it("der Umschlag 'neu' rechnet wie der Messhebel 'puste' (gezeigt = gebucht)", () => {
    const defense = json(A.spiele("basketball", 7));
    const umschlag = json(APuste.spiele("basketball", 7));
    A.basketballRegel("puste");
    const hebel = json(A.spiele("basketball", 7));
    A.basketballRegel(null);
    expect(umschlag).toBe(hebel);
    expect(defense).not.toBe(hebel);
    expect(json(A.spiele("basketball", 7))).toBe(defense);
  });

  it("die Rollentabelle ist gemeinsam: Basketball mit Verhalten, Hockey mit Fokus je Slot", () => {
    const r = A.feldspielRollen();
    expect(r.basketball!.helpdefense!.fokus).toBe("abwehr");
    expect(r.basketball!.rimpressure!.fokus).toBe("abwehr");
    expect(r.basketball!.floorgeneral!.fokus).toBe("aufbau");
    expect(r.hockey!.defensivewall!.fokus).toBe("abwehr");
    expect(r.hockey!.goaltender!.fokus).toBe("tor");
  });
});

function spiele(arena: Arena, n: number, jeSeite: number) {
  const probe = arena.disziplinProbe("basketball", { n, kaderFamilie: familie, jeSeite, basketballDiag: true });
  return probe.varianten.flatMap((v) => v.spiele);
}

describe("Basketball-Regel 'defense': gezeigt = gebucht und Wirkung", () => {
  it("xStop aus den Ereignissen = gebucht; Stops je Spieler summieren sich zur Team-Zahl; Ballverlust-Arten", () => {
    const liste = spiele(A, 6, 6);
    expect(liste.every((s) => s.bbRegel === "defense")).toBe(true);
    let xs = 0, xsE = 0, toArten = new Set<string>();
    for (const s of liste) {
      for (const seite of [0, 1]) {
        const spielerStops = s.teilnehmer.filter((t, i) => (i < s.teilnehmer.length / 2 ? 0 : 1) === seite).reduce((a, t) => a + t.bb!.stops, 0);
        expect(spielerStops).toBe(s.bbTeam[seite]!.stops);
        for (const k of Object.keys(s.bbTeam[seite]!.toArt)) toArten.add(k);
      }
      for (const t of s.teilnehmer) { xs += t.bb!.xstop; xsE += t.bb!.xstopE; expect(t.bb!.stops).toBeLessThanOrEqual(t.bb!.gest); }
    }
    expect(xs).toBeGreaterThan(0);
    expect(Math.abs(xs - xsE)).toBeLessThan(0.05);
    for (const art of ["abgefangen", "amMann", "fehlpass"]) expect(toArten.has(art), art).toBe(true);
  }, 240_000);

  it("Rueckweg 'puste': keine xStop-Buchung, Boxscore-Zahlen (Stufe 0) trotzdem da", () => {
    A.basketballRegel("puste");
    try {
      const liste = spiele(A, 4, 4);
      expect(liste.every((s) => s.bbRegel === "puste")).toBe(true);
      const alle = liste.flatMap((s) => s.teilnehmer);
      expect(alle.every((t) => t.bb!.xstop === 0)).toBe(true);
      expect(alle.reduce((a, t) => a + t.bb!.gest, 0)).toBeGreaterThan(0);
      expect(alle.reduce((a, t) => a + t.bb!.p3V, 0)).toBeGreaterThan(0);
    } finally {
      A.basketballRegel(null);
    }
  }, 240_000);
});
