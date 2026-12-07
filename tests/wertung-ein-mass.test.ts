import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import type { ArenaFixtureResult } from "@/lib/battle/arena-headless-runner";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { computeArenaTeamPointsFromFixtureResults } from "@/lib/resolve/battle-mode-arena-team-points";
import { berechneDuellErgebnisE1, ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import {
  stempleWertungEinMass,
  wertungEinMassFuer,
  wertungEinMassSchalter,
  wertungEinMassStempelNachLaden,
} from "@/lib/resolve/wertung-ein-mass";
import { duellErgebnisAnzeige } from "@/lib/foundation/ergebnis-anzeige";
import { wertungsMarke } from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";

/**
 * WERTUNG "EIN MASS" (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md, lib/resolve/wertung-ein-mass.ts).
 *
 * Chris: „unentschieden ist unentschieden da gibt es dann keinen sieg nach punkten, gibt ja entweder nach punkten oder nach
 * matchups" -- und Zeitfahren nach der Punktesumme, fehlender Fahrer = 0.
 *
 *  (a) DUELLE: Summe der Einzelergebnisse = angezeigter Zwischen-/Endstand (Kopf, Banner) = gebuchter Endstand (2/1/0),
 *      fuer Fechten, Tennis und Speed-Schach ueber mehrere Kader und Saaten; der Zwischenstand im Kopf ist zu JEDEM
 *      Zeitpunkt die Summe der laufenden Einzelstaende (Fechten-Fund 0:55 "3:1" bei Bahnen 1:2).
 *  (b) ZEITFAHREN mit ungleicher Fahrerzahl: Seitenstand = Punktesumme, Sieger = mehr Punkte; mit der alten Regel gewann
 *      die kleinere Seite ueber die kleinere Zeitsumme (WW-Fall).
 *  (c) REMIS kommt als Remis an: 3 : 3 Bahnen -> 1 : 1 Punkte, Ausgang "draw", E1 gleich, Marke "U".
 *  Dazu: Rueckweg "alt" bit-identisch (Hebel und Kader-Umschlag), Stempel je Spieltag.
 */

type Seiten = [number, number];
type Sonde = {
  einMass: boolean;
  verlauf: Array<{ kopf: string; einzel: Seiten }>;
  kopfEnde: string;
  banner: string;
  sieger: 0 | 1 | null;
  einzel: Seiten[];
  seiten: Seiten;
};
type Arena = {
  spieleBuehneDuell: (d: string, saat: number) => { seiten: Seiten; boxscore: Array<{ name: string; wert: number }> };
  spieleBuehneHeben: (d: string, saat: number) => { seiten: Seiten; gesamtKg?: Seiten };
  spieleBahn: (d: string, saat: number) => { seiten: Seiten; boxscore: Array<{ name: string; wert: number }>; anzeige?: unknown };
  duellStandSonde: (d: string, saat: number) => Sonde;
  kaderSetzen: (k: unknown) => unknown;
  wertungEinMass: (r: "alt" | "neu" | null) => unknown;
  zeitfahrenStrecke: (r: "alt" | "lang" | null) => unknown;
  wertungEinMassAktiv: () => boolean;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
type KaderSpieler = { n: string };
const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"))
  .varianten as Array<{ heim: KaderSpieler[]; gast: KaderSpieler[] }>;

function oeffne(umschlag?: Record<string, unknown>) {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  if (umschlag) {
    kontext.fenster.__olyNodeUebergabe = JSON.stringify({
      heim: familie[0]!.heim, gast: familie[0]!.gast, aufstellung: {}, mutatoren: [], formatByDisciplineId: umschlag,
    });
    vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  }
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  return kontext;
}
async function arenaVon(kontext: ReturnType<typeof baueMotorKontext>): Promise<Arena> {
  for (let i = 0; i < 2000 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
  return kontext.fenster.__arena as Arena;
}
/** Wie scripts/pruefe-wertung-fingerabdruck.mjs: Zyklen deterministisch markieren, 12 Zeichen sha256. */
const hash = (x: unknown) => {
  const auf = new WeakSet();
  const s = JSON.stringify(x, (_k, w) => {
    if (w && typeof w === "object") { if (auf.has(w)) return "[verweis]"; auf.add(w); }
    return w;
  });
  return createHash("sha256").update(s).digest("hex").slice(0, 12);
};
const zahl = (t: string) => Number(t.trim().replace(",", "."));
const kopfZahlen = (t: string): Seiten => { const [a, b] = t.split(":"); return [zahl(a!), zahl(b!)]; };
const summe = (paare: Seiten[]): Seiten => paare.reduce<Seiten>((acc, [a, b]) => [acc[0] + a, acc[1] + b], [0, 0]);
const buche = (seiten: Seiten, extra: Partial<ArenaFixtureResult> = {}) =>
  computeArenaTeamPointsFromFixtureResults([{ homeTeamId: "H", awayTeamId: "G", seiten, boxscore: [], ...extra }], new Map());

let K: ReturnType<typeof baueMotorKontext>;
let A: Arena;
beforeAll(async () => {
  K = oeffne();
  A = await arenaVon(K);
}, 120_000);
afterAll(() => K?.aufraeumen());

describe("(a) Duelle: Einzelergebnisse = Kopf = Banner = Buchung", () => {
  const SAATEN = [1, 7, 42, 99, 123, 555, 777, 1001];
  for (const d of ["fechten", "tennis", "speed-schach"]) {
    it(`${d}: ueber Kader und Saaten`, () => {
      let remis = 0;
      for (const [vi, v] of familie.slice(0, 3).entries()) {
        for (const feld of [6, 5, 4]) {
          A.kaderSetzen({ heim: v.heim.slice(0, feld), gast: v.gast.slice(0, feld) });
          for (const saat of SAATEN) {
            const s = A.duellStandSonde(d, saat + vi * 31);
            const ziel = `${d} Kader ${vi} Feld ${feld} Saat ${saat}`;
            expect(s.einMass, ziel).toBe(true);
            // Summe der Einzelergebnisse = gebuchter Seitenstand = Endstand im Kopf = Banner.
            const einzel = summe(s.einzel);
            expect(einzel, ziel).toEqual(s.seiten);
            expect(kopfZahlen(s.kopfEnde), ziel).toEqual(s.seiten);
            expect(kopfZahlen(s.banner), ziel).toEqual(s.seiten);
            // Jede Bahn vergibt genau einen Punkt (1/½/0).
            for (const [a, b] of s.einzel) expect(a + b, ziel).toBe(1);
            // Dieselbe Saat ueber den Buchungsweg: derselbe Seitenstand.
            const gebucht = A.spieleBuehneDuell(d, saat + vi * 31).seiten;
            expect(gebucht, ziel).toEqual(s.seiten);
            // 2/1/0 aus genau diesem Stand, Ausgang wie der Banner-Sieger.
            const p = buche(gebucht);
            const heim = p.get("H")!;
            expect(heim.outcome, ziel).toBe(s.sieger === 0 ? "win" : s.sieger === 1 ? "loss" : "draw");
            if (s.sieger === null) remis += 1;
            // Zwischenstand: zu jedem Zeitpunkt die Summe der laufenden Einzelstaende (Fechten/Tennis im selben Mass).
            if (d !== "speed-schach") for (const z of s.verlauf) expect(kopfZahlen(z.kopf), ziel).toEqual(z.einzel);
          }
        }
      }
      // Ein Remis ist moeglich und wird als Remis gefuehrt (Fechten/Tennis: Gleichstand im Mass = ½ : ½).
      if (d === "fechten") expect(remis).toBeGreaterThan(0);
    }, 240_000);
  }

  it("Fechten: Treffergleichstand auf einer Bahn ist ½ : ½, nicht ein verdeckter Prioritaets-Sieg", () => {
    let halbe = 0;
    for (const v of familie) {
      A.kaderSetzen({ heim: v.heim.slice(0, 6), gast: v.gast.slice(0, 6) });
      for (let saat = 1; saat <= 30; saat += 1) {
        const s = A.duellStandSonde("fechten", saat);
        halbe += s.einzel.filter(([a]) => a === 0.5).length;
      }
    }
    expect(halbe).toBeGreaterThan(0);
  }, 240_000);
});

describe("(b) Zeitfahren: Punktesumme statt Zeitsumme, fehlender Fahrer = 0", () => {
  it("5 gegen 6 Fahrer: Sieger hat die hoehere Punktesumme; die alte Regel liess die kleinere Seite ueber die Zeit gewinnen", () => {
    let altAnders = 0, n = 0;
    for (const v of familie) {
      const heim = v.heim.slice(0, 5), gast = v.gast.slice(0, 6);
      A.kaderSetzen({ heim, gast });
      const heimNamen = new Set(heim.map((p) => p.n));
      for (let saat = 1; saat <= 12; saat += 1) {
        const r = A.spieleBahn("time-trial", saat);
        const s0 = r.boxscore.filter((b) => heimNamen.has(b.name)).reduce((a, b) => a + b.wert, 0);
        const s1 = r.boxscore.filter((b) => !heimNamen.has(b.name)).reduce((a, b) => a + b.wert, 0);
        expect(r.seiten[0]).toBeCloseTo(Math.round(s0 * 10) / 10, 6);
        expect(r.seiten[1]).toBeCloseTo(Math.round(s1 * 10) / 10, 6);
        expect(r.anzeige, "Zeiten sind nur noch Info, keine Anzeige-Zahl der Buchung").toBeUndefined();
        const p = buche(r.seiten).get("H")!;
        expect(p.outcome).toBe(r.seiten[0] > r.seiten[1] ? "win" : r.seiten[0] < r.seiten[1] ? "loss" : "draw");
        A.wertungEinMass("alt");
        try {
          const alt = A.spieleBahn("time-trial", saat).seiten;
          const altSieger = alt[0] > alt[1] ? 0 : alt[1] > alt[0] ? 1 : null;
          const neuSieger = r.seiten[0] > r.seiten[1] ? 0 : r.seiten[1] > r.seiten[0] ? 1 : null;
          if (altSieger !== neuSieger) altAnders += 1;
        } finally { A.wertungEinMass(null); }
        n += 1;
      }
    }
    expect(n).toBe(familie.length * 12);
    expect(altAnders, "der WW-Fall muss mit der alten Regel nachstellbar sein").toBeGreaterThan(0);
  }, 240_000);
});

describe("(c) Remis kommt als Remis an", () => {
  it("3 : 3 Bahnen -> 1 : 1 Punkte, Ausgang draw; E1 zeigt gleiche Werte; Marke U", () => {
    const p = buche([3, 3]);
    expect(p.get("H")).toMatchObject({ teamPoints: 1, outcome: "draw" });
    expect(p.get("G")).toMatchObject({ teamPoints: 1, outcome: "draw" });
    const e1 = berechneDuellErgebnisE1({ disciplineId: "fechten", playerCount: 6, outcome: "draw", marge: 0, leistungEigen: 1.5, leistungGegner: 1.4 });
    expect(e1.verhaeltnis).toBe(0);
    expect(e1.ergebnis[0]).toBe(e1.ergebnis[1]);
    expect(wertungsMarke({ art: "duell", eigen: 3, gegner: 3, gegnerTeamId: "G", verhaeltnis: 0 })).toEqual({ text: "U", ton: "z" });
  });

  it("ein Remis aus dem Motor (Fechten 3 : 3) wird als Remis gebucht", () => {
    let gefunden: Seiten | null = null;
    for (const v of familie) {
      A.kaderSetzen({ heim: v.heim.slice(0, 6), gast: v.gast.slice(0, 6) });
      for (let saat = 1; saat <= 60 && !gefunden; saat += 1) {
        const r = A.spieleBuehneDuell("fechten", saat).seiten;
        if (r[0] === r[1]) gefunden = r;
      }
      if (gefunden) break;
    }
    expect(gefunden).not.toBeNull();
    expect(buche(gefunden!).get("H")).toMatchObject({ teamPoints: 1, outcome: "draw" });
  }, 120_000);

  it("Gewichtheben: kein kg-Tiebreak mehr -- ein 3 : 3 bleibt Remis (gesamtKg entfaellt)", () => {
    A.kaderSetzen({ heim: familie[0]!.heim.slice(0, 6), gast: familie[0]!.gast.slice(0, 6) });
    const r = A.spieleBuehneHeben("gewichtheben", 7);
    expect(r.gesamtKg).toBeUndefined();
    expect(buche([3, 3], {}).get("H")).toMatchObject({ outcome: "draw" });
    // Mit der alten Regel kommt der Tiebreak zurueck (Rueckweg).
    A.wertungEinMass("alt");
    try { expect(A.spieleBuehneHeben("gewichtheben", 7).gesamtKg).toBeDefined(); } finally { A.wertungEinMass(null); }
    expect(buche([3, 3], { gesamtKg: [500, 400] }).get("H")).toMatchObject({ outcome: "win" });
  }, 120_000);

  it("Marke folgt dem GEBUCHTEN Ausgang: alter kg-Tiebreak-Sieg bei 3 : 3 zeigt S, nicht U", () => {
    expect(wertungsMarke({ art: "duell", eigen: 3, gegner: 3, gegnerTeamId: "G", verhaeltnis: 1 })).toEqual({ text: "S", ton: "s" });
    expect(wertungsMarke({ art: "duell", eigen: 2, gegner: 1, gegnerTeamId: "G" })).toEqual({ text: "S", ton: "s" });
  });
});

describe("Rueckweg 'alt' ist bit-identisch", () => {
  it("Hebel: dieselben Seitenstaende wie vor der Aenderung (Fingerabdruck EIN-MASS-ALT)", async () => {
    // Frischer Kontext mit dem eingebauten Standardkader, wie im Fingerabdruck.
    const k = oeffne();
    try {
      const a = await arenaVon(k);
      a.wertungEinMass("alt");
      // SPIELZEIT-REGEL (30.11.): der Stand vor der Aenderung rechnet mit drei Versuchen je Uebung.
      (a as unknown as { spielzeit: (r: unknown) => unknown }).spielzeit("alt");
      // DAUER NACH KADERGROESSE (30.11.): der Stand vor der Blockzahl nach k (Fingerabdruck EIN-MASS-ALT bleibt 452d4b4e64e0).
      (a as unknown as { dauerBloecke: (r: unknown) => void }).dauerBloecke("alt");
      expect(hash(a.spieleBuehneDuell("fechten", 1))).toBe("809a4dac5928");
      expect(hash(a.spieleBuehneDuell("tennis", 1))).toBe("af50409611d6");
      expect(hash(a.spieleBuehneHeben("gewichtheben", 1))).toBe("edd0e77d8423");
      // ZEITFAHREN-STRECKE (28.11.): ein noch nach der alten Regel gebuchter Spieltag liegt in einer Saison vor dem 28.11., also auf der
      // alten Strecke (lib/resolve/zeitfahren-strecke.ts) -- wie im Fingerabdruck EIN-MASS-ALT.
      a.zeitfahrenStrecke("alt");
      expect(hash(a.spieleBahn("time-trial", 1))).toBe("651782ae1bd7");
      a.zeitfahrenStrecke(null);
      (a as unknown as { spielzeit: (r: unknown) => unknown }).spielzeit(null);
      a.wertungEinMass(null);
      expect(a.wertungEinMassAktiv()).toBe(true);
    } finally { k.aufraeumen(); }
  }, 120_000);

  it("Kader-Umschlag einMass='alt' rechnet wie der Hebel; ohne Umschlag gilt 'neu'", async () => {
    const mitAlt = oeffne({ einMass: "alt" });
    const mitNeu = oeffne({ einMass: "neu" });
    try {
      const a = await arenaVon(mitAlt), b = await arenaVon(mitNeu);
      expect(a.wertungEinMassAktiv()).toBe(false);
      expect(b.wertungEinMassAktiv()).toBe(true);
      const altUmschlag = a.spieleBuehneDuell("fechten", 7).seiten;
      a.wertungEinMass("neu");
      const neuHebel = a.spieleBuehneDuell("fechten", 7).seiten;
      a.wertungEinMass(null);
      expect(b.spieleBuehneDuell("fechten", 7).seiten).toEqual(neuHebel);
      // Alt = Treffersumme (deutlich mehr als 6 Bahnen), neu = Bahnen (Summe 6).
      expect(altUmschlag[0] + altUmschlag[1]).toBeGreaterThan(6);
      expect(neuHebel[0] + neuHebel[1]).toBe(Math.min(familie[0]!.heim.length, familie[0]!.gast.length, 6));
    } finally { mitAlt.aufraeumen(); mitNeu.aufraeumen(); }
  }, 120_000);
});

describe("Stempel je Spieltag (lib/resolve/wertung-ein-mass.ts)", () => {
  const IDS = ["md-1", "md-2", "md-3", "md-4"];
  const spielstand = (gebucht: string[], wertungEinMass?: unknown) =>
    ({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "s1", matchdayIds: IDS },
      seasonState: {
        seasonId: "s1",
        matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "s1", matchdayId })),
        ...(wertungEinMass !== undefined ? { wertungEinMass } : {}),
      },
    }) as never;
  const vorher = {
    a: process.env.OLY_WERTUNG_EIN_MASS, b: process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS,
    c: process.env.OLY_WERTUNG_EIN_MASS_AB, d: process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB,
  };
  afterEach(() => {
    for (const [k, v] of [["OLY_WERTUNG_EIN_MASS", vorher.a], ["NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS", vorher.b],
      ["OLY_WERTUNG_EIN_MASS_AB", vorher.c], ["NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB", vorher.d]] as const) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });

  it("neues Spiel: neu ab Saison 1", () => {
    const g = stempleWertungEinMass(spielstand([])) as unknown as { seasonState: { wertungEinMass: unknown } };
    expect(g.seasonState.wertungEinMass).toEqual({ seasonId: "s1", wechsel: [{ ab: null, regel: "neu" }] });
    for (const id of IDS) expect(wertungEinMassFuer(g as never, id)).toBe("neu");
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, neu ab dem naechsten (Vorgabe 'spieltag')", () => {
    const g = stempleWertungEinMass(spielstand(["md-1", "md-2"]));
    expect(["md-1", "md-2", "md-3", "md-4"].map((id) => wertungEinMassFuer(g, id))).toEqual(["alt", "alt", "neu", "neu"]);
    expect(arenaFormatByDisciplineId(g, "md-2", "fechten")).toMatchObject({ einMass: "alt" });
    expect(arenaFormatByDisciplineId(g, "md-3", "time-trial")).toMatchObject({ einMass: "neu", zeitfahrenStrecke: "alt" });
    // GAST-RUECKFALL (07.12., lib/resolve/gast-rueckfall.ts): ein laufender Spielstand rechnet bis zum Saisonwechsel mit dem alten
    // Gast-Rueckfall; dieser Rueckweg reist fuer jede Disziplin im Umschlag mit, sonst traegt Football keinen Umschlag.
    expect(arenaFormatByDisciplineId(g, "md-3", "football")).toEqual({ gastRueckfall: "alt" });
  });

  it("OLY_WERTUNG_EIN_MASS_AB=saison: laufende Saison rechnet alt zu Ende", () => {
    process.env.OLY_WERTUNG_EIN_MASS_AB = "saison";
    const g = stempleWertungEinMass(spielstand(["md-1"]));
    expect(IDS.map((id) => wertungEinMassFuer(g, id))).toEqual(["alt", "alt", "alt", "alt"]);
    expect(wertungEinMassStempelNachLaden(spielstand([]))).toEqual({ seasonId: "s1", wechsel: [{ ab: null, regel: "neu" }] });
  });

  it("Rueckweg OLY_WERTUNG_EIN_MASS=alt ab dem naechsten Spieltag; gebuchte Spieltage behalten ihre Regel", () => {
    const g1 = stempleWertungEinMass(spielstand([]));
    const gebucht = { ...(g1 as object), seasonState: { ...(g1 as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "s1", matchdayId: "md-1" }] } };
    process.env.OLY_WERTUNG_EIN_MASS = "alt";
    expect(wertungEinMassSchalter()).toBe("alt");
    const g2 = stempleWertungEinMass(gebucht as never);
    expect(IDS.map((id) => wertungEinMassFuer(g2, id))).toEqual(["neu", "alt", "alt", "alt"]);
  });

  it("Manager-Spielstaende werden nicht gestempelt", () => {
    const g = { ...(spielstand([]) as object), scenarioMeta: { gameMode: "manager" } };
    expect(stempleWertungEinMass(g as never)).toBe(g);
  });
});

