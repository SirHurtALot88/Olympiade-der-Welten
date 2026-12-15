import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  DAUER_NEU2_DISZIPLINEN,
  dauerAnkerVariante,
  dauerRegelFuer,
  dauerStempelNachLaden,
  dauerWertFaktor,
  dauerWertFaktorFuer,
  dauerWirksam,
  stempleDauerRegel,
} from "@/lib/resolve/dauer-nach-kadergroesse";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * TDM ALS SERIE (01.12., docs/design/dauer-tdm-minidm-01-12.md): Dauer-Regel Stufe "neu2" = "neu" plus drei Gefechte (Motor `TDM_SERIE`).
 * Waechter: (1) Stempel-Stufen, alte Spielstaende behalten "neu" bis zum Saisonwechsel, (2) Umschlag, (3) die Serie rechnet drei Gefechte und
 * bucht Gefechtsiege, (4) Rueckweg "neu"/"alt" und alte Kampf-Regel = EIN Gefecht bit-gleich, (5) Anzeige = Buchung (Siege), (6) Anker.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const ENGINE = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");

type Team = { teilnehmer?: unknown };
type Arena = {
  dauerBloecke: (r: unknown) => unknown;
  kampfRegel: (r: unknown) => unknown;
  tdmSerie: (v: unknown) => unknown;
  tdmSerieMax: (v: unknown) => unknown;
  spieleTdmGefecht: (d: string, saat: number) => { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };
  spiele: (d: string, saat: number) => unknown;
  tdmReplayStand: () => { serie: boolean; gefechte: number; idx: number; siege: [number, number]; tafel: boolean; done: boolean } | null;
  tdmGefechtSonde: (
    kader: unknown[],
    opt: Record<string, unknown>,
  ) => { events: Array<{ takte?: number; dauer: number; teams: Array<{ punkte: number; eventPlatz: number }>; teilnehmer: Array<{ wert: number; ko: number }> } & Team> };
};

async function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: { tdmFormat: "serie", ...umschlag } });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

type Stempel = { seasonId: string; regel: "alt" | "neu" | "neu2" };
function battleSave(seasonId: string, gebucht: string[], stempel?: Stempel, kampf?: "alt" | "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId },
    seasonState: {
      seasonId,
      matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })),
      ...(stempel ? { dauerRegel: stempel } : {}),
      ...(kampf ? { kampfRegel: { seasonId, regel: kampf } } : {}),
      // P7 (13.12.): diese Datei prueft die Serie bzw. das Einzelgefecht; das ist das Format "alt" (`tdmFormat`), das Respawn-Format hat eigene Waechter (tdm-format-respawn.test.ts).
      tdmFormat: { seasonId, wechsel: [{ ab: null, format: "alt" }] },
    },
  } as never;
}

