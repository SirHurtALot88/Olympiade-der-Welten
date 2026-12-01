import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  DAUER_BLOECKE,
  DAUER_BLOECKE_NEU2,
  DAUER_DISZIPLINEN,
  dauerBetrifft,
  dauerBloeckeFuer,
  dauerRegelFuer,
  dauerStempelNachLaden,
  dauerWertFaktor,
  dauerWertFaktorFuer,
  dauerWirksam,
} from "@/lib/resolve/dauer-nach-kadergroesse";

/**
 * DAUER BREAKING UND I-SPY (01.12., docs/design/dauer-breaking-ispy-01-12.md): Regel "neu2" = "neu" plus I-Spy (zwei Hallen) und Breaking
 * (Tag-Team: mehr Umlaeufe, Gauntlet: zwei Ketten). Waechter: (1) Tabelle Motor = TS, (2) Stempel (gebuchte Spieltage bleiben), (3) Umschlag,
 * (4) Motor: Hallen, Umlaeufe, Runden, gezeigt = gebucht, (5) Anker.
 */
// FORMAT-VARIANTEN (29.11.): hier gilt der Weg ohne Ziehung je Spiel (wie tests/breaking-format.test.ts), damit das Breaking-Format vom Stempel kommt.
const formatVariantenVorher = { s: process.env.OLY_FORMAT_VARIANTEN, b: process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN };
beforeAll(() => {
  process.env.OLY_FORMAT_VARIANTEN = "aus";
  delete process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN;
});
afterAll(() => {
  if (formatVariantenVorher.s === undefined) delete process.env.OLY_FORMAT_VARIANTEN;
  else process.env.OLY_FORMAT_VARIANTEN = formatVariantenVorher.s;
  if (formatVariantenVorher.b !== undefined) process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN = formatVariantenVorher.b;
});

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
void readFileSync;

type Arena = {
  dauerStand: () => { regel: string; tabelle: Record<string, number[]> };
  buehneInhaltSonde: (d: string, saat: number) => {
    bloecke: number; rundenN: number; done: boolean; pausen: number; grenzen: number; seiten: [number, number];
    teilnehmer: Array<{ gezeigt: number; runden: number; summe: number }>;
  } | null;
  spieleBuehneGauntlet: (d: string, saat: number) => { seiten: [number, number]; anzeige: { werte: [number, number] } } | null;
  spieleBuehneAuftritt: (d: string, saat: number) => { seiten: [number, number] } | null;
  breakingEnde: () => { art: string; gaenge: number; anschlaege: number; lebende: [number, number]; runden?: unknown[] } | null;
  breakingProtokoll: () => Array<{ art: string; umlauf?: number }>;
  breakingFormat: (r: unknown) => unknown;
  buehneJeSeiteQa: (n: number) => number | null;
  setDisc: (d: string) => void;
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

function battleSave(seasonId: string, gebucht: string[], stempel?: { seasonId: string; regel: "alt" | "neu" | "neu2" }, breakingGauntlet = false) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId, matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })), ...(stempel ? { dauerRegel: stempel } : {}),
      ...(breakingGauntlet ? { breakingFormat: { seasonId, wechsel: [{ ab: null, format: "gauntlet" }] } } : {}) },
  } as never;
}

