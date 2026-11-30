import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  DAUER_BLOECKE,
  DAUER_DISZIPLINEN,
  dauerBloeckeFuer,
  dauerRegelFuer,
  dauerStempelNachLaden,
  dauerWertAufNeu,
  dauerWertFaktor,
  dauerWertFaktorFuer,
  stempleDauerRegel,
} from "@/lib/resolve/dauer-nach-kadergroesse";
import { arenaPpsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";

/**
 * DAUER NACH KADERGROESSE (30.11., docs/design/dauer-nach-kadergroesse-30-11.md): Blockzahl nach k, damit jede Disziplin bei jedem k
 * 3 bis 5 Minuten dauert. Waechter: (1) Tabelle im Motor = Tabelle in TS, (2) Stempel, (3) Umschlag, (4) alle Bloecke werden gespielt.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const ENGINE = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");

type Arena = {
  dauerBloecke: (r: unknown) => unknown;
  dauerStand: () => { regel: string; tabelle: Record<string, Record<string, number[]>> };
  buehneInhaltSonde: (d: string, saat: number) => { bloecke: number; rundenN: number; done: boolean; pausen: number; teilnehmer: Array<{ gezeigt: number; runden: number }> };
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

function battleSave(seasonId: string, gebucht: string[], stempel?: { seasonId: string; regel: "alt" | "neu" }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId },
    seasonState: { seasonId, matchdayResults: gebucht.map((matchdayId) => ({ seasonId, matchdayId })), ...(stempel ? { dauerRegel: stempel } : {}) },
  } as never;
}

describe("Dauer nach Kadergroesse: Tabelle", () => {
  it("die Tabelle im Motor ist die Tabelle in TS", () => {
    const m = /const DAUER_BLOECKE=Object\.freeze\(\{([\s\S]*?)\n  \}\);/.exec(ENGINE);
    expect(m).not.toBeNull();
    const text = m![1].replace(/Object\.freeze\(/g, "(").replace(/\/\/[^\n]*/g, "");
    const engine = new Function(`return ({${text}})`)() as Record<string, number[]>;
    expect(Object.keys(engine).sort()).toEqual([...DAUER_DISZIPLINEN].sort());
    for (const d of DAUER_DISZIPLINEN) expect(engine[d]).toEqual([...DAUER_BLOECKE[d]]);
  });

  it("Regel alt oder fremde Disziplin: keine Dauer-Bloecke", () => {
    expect(dauerBloeckeFuer("alt", "showcase")).toBeNull();
    expect(dauerBloeckeFuer("neu", "hockey")).toBeNull();
    expect(dauerBloeckeFuer("neu", "showcase")).toEqual([4]);
  });
});

describe("Dauer nach Kadergroesse: Stempel und Umschlag", () => {
  const ENV = ["OLY_DAUER_REGEL", "NEXT_PUBLIC_OLY_DAUER_REGEL"];
  const vorher = Object.fromEntries(ENV.map((n) => [n, process.env[n]]));
  afterEach(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
  });

  it("neues Spiel folgt dem Schalter, laufende Saison spielt zu Ende, naechste Saison folgt dem Schalter", () => {
    expect(dauerStempelNachLaden(battleSave("season-1", []), "neu")).toEqual({ seasonId: "season-1", regel: "neu" });
    expect(dauerStempelNachLaden(battleSave("season-2", ["md-1"]), "neu")).toEqual({ seasonId: "season-2", regel: "alt" });
    expect(dauerStempelNachLaden(battleSave("season-3", [], { seasonId: "season-2", regel: "alt" }), "neu")).toEqual({ seasonId: "season-3", regel: "neu" });
    expect(dauerStempelNachLaden(battleSave("season-1", []), "alt")).toEqual({ seasonId: "season-1", regel: "alt" });
  });

  it("stempleDauerRegel ist idempotent und fasst keine Nicht-Battle-Spielstaende an", () => {
    process.env.OLY_DAUER_REGEL = "neu";
    const g = stempleDauerRegel(battleSave("season-1", [])) as { seasonState: { dauerRegel: unknown } };
    expect(g.seasonState.dauerRegel).toEqual({ seasonId: "season-1", regel: "neu" });
    expect(stempleDauerRegel(g as never)).toBe(g);
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s" }, seasonState: { seasonId: "s", matchdayResults: [] } } as never;
    expect(stempleDauerRegel(manager)).toBe(manager);
  });

  it("Schalter und Notbremse; gestempelte Saison behaelt ihre Regel", () => {
    const gestempelt = battleSave("season-1", [], { seasonId: "season-1", regel: "neu" });
    process.env.OLY_DAUER_REGEL = "alt";
    expect(dauerRegelFuer(gestempelt)).toBe("neu");
    process.env.OLY_DAUER_REGEL = "aus-sofort";
    expect(dauerRegelFuer(gestempelt)).toBe("alt");
  });

  it("der Umschlag traegt die Regel nur fuer die betroffenen Disziplinen und fuer alle", () => {
    const gestempelt = battleSave("season-1", [], { seasonId: "season-1", regel: "neu" });
    for (const d of DAUER_DISZIPLINEN) expect(arenaFormatByDisciplineId(gestempelt as never, "md-1", d)?.dauer).toBe("neu");
    expect(arenaFormatByDisciplineId(gestempelt as never, "md-1", "alle")?.dauer).toBe("neu");
    expect(arenaFormatByDisciplineId(gestempelt as never, "md-1", "hockey")?.dauer).toBeUndefined();
  });
});