describe("Anzeige und E1 je Regel", () => {
  it("Zeitfahren nach Punkten wird als Punkte gezeigt, alte Zeilen bleiben Zeitsumme", () => {
    const neu = duellErgebnisAnzeige({ disciplineId: "time-trial", seiten: [29.8, 39.5] });
    expect(neu.art).toBe("punkte");
    expect(neu.nativ).toBe("29,8 : 39,5");
    expect(neu.ausgang).toBe("niederlage");
    const alt = duellErgebnisAnzeige({ disciplineId: "time-trial", seiten: [1, 0], anzeige: { art: "zeit", werte: [270.5, 320.8] } });
    expect(alt.art).toBe("zeit");
    expect(alt.ausgang).toBe("sieg");
  });

  it("Fechten: E1-Anker nach Bahnen (neu) und nach Treffern (alt gebuchte Spieltage)", () => {
    const neu = ergebnisSkalaAnker("fechten", "duell", 6)!;
    const alt = ergebnisSkalaAnker("fechten", "duell", 6, "einMassAlt")!;
    expect(neu.knoten[neu.knoten.length - 1]).toBeLessThanOrEqual(6);
    expect(alt.knoten[6]).toBeGreaterThan(neu.knoten[6]!);
    // Ein 4 : 2 nach Bahnen ist kein Mini-Sieg mehr (unter den Treffer-Ankern waere Marge 2 nahe D = 1).
    const e1 = berechneDuellErgebnisE1({ disciplineId: "fechten", playerCount: 6, outcome: "win", marge: 2, leistungEigen: 1.5, leistungGegner: 1.5 });
    const e1Alt = berechneDuellErgebnisE1({ disciplineId: "fechten", playerCount: 6, outcome: "win", marge: 2, leistungEigen: 1.5, leistungGegner: 1.5, variante: "einMassAlt" });
    expect(e1.verhaeltnis).toBeGreaterThan(e1Alt.verhaeltnis);
  });
});