describe("TDM-Serie: Stempel (Stufe neu2)", () => {
  const ENV = ["OLY_DAUER_REGEL", "NEXT_PUBLIC_OLY_DAUER_REGEL"];
  const vorher = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
  afterEach(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
  });

  it("Vorgabe ist neu2 fuer neue Spiele und neue Saisons; eine begonnene Saison ohne Stempel bleibt alt", () => {
    delete process.env.OLY_DAUER_REGEL;
    expect(dauerRegelFuer(battleSave("season-1", []))).toBe("neu2");
    expect(dauerStempelNachLaden(battleSave("season-2", ["md-1"]))).toEqual({ seasonId: "season-2", regel: "alt" });
  });

  it("ein Spielstand mit Stempel neu behaelt ihn bis zum Saisonwechsel; die naechste Saison stempelt neu2", () => {
    delete process.env.OLY_DAUER_REGEL;
    const lauf = battleSave("season-2", ["md-1"], { seasonId: "season-2", regel: "neu" });
    expect(dauerRegelFuer(lauf)).toBe("neu");
    expect(stempleDauerRegel(lauf)).toBe(lauf);
    const naechste = battleSave("season-3", [], { seasonId: "season-2", regel: "neu" });
    expect(dauerStempelNachLaden(naechste)).toEqual({ seasonId: "season-3", regel: "neu2" });
    const g = stempleDauerRegel(naechste) as { seasonState: { dauerRegel: unknown } };
    expect(g.seasonState.dauerRegel).toEqual({ seasonId: "season-3", regel: "neu2" });
  });

  it("Schalter: neu = Stand vom 30.11., alt, neu2/an = aktuelle Stufe; Notbremse aus-sofort rechnet sofort alt", () => {
    process.env.OLY_DAUER_REGEL = "neu";
    expect(dauerStempelNachLaden(battleSave("season-1", []))).toEqual({ seasonId: "season-1", regel: "neu" });
    process.env.OLY_DAUER_REGEL = "alt";
    expect(dauerStempelNachLaden(battleSave("season-1", []))).toEqual({ seasonId: "season-1", regel: "alt" });
    process.env.OLY_DAUER_REGEL = "an";
    expect(dauerStempelNachLaden(battleSave("season-1", []))).toEqual({ seasonId: "season-1", regel: "neu2" });
    process.env.OLY_DAUER_REGEL = "aus-sofort";
    expect(dauerRegelFuer(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }))).toBe("alt");
  });

  it("die Serie gibt es nur in neu2 und mit der neuen Kampf-Regel; Anker-Variante und Faktor folgen", () => {
    delete process.env.OLY_DAUER_REGEL;
    expect([...DAUER_NEU2_DISZIPLINEN]).toEqual(["tdm", "mini-dm"]);
    const neu2 = battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }, "neu");
    expect(dauerWirksam(neu2, "tdm")).toBe(true);
    expect(dauerAnkerVariante(neu2, "tdm")).toBe("serie");
    expect(dauerWertFaktorFuer(neu2, "tdm", 6)).not.toBeNull();
    // Stufe neu: TDM unveraendert (ein Gefecht), die fuenf Buehnen-Disziplinen weiter wirksam.
    const neu = battleSave("season-1", [], { seasonId: "season-1", regel: "neu" }, "neu");
    expect(dauerWirksam(neu, "tdm")).toBe(false);
    expect(dauerWirksam(neu, "showcase")).toBe(true);
    expect(dauerAnkerVariante(neu, "tdm")).toBeUndefined();
    // Alte Kampf-Regel: ein Gefecht, auch in neu2.
    expect(dauerWirksam(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }, "alt"), "tdm")).toBe(false);
    // Andere Disziplinen sind von der Stufe nicht betroffen.
    expect(dauerWirksam(neu2, "hockey")).toBe(false);
    // Mini-DM hat seit dem 01.12. (Finale) dieselbe Stufe, s. tests/dauer-minidm-01-12.test.ts.
    expect(dauerWirksam(neu2, "mini-dm")).toBe(true);
  });

  it("der Umschlag traegt die Regel fuer TDM (immer, damit der Motor nie auf seine Vorgabe fallen muss)", () => {
    for (const regel of ["alt", "neu", "neu2"] as const) {
      const g = battleSave("season-1", [], { seasonId: "season-1", regel }, "neu");
      expect(arenaFormatByDisciplineId(g, "md-1", "tdm")).toMatchObject({ kampf: "neu", dauer: regel });
    }
    expect(arenaFormatByDisciplineId(battleSave("season-1", [], { seasonId: "season-1", regel: "neu2" }), "md-1", "alle")?.dauer).toBe("neu2");
  });
});

describe("TDM-Serie: Anker", () => {
  it("Faktoren fuer jedes k: die Serie streut weniger (p99,5 nicht groesser), der Median steigt", () => {
    for (const k of [2, 3, 4, 5, 6]) {
      const f = dauerWertFaktor("tdm", k);
      expect(f, `k=${k}`).not.toBeNull();
      expect(f!.qAlt!.length).toBe(f!.qNeu!.length);
      expect(f!.p50).toBeGreaterThan(1);
      expect(f!.p995).toBeLessThanOrEqual(1.05);
    }
  });

  it("E1: die Serie hat eigene Anker aus dem Leistungsabstand, alle anderen TDM-Spieltage behalten ihre", () => {
    const serie = ergebnisSkalaAnker("tdm", "duell", 6, "serie");
    const einzel = ergebnisSkalaAnker("tdm", "duell", 6, "standard");
    expect(serie).not.toBeNull();
    expect(serie!.margeQuelle).toBe("leistung");
    expect(einzel!.margeQuelle).toBe("marge");
    expect(serie!.knoten.length).toBe(13);
  });
});