describe("Dauer nach Kadergroesse: Motor", () => {
  it("alle Bloecke werden gespielt, mit Zwischenstand-Pause vor jedem neuen Block", async () => {
    const A = await oeffne({ dauer: "neu" });
    for (const d of DAUER_DISZIPLINEN) {
      for (const k of [2, 6]) {
        A.setDisc(d);
        A.buehneJeSeiteQa(k);
        const erwartet = DAUER_BLOECKE[d];
        const s = A.buehneInhaltSonde(d, 1);
        expect(s.bloecke, `${d} k=${k}`).toBe(erwartet[0]);
        expect(s.done, `${d} k=${k}`).toBe(true);
        expect(s.pausen, `${d} k=${k}`).toBeGreaterThanOrEqual(1);
      }
    }
  }, 120000);

  it("Umschlag alt: ein Block bzw. Stand der Buehne-Inhalt-Regel wie vor dem 30.11.", async () => {
    const A = await oeffne({ dauer: "alt" });
    for (const d of ["eiskunstlauf", "fechten", "tennis"]) { A.setDisc(d); A.buehneJeSeiteQa(2); expect(A.buehneInhaltSonde(d, 1).bloecke, d).toBe(1); }
    for (const d of ["showcase", "speed-schach"]) { A.setDisc(d); A.buehneJeSeiteQa(2); expect(A.buehneInhaltSonde(d, 1).bloecke, d).toBe(3); }
  }, 120000);
});

describe("Dauer nach Kadergroesse: Anker (PP-Referenz, E1-Marge)", () => {
  const gestempelt = (regel: "alt" | "neu") => battleSave("season-1", [], { seasonId: "season-1", regel });

  it("Faktoren: gemessen fuer jede Disziplin und jedes k, Regel alt = kein Faktor, ein Block mehr = groesserer Wert", () => {
    for (const d of DAUER_DISZIPLINEN) {
      for (const k of [2, 3, 4, 5, 6]) {
        const f = dauerWertFaktor(d, k);
        expect(f, `${d} k=${k}`).not.toBeNull();
        expect(f!.p50).toBeGreaterThan(0.9);
        expect(f!.p995).toBeGreaterThan(0.9);
        expect(dauerWertFaktorFuer(gestempelt("alt"), d, k)).toBeNull();
        expect(dauerWertFaktorFuer(gestempelt("neu"), d, k)).not.toBeNull();
      }
    }
    // Showcase k=6: vier statt der gezogenen drei Bloecke -> rund 4/3.
    expect(dauerWertFaktor("showcase", 6)!.p50).toBeCloseTo(4 / 3, 1);
    // Marge in Punkten nur fuer Showcase/Eiskunstlauf; Solo-Duelle und Brettpunkte bleiben bei 1.
    expect(dauerWertFaktorFuer(gestempelt("neu"), "tennis", 2)!.marge).toBe(1);
    expect(dauerWertFaktorFuer(gestempelt("neu"), "showcase", 2)!.marge).toBeGreaterThan(1);
  });

  it("ein Median-Spieler der neuen Blockzahl bekommt dieselben PP wie ein Median-Spieler der gezogenen Referenz", () => {
    for (const d of DAUER_DISZIPLINEN) {
      for (const k of [2, 4, 6]) {
        const f = dauerWertFaktor(d, k)!;
        const q = arenaPpsQuantile(d, k, "feld", "neu");
        expect(q).not.toBeNull();
        const p50 = q!.find(([p]) => p === 0.5)![1];
        const alt = ppFuerArenaBoxscoreEintrag({ disciplineId: d, wert: p50, playerCount: k, ppSkala: "an", regel: "neu", deckel: true });
        const neu = ppFuerArenaBoxscoreEintrag({ disciplineId: d, wert: dauerWertAufNeu(f, p50), playerCount: k, ppSkala: "an", regel: "neu", deckel: true, dauerFaktor: f });
        expect(neu, `${d} k=${k}`).toBeCloseTo(alt, 6);
        const skaliert = arenaPpsQuantile(d, k, "feld", "neu", f)!.find(([p]) => p === 0.5)![1];
        expect(skaliert).toBeCloseTo(dauerWertAufNeu(f, p50), 6);
      }
    }
  });
});