describe("Dauer Breaking/I-Spy: Tabelle und Betroffenheit", () => {
  it("die Tabelle der Regel neu2 im Motor ist die Tabelle in TS", async () => {
    const A = await oeffne({ dauer: "neu2" });
    const stand = A.dauerStand();
    expect(stand.regel).toBe("neu2");
    expect(Object.keys(stand.tabelle).sort()).toEqual(Object.keys(DAUER_BLOECKE_NEU2).sort());
    for (const d of Object.keys(DAUER_BLOECKE_NEU2)) expect(stand.tabelle[d], d).toEqual([...DAUER_BLOECKE_NEU2[d]]);
    // "neu" bleibt der Stand vom 30.11.: ohne I-Spy.
    const B = await oeffne({ dauer: "neu" });
    expect(Object.keys(B.dauerStand().tabelle).sort()).toEqual([...DAUER_DISZIPLINEN].sort());
    expect(B.dauerStand().tabelle["showcase"]).toEqual([...DAUER_BLOECKE["showcase"]]);
  });

  it("neu betrifft die fuenf vom 30.11., neu2 dazu I-Spy und Breaking, alt keine", () => {
    for (const d of DAUER_DISZIPLINEN) { expect(dauerBetrifft("neu", d)).toBe(true); expect(dauerBetrifft("neu2", d)).toBe(true); expect(dauerBetrifft("alt", d)).toBe(false); }
    for (const d of ["i-spy", "breaking"]) { expect(dauerBetrifft("neu", d)).toBe(false); expect(dauerBetrifft("neu2", d)).toBe(true); expect(dauerBetrifft("alt", d)).toBe(false); }
    expect(dauerBetrifft("neu2", "hockey")).toBe(false);
    expect(dauerBloeckeFuer("neu2", "i-spy")).toEqual([2, 20]);
    expect(dauerBloeckeFuer("neu", "i-spy")).toBeNull();
    expect(dauerBloeckeFuer("alt", "i-spy")).toBeNull();
  });
});

describe("Dauer Breaking/I-Spy: Stempel und Umschlag", () => {
  const ENV = ["OLY_DAUER_REGEL", "NEXT_PUBLIC_OLY_DAUER_REGEL"];
  const vorher = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
  afterEach(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
  });

  it("Vorgabe ist neu2; neues Spiel und neue Saison stempeln neu2, Schalter neu behaelt den Stand vom 30.11.", () => {
    delete process.env.OLY_DAUER_REGEL; delete process.env.NEXT_PUBLIC_OLY_DAUER_REGEL;
    expect(dauerStempelNachLaden(battleSave("season-1", []))).toEqual({ seasonId: "season-1", regel: "neu2" });
    expect(dauerStempelNachLaden(battleSave("season-1", []), "neu")).toEqual({ seasonId: "season-1", regel: "neu" });
    expect(dauerStempelNachLaden(battleSave("season-3", [], { seasonId: "season-2", regel: "neu" }), "neu2")).toEqual({ seasonId: "season-3", regel: "neu2" });
    expect(dauerStempelNachLaden(battleSave("season-2", ["md-1"]), "neu2")).toEqual({ seasonId: "season-2", regel: "alt" });
  });

  it("gebuchte Spieltage bleiben: eine Saison mit Stempel neu und gebuchtem Spieltag bleibt bei neu, ohne gebuchten Spieltag zieht sie auf neu2 nach", () => {
    const mitSpieltag = battleSave("season-1", ["md-1"], { seasonId: "season-1", regel: "neu" });
    expect(dauerStempelNachLaden(mitSpieltag, "neu2")).toEqual({ seasonId: "season-1", regel: "neu" });
    const ohne = battleSave("season-1", [], { seasonId: "season-1", regel: "neu" });
    expect(dauerStempelNachLaden(ohne, "neu2")).toEqual({ seasonId: "season-1", regel: "neu2" });
    // der Schalter allein aendert einen gueltigen Stempel nie: neu2 bleibt neu2, auch wenn der Schalter auf neu steht
    process.env.OLY_DAUER_REGEL = "neu";
    expect(dauerRegelFuer(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }))).toBe("neu2");
    process.env.OLY_DAUER_REGEL = "aus-sofort";
    expect(dauerRegelFuer(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }))).toBe("alt");
  });

  it("dauerWirksam: I-Spy und Breaking nur unter neu2", () => {
    const g = (regel: "alt" | "neu" | "neu2") => battleSave("season-1", [], { seasonId: "season-1", regel });
    for (const d of ["i-spy", "breaking"]) {
      expect(dauerWirksam(g("neu2") as never, d, "md-1")).toBe(true);
      expect(dauerWirksam(g("neu") as never, d, "md-1")).toBe(false);
      expect(dauerWirksam(g("alt") as never, d, "md-1")).toBe(false);
    }
    expect(dauerWirksam(g("neu") as never, "tennis", "md-1")).toBe(true);
  });

  it("der Umschlag traegt die Regel fuer Breaking und I-Spy (neu und neu2) und fuer alle", () => {
    for (const regel of ["neu", "neu2"] as const) {
      const g = battleSave("season-1", [], { seasonId: "season-1", regel });
      for (const d of ["breaking", "i-spy"]) expect(arenaFormatByDisciplineId(g as never, "md-1", d)?.dauer, `${d} ${regel}`).toBe(regel);
      expect(arenaFormatByDisciplineId(g as never, "md-1", "alle")?.dauer).toBe(regel);
    }
    expect(arenaFormatByDisciplineId(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }) as never, "md-1", "hockey")?.dauer).toBeUndefined();
  });
});