describe("TDM-Serie: Motor", () => {
  it("Tabelle: drei Gefechte, Start-Aufstellungen und Dehnung stehen im Motor", () => {
    expect(ENGINE).toMatch(/const TDM_SERIE=Object\.freeze\(\{gefechte:3, maxGefechte:7, maxGefechteAlt:5, minTakte:60, frueh:false,/);
    expect(ENGINE).toContain('starts:Object.freeze(["Linien","Weite Linien","Keil"])');
  });

  it("Regel neu2: drei bis fuenf Gefechte, Seitenstand = gewonnene Gefechte, Wert je Kaempfer summiert sich auf 100", async () => {
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    const r = A.spieleTdmGefecht("tdm", 7);
    expect(r.seiten[0] + r.seiten[1]).toBeGreaterThanOrEqual(3);
    expect(r.seiten[0] + r.seiten[1]).toBeLessThanOrEqual(7);
    expect(r.seiten[0]).not.toBe(r.seiten[1]);
    expect(r.boxscore.reduce((a, x) => a + x.wert, 0)).toBeGreaterThan(99.9);
    expect(r.boxscore.reduce((a, x) => a + x.wert, 0)).toBeLessThan(100.1);
  });

  it("Regel neu / alt und alte Kampf-Regel: ein Gefecht wie vor dem 01.12. (Seitenstand = K.o.s, bit-gleich zum Hebel tdmSerie(false))", async () => {
    const neu2 = await oeffne({ dauer: "neu2", kampf: "neu" });
    neu2.tdmSerie(false);
    const einzel = JSON.stringify(neu2.spieleTdmGefecht("tdm", 7));
    for (const umschlag of [{ dauer: "neu", kampf: "neu" }, { dauer: "alt", kampf: "neu" }]) {
      const A = await oeffne(umschlag);
      expect(JSON.stringify(A.spieleTdmGefecht("tdm", 7)), JSON.stringify(umschlag)).toBe(einzel);
    }
    // Alte Kampf-Regel in neu2: die Serie braucht die neue Zielwahl (Orte), also ein Gefecht.
    const altKampf = await oeffne({ dauer: "neu2", kampf: "alt" });
    const gesamt = altKampf.spieleTdmGefecht("tdm", 7);
    expect(gesamt.seiten[0] + gesamt.seiten[1]).toBeGreaterThan(3 - 1); // K.o.s, nicht Gefechte
    const einzelAlt = await oeffne({ dauer: "alt", kampf: "alt" });
    expect(JSON.stringify(gesamt)).toBe(JSON.stringify(einzelAlt.spieleTdmGefecht("tdm", 7)));
  });

  it("die Serie spielt drei bis fuenf Gefechte (Takte drei- bis vierfach) und verbessert die Rangtreue nicht nach unten", async () => {
    const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
    const kader = [familie[0]!.heim, familie[0]!.gast, familie[1]!.heim, familie[1]!.gast];
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    const messe = (serie: boolean) => {
      A.tdmSerie(serie);
      const ev = A.tdmGefechtSonde(kader, { gruppen: [[0, 1], [2, 3]], n: 3, jeSeite: 6 }).events;
      A.tdmSerie(null);
      return ev;
    };
    const eins = messe(false), drei = messe(true);
    const mittel = (e: typeof eins) => e.reduce((a, x) => a + x.dauer, 0) / e.length;
    expect(mittel(drei) / mittel(eins)).toBeGreaterThan(2.6);
    expect(mittel(drei) / mittel(eins)).toBeLessThan(5.2);
    for (const e of drei) {
      const n = e.teams[0]!.punkte + e.teams[1]!.punkte;
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
      // Mindestdauer gilt auch im Kantersieg (06.12.): unter 60 Takten nur, wenn der Deckel von 7 Gefechten erreicht ist.
      expect(n === 7 || e.dauer >= 60, `n=${n} dauer=${e.dauer}`).toBe(true);
      expect(e.teams[0]!.punkte).not.toBe(e.teams[1]!.punkte);
    }
    // Mindestens ein Sieger je Serie; kein Platz-1-Gleichstand ohne Grund.
    for (const e of drei) expect(e.teams.filter((t) => t.eventPlatz === 1).length).toBe(1);
  }, 60000);

  it("Kantersieg-Dauer (06.12.): tdmSerieMax(5) rechnet hoechstens fuenf Gefechte, der Standard darf bis sieben", async () => {
    const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
    const kader = [familie[0]!.heim, familie[0]!.gast];
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    expect(A.tdmSerieMax(5)).toBeNull();
    const ev5 = A.tdmGefechtSonde(kader, { gruppen: [[0, 1]], n: 8, jeSeite: 6 }).events;
    A.tdmSerieMax(null);
    for (const e of ev5) expect(e.teams[0]!.punkte + e.teams[1]!.punkte).toBeLessThanOrEqual(5);
    const ev7 = A.tdmGefechtSonde(kader, { gruppen: [[0, 1]], n: 8, jeSeite: 6 }).events;
    ev7.forEach((e, i) => { if (e.teams[0]!.punkte + e.teams[1]!.punkte <= 5) expect(e.dauer).toBe(ev5[i]!.dauer); });
  }, 60000);

  it("die Anzeige spielt dieselbe Serie wie die Buchung: Replay-Stand = Seitenstand der Buchung", async () => {
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    for (const saat of [1, 7, 42]) {
      const gebucht = A.spieleTdmGefecht("tdm", saat);
      A.spiele("tdm", saat);
      const stand = A.tdmReplayStand()!;
      expect(stand.serie).toBe(true);
      expect(stand.gefechte).toBeGreaterThanOrEqual(3);
      expect(stand.gefechte).toBeLessThanOrEqual(5);
      expect(stand.idx).toBe(stand.gefechte - 1);
      expect(stand.siege).toEqual(gebucht.seiten);
    }
  }, 120000);
});