describe("Dauer Breaking/I-Spy: Motor", () => {
  it("I-Spy: zwei Hallen zu je 20 Zuegen mit Zwischenstand-Tafel; neu und alt ein Block zu 32", async () => {
    const A2 = await oeffne({ dauer: "neu2" });
    A2.setDisc("i-spy");
    A2.buehneJeSeiteQa(6);
    const s = A2.buehneInhaltSonde("i-spy", 1)!;
    expect(s.bloecke).toBe(2);
    expect(s.rundenN).toBe(40);
    expect(s.done).toBe(true);
    expect(s.pausen).toBe(1);
    for (const t of s.teilnehmer) { expect(t.runden).toBe(40); expect(t.gezeigt).toBe(40); }
    // gezeigt = gebucht: die Summe der Hallen ist der Stand, den die Buchung liest
    const gebucht = A2.spieleBuehneAuftritt("i-spy", 1)!;
    expect(s.seiten).toEqual(gebucht.seiten);
    for (const regel of ["neu", "alt"]) {
      const A = await oeffne({ dauer: regel });
      A.setDisc("i-spy");
      A.buehneJeSeiteQa(6);
      const e = A.buehneInhaltSonde("i-spy", 1)!;
      expect(e.bloecke, regel).toBe(1);
      expect(e.rundenN, regel).toBe(32);
      expect(e.pausen, regel).toBe(0);
    }
  }, 120000);

  it("Breaking Tag-Team: zwei Kaempfe, in Runde 2 beginnt die Eskalation hoeher, eine Tafel dazwischen, Stand = Lebende beider Kaempfe", async () => {
    const A2 = await oeffne({ dauer: "neu2", breaking: "tagteam" });
    A2.setDisc("breaking");
    A2.buehneJeSeiteQa(6);
    const s2 = A2.buehneInhaltSonde("breaking", 1)!;
    const e2 = A2.breakingEnde()!;
    const anschlaege = A2.breakingProtokoll().filter((p) => p.art === "anschlag");
    expect(s2.done).toBe(true);
    expect(s2.grenzen).toBe(1);
    expect(s2.pausen).toBe(1);
    expect(e2.runden?.length).toBe(2);
    expect(e2.art).toBe("aufgabe");
    // Umlauf 1 der Runde 2 spielt mit dem Schaden des dritten Umlaufs: die Eskalation laeuft ueber die Runden weiter
    expect(Math.max(...anschlaege.map((p) => p.umlauf ?? 0))).toBeGreaterThanOrEqual(3);
    const A1 = await oeffne({ dauer: "neu", breaking: "tagteam" });
    A1.setDisc("breaking");
    A1.buehneJeSeiteQa(6);
    const s1 = A1.buehneInhaltSonde("breaking", 1)!;
    const e1 = A1.breakingEnde()!;
    expect(s1.grenzen).toBe(0);
    expect(e1.runden).toBeUndefined();
    expect(e1.anschlaege).toBeLessThan(450);
    expect(e2.anschlaege).toBeGreaterThan(e1.anschlaege * 1.5);
    // gezeigt = gebucht: Lebende ueber beide Kaempfe = gebuchter Seitenstand
    const gebucht = A2.spieleBuehneGauntlet("breaking", 1)!;
    expect(s2.seiten).toEqual(gebucht.seiten);
    expect(gebucht.seiten[0] + gebucht.seiten[1]).toBeGreaterThanOrEqual(2);
    expect(gebucht.seiten[0] + gebucht.seiten[1]).toBeLessThanOrEqual(12);
  }, 120000);

  it("Breaking Gauntlet: zwei Ketten, Stand = Lebende ueber beide Runden (gezeigt = gebucht); neu bleibt eine Kette", async () => {
    const A2 = await oeffne({ dauer: "neu2", breaking: "gauntlet" });
    A2.setDisc("breaking");
    A2.buehneJeSeiteQa(6);
    const s2 = A2.buehneInhaltSonde("breaking", 1)!;
    const g2 = A2.spieleBuehneGauntlet("breaking", 1)!;
    expect(s2.done).toBe(true);
    expect(s2.pausen).toBe(1);
    expect(s2.seiten).toEqual(g2.seiten);
    // in jeder Kette ist ein Team aufgebraucht, das andere hat 1..6 Lebende: die Summe ueber zwei Ketten liegt zwischen 2 und 12
    expect(g2.seiten[0] + g2.seiten[1]).toBeGreaterThanOrEqual(2);
    expect(g2.seiten[0] + g2.seiten[1]).toBeLessThanOrEqual(12);
    expect(g2.anzeige.werte[0] + g2.anzeige.werte[1]).toBe(24 - (g2.seiten[0] + g2.seiten[1]));
    const A1 = await oeffne({ dauer: "neu", breaking: "gauntlet" });
    A1.setDisc("breaking");
    A1.buehneJeSeiteQa(6);
    const s1 = A1.buehneInhaltSonde("breaking", 1)!;
    expect(s1.pausen).toBe(0);
    expect(Math.min(...s1.seiten)).toBe(0);
  }, 120000);
});

describe("Dauer Breaking/I-Spy: Anker", () => {
  it("Faktoren fuer I-Spy, Breaking und Breaking-Gauntlet je k gemessen; nur unter neu2 wirksam", () => {
    for (const d of ["i-spy", "breaking", "breaking-gauntlet"]) {
      for (const k of [2, 3, 4, 5, 6]) {
        const f = dauerWertFaktor(d, k);
        expect(f, `${d} k=${k}`).not.toBeNull();
        expect(f!.qAlt?.length).toBeGreaterThan(5);
        expect(f!.qNeu?.length).toBe(f!.qAlt!.length);
      }
    }
    const g = (regel: "alt" | "neu" | "neu2") => battleSave("season-1", [], { seasonId: "season-1", regel });
    for (const d of ["i-spy", "breaking"]) {
      expect(dauerWertFaktorFuer(g("neu") as never, d, 6, "md-1")).toBeNull();
      expect(dauerWertFaktorFuer(g("alt") as never, d, 6, "md-1")).toBeNull();
      expect(dauerWertFaktorFuer(g("neu2") as never, d, 6, "md-1")).not.toBeNull();
    }
    // I-Spy: die Summe zweier Hallen ist groesser, Breaking zaehlt die Lebenden zweier Kaempfe -> die E1-Marge waechst
    expect(dauerWertFaktorFuer(g("neu2") as never, "i-spy", 6, "md-1")!.marge).toBeGreaterThan(1);
    expect(dauerWertFaktorFuer(g("neu2") as never, "breaking", 6, "md-1")!.marge).toBeGreaterThan(1);
    expect(dauerWertFaktorFuer(g("neu2") as never, "tennis", 6, "md-1")!.marge).toBe(1);
    // Gauntlet: eigener Schluessel (eigene Referenz), zwei Ketten -> die Marge in Lebenden waechst
    const gauntlet = battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }, true);
    const fg = dauerWertFaktorFuer(gauntlet as never, "breaking", 6, "md-1")!;
    expect(fg.marge).toBeGreaterThan(1);
    expect(fg.p50).toBeCloseTo(dauerWertFaktor("breaking-gauntlet", 6)!.p50, 6);
    expect(fg.p50).not.toBeCloseTo(dauerWertFaktor("breaking", 6)!.p50, 3);
  });
});
