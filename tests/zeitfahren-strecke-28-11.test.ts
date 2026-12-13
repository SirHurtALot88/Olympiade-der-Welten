import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import {
  ZEITFAHREN_STRECKE_PARAMETER,
  stempleZeitfahrenStrecke,
  zeitfahrenStreckeAnkerVariante,
  zeitfahrenStreckeFuer,
  zeitfahrenStreckeStempelNachLaden,
} from "@/lib/resolve/zeitfahren-strecke";
import { arenaPpsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { ppSkalaAnker } from "@/lib/resolve/pp-skala";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";

/**
 * ZEITFAHREN-STRECKE (28.11., docs/design/zeitfahren-laenger-28-11.md).
 *
 *  1. STEMPEL: neues Spiel / neue Saison "lang", laufende Saison ohne Stempel "alt", Schalter und Notbremse.
 *  2. RUECKWEG BIT-IDENTISCH: `zeitfahrenStrecke("alt")` (Messhebel) und der Umschlag `zeitfahrenStrecke: "alt"` rechnen das Zeitfahren
 *     wie der Motor vor der Aenderung (die frueheren GESAMT-Zeilen, heute `ZEITFAHREN-STRECKE-ALT`).
 *  3. LANGE STRECKE: Startabstand und Streckenfaktor wie in der TS-Quelle, Laufzeiten um den Faktor laenger, Wertung (Punkte) gleich.
 *  4. ANKER JE REGEL: die alte Strecke liest die alten Referenzen und Anker.
 *  5. KEIN RAFFER: das Zeitfahren hat keine Anzeige-Bremse unter 1 mehr.
 */

type BahnLauf = { zeit: number; seiten: [number, number]; laeufer: Array<{ n: string; startT: number; zeit: number | null; punkte: number | null }> };
type Arena = {
  zeitfahrenStrecke: (r: unknown) => { explizit: unknown; konstante: Record<string, { faktor: number; startAbstand: number }> };
  zeitfahrenStreckeStand: () => { waehlt: { regel: string; faktor: number; startAbstand: number }; rennen: { regel: string } };
  spiele: (d: string, saat: number) => unknown;
  spieleBahn: (d: string, saat: number) => unknown;
  bahnLauf: (d: string, saat: number) => BahnLauf;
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

// Die GESAMT-Zeilen des Zeitfahrens auf main vor dem 28.11. (aaad43ff834a), Saaten 1 / 7 / 42.
const ALT_SPIELE = ["3e4f295714f9", "8f88661bc7dd", "766f2579f2f4"];
const ALT_BAHN = ["9cc29d3532d1", "8a7186082fda", "ccdd297bfa76"];
const SAATEN = [1, 7, 42];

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
  return { kontext, A: kontext.fenster.__arena as Arena };
}

function battleSave(opts: { seasonId: string; gebucht: string[]; stempel?: { seasonId: string; regel: "alt" | "lang" | "dicht" } }) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: opts.seasonId, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: opts.seasonId,
      matchdayResults: opts.gebucht.map((matchdayId) => ({ seasonId: opts.seasonId, matchdayId })),
      ...(opts.stempel ? { zeitfahrenStrecke: opts.stempel } : {}),
    },
  } as never;
}

describe("Zeitfahren-Strecke: Stempel je Saison", () => {
  const altEnv = { a: process.env.OLY_ZEITFAHREN_STRECKE, b: process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE };
  afterEach(() => {
    process.env.OLY_ZEITFAHREN_STRECKE = altEnv.a;
    process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE = altEnv.b;
    if (altEnv.a === undefined) delete process.env.OLY_ZEITFAHREN_STRECKE;
    if (altEnv.b === undefined) delete process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE;
  });

  it("neues Spiel dicht, laufende Saison faehrt die alte Strecke zu Ende, naechste Saison dicht", () => {
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-1", gebucht: [] }))).toBe("dicht");
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-2", gebucht: ["md-1", "md-2"] }))).toBe("alt");
    const gestempelt = stempleZeitfahrenStrecke(battleSave({ seasonId: "season-2", gebucht: ["md-1"] })) as {
      seasonState: { zeitfahrenStrecke: unknown };
    };
    expect(gestempelt.seasonState.zeitfahrenStrecke).toEqual({ seasonId: "season-2", regel: "alt" });
    // Der Stempel bleibt, auch wenn spaeter weitere Spieltage gebucht werden.
    const save = battleSave({ seasonId: "season-2", gebucht: [], stempel: { seasonId: "season-2", regel: "lang" } });
    expect(zeitfahrenStreckeFuer(save)).toBe("lang");
    // Saisonwechsel: ein Stempel der Vorsaison zaehlt nicht.
    const naechste = battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-2", regel: "alt" } });
    expect(zeitfahrenStreckeStempelNachLaden(naechste, "dicht")).toEqual({ seasonId: "season-3", regel: "dicht" });
    expect(zeitfahrenStreckeStempelNachLaden(naechste, "lang")).toEqual({ seasonId: "season-3", regel: "lang" });
  });

  it("14.12.: eine Saison mit Stempel lang bleibt lang, nur neue Saisons werden dicht; Rueckweg OLY_ZEITFAHREN_STRECKE=lang", () => {
    const laufend = battleSave({ seasonId: "season-4", gebucht: ["md-1"], stempel: { seasonId: "season-4", regel: "lang" } });
    expect(zeitfahrenStreckeFuer(laufend)).toBe("lang");
    expect(stempleZeitfahrenStrecke(laufend)).toBe(laufend);
    process.env.OLY_ZEITFAHREN_STRECKE = "lang";
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-5", gebucht: [] }))).toBe("lang");
    process.env.OLY_ZEITFAHREN_STRECKE = "dicht";
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-5", gebucht: [] }))).toBe("dicht");
    // Notbremse: auch eine gestempelte dichte Saison rechnet sofort wieder mit der alten Strecke.
    process.env.OLY_ZEITFAHREN_STRECKE = "aus-sofort";
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-5", gebucht: [], stempel: { seasonId: "season-5", regel: "dicht" } }))).toBe("alt");
  });

  it("idempotent und nur fuer Battle-Spielstaende", () => {
    const g = stempleZeitfahrenStrecke(battleSave({ seasonId: "season-1", gebucht: [] }));
    expect(stempleZeitfahrenStrecke(g)).toBe(g);
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s1" }, seasonState: { seasonId: "s1", matchdayResults: [] } } as never;
    expect(stempleZeitfahrenStrecke(manager)).toBe(manager);
  });

  it("Schalter alt (neue Saisons) und Notbremse aus-sofort", () => {
    process.env.OLY_ZEITFAHREN_STRECKE = "alt";
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-3", gebucht: [] }))).toBe("alt");
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "lang" } }))).toBe("lang");
    process.env.OLY_ZEITFAHREN_STRECKE = "aus-sofort";
    expect(zeitfahrenStreckeFuer(battleSave({ seasonId: "season-3", gebucht: [], stempel: { seasonId: "season-3", regel: "lang" } }))).toBe("alt");
  });

  it("Kader-Umschlag und Anker-Variante", () => {
    const lang = battleSave({ seasonId: "season-1", gebucht: [] });
    const alt = battleSave({ seasonId: "season-2", gebucht: ["md-1"] });
    expect(arenaFormatByDisciplineId(lang, "md-1", "time-trial")?.zeitfahrenStrecke).toBe("dicht");
    expect(arenaFormatByDisciplineId(alt, "md-2", "time-trial")?.zeitfahrenStrecke).toBe("alt");
    expect(arenaFormatByDisciplineId(lang, "md-1", "alle")?.zeitfahrenStrecke).toBe("dicht");
    // Jede andere Disziplin traegt das Feld nicht (Umschlag Zeichen fuer Zeichen wie vorher).
    expect(arenaFormatByDisciplineId(lang, "md-1", "spurt")?.zeitfahrenStrecke).toBeUndefined();
    expect(arenaFormatByDisciplineId(lang, "md-1", "climbing")?.zeitfahrenStrecke).toBeUndefined();
    expect(arenaFormatByDisciplineId(lang, "md-1", "football")).toBeUndefined();
    expect(zeitfahrenStreckeAnkerVariante(alt, "time-trial")).toBe("streckeAlt");
    expect(zeitfahrenStreckeAnkerVariante(lang, "time-trial")).toBeUndefined();
    expect(zeitfahrenStreckeAnkerVariante(alt, "spurt")).toBeUndefined();
  });
});

describe("Zeitfahren-Strecke: Anker je Regel", () => {
  it("alte Strecke liest Kopien der alten Anker (gemessen: Rohwert- und Margenverteilung gleich)", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      expect(ppSkalaAnker("time-trial", n, "streckeAlt")).toEqual(ppSkalaAnker("time-trial", n));
      expect(ergebnisSkalaAnker("time-trial", "duell", n, "streckeAlt")).toEqual(ergebnisSkalaAnker("time-trial", "duell", n));
      expect(arenaPpsQuantile("time-trial", n, "feld", "alt")).toEqual(arenaPpsQuantile("time-trial", n, "feld", "neu"));
    }
    expect(ppSkalaAnker("time-trial", 4, "streckeAlt")).not.toBeNull();
    expect(ergebnisSkalaAnker("time-trial", "duell", 4, "streckeAlt")).not.toBeNull();
    for (const wert of [1, 3.5, 7, 11.2]) {
      const neu = ppFuerArenaBoxscoreEintrag({ disciplineId: "time-trial", wert, playerCount: 4, ppSkala: "an", regel: "neu" });
      const alt = ppFuerArenaBoxscoreEintrag({ disciplineId: "time-trial", wert, playerCount: 4, ppSkala: "an", regel: "alt" });
      expect(alt).toBe(neu);
    }
  });
});

describe("Zeitfahren-Strecke im Motor", () => {
  let A: Arena;
  beforeAll(async () => {
    ({ A } = await oeffne());
  }, 60_000);

  it("Motor-Konstanten = TS-Quelle", () => {
    const { konstante } = A.zeitfahrenStrecke(null);
    for (const r of ["alt", "lang", "dicht"] as const) {
      expect(konstante[r]!.faktor).toBe(ZEITFAHREN_STRECKE_PARAMETER[r].faktor);
      expect(konstante[r]!.startAbstand).toBe(ZEITFAHREN_STRECKE_PARAMETER[r].startAbstand);
    }
    expect(A.zeitfahrenStreckeStand().waehlt.regel).toBe("lang");
    // 29.11. (Chris: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen“, docs/design/spieldauer-angleichen-29-11.md): innerhalb
    // von „lang“ 2,6 -> 3,0 Sim-s, weil noch kein Spielstand den Stempel trug. Die alte Strecke bleibt unberuehrt.
    expect(ZEITFAHREN_STRECKE_PARAMETER.lang).toEqual({ faktor: 1.4, startAbstand: 3.0 });
    expect(ZEITFAHREN_STRECKE_PARAMETER.alt).toEqual({ faktor: 1, startAbstand: 0.8 });
    // 14.12. (Chris: die Laeufer sollen sich oefter einholen): "dicht" = dieselbe Strecke, Startabstand 2,0 statt 3,0 (Chris: "verkuerze auf 2 Sekunden"). Die Motor-Vorgabe ohne Umschlag bleibt "lang".
    expect(ZEITFAHREN_STRECKE_PARAMETER.dicht).toEqual({ faktor: 1.4, startAbstand: 2.0 });
  });

  it("Rueckweg ueber den Messhebel bit-identisch zur alten Strecke", () => {
    A.zeitfahrenStrecke("alt");
    try {
      SAATEN.forEach((s, i) => {
        expect(h(A.spiele("time-trial", s))).toBe(ALT_SPIELE[i]);
        expect(h(A.spieleBahn("time-trial", s))).toBe(ALT_BAHN[i]);
      });
    } finally {
      A.zeitfahrenStrecke(null);
    }
  }, 60_000);

  it("lange Strecke: groesserer Startabstand, Laufzeiten x Faktor, Punkte gleich", () => {
    const p = ZEITFAHREN_STRECKE_PARAMETER.lang;
    A.zeitfahrenStrecke("alt");
    const alt = A.bahnLauf("time-trial", 7);
    A.zeitfahrenStrecke(null);
    const lang = A.bahnLauf("time-trial", 7);
    const starts = lang.laeufer.map((l) => l.startT).sort((a, b) => a - b);
    expect(starts[1]! - starts[0]!).toBeCloseTo(p.startAbstand, 6);
    for (const l of lang.laeufer) {
      const a = alt.laeufer.find((x) => x.n === l.n)!;
      expect(l.zeit! / a.zeit!).toBeGreaterThan(p.faktor * 0.99);
      expect(l.zeit! / a.zeit!).toBeLessThan(p.faktor * 1.01);
    }
    expect(Math.abs(lang.seiten[0] - alt.seiten[0])).toBeLessThan(0.5);
    expect(Math.abs(lang.seiten[1] - alt.seiten[1])).toBeLessThan(0.5);
    // Sicherheitsdeckel der Bahn (60 Sim-s) bleibt weit weg.
    expect(lang.zeit).toBeLessThan(55);
  }, 60_000);
});

describe("Zeitfahren-Strecke ueber den Kader-Umschlag (gezeigt = gebucht)", () => {
  it("Umschlag alt = alte Strecke, ohne Umschlag lang", async () => {
    const { A: alt, kontext: k1 } = await oeffne({ zeitfahrenStrecke: "alt" });
    try {
      expect(alt.zeitfahrenStreckeStand().waehlt.regel).toBe("alt");
      expect(h(alt.spieleBahn("time-trial", 1))).toBe(ALT_BAHN[0]);
    } finally {
      (k1 as { aufraeumen?: () => void }).aufraeumen?.();
    }
    const { A: lang, kontext: k2 } = await oeffne({ zeitfahrenStrecke: "lang" });
    try {
      expect(lang.zeitfahrenStreckeStand().waehlt.regel).toBe("lang");
      expect(h(lang.spieleBahn("time-trial", 1))).not.toBe(ALT_BAHN[0]);
    } finally {
      (k2 as { aufraeumen?: () => void }).aufraeumen?.();
    }
    // 14.12.: Umschlag dicht = lange Strecke mit Startabstand 2,0 Sim-s (Stempel zeitfahrenStrecke "dicht").
    const { A: dicht, kontext: k3 } = await oeffne({ zeitfahrenStrecke: "dicht" });
    try {
      expect(dicht.zeitfahrenStreckeStand().waehlt.regel).toBe("dicht");
      const lauf = dicht.bahnLauf("time-trial", 7);
      const starts = lauf.laeufer.map((l) => l.startT).sort((a, b) => a - b);
      expect(starts[1]! - starts[0]!).toBeCloseTo(ZEITFAHREN_STRECKE_PARAMETER.dicht.startAbstand, 6);
      expect(h(dicht.spieleBahn("time-trial", 1))).not.toBe(ALT_BAHN[0]);
    } finally {
      (k3 as { aufraeumen?: () => void }).aufraeumen?.();
    }
  }, 120_000);
});

describe("Kaderkarten zeigen die Figur auch bei spaetem Laden", () => {
  it("figur() holt die PixelLab-Frontpose nach, bis sie bereit ist (nicht nur bei 0/300/1200 ms)", () => {
    // Befund Sichtpruefung 28.11.: kam die Frontpose nach 1,2 s, blieb die Kaderkarte fuer das ganze Spiel beim Baukasten bzw. leer
    // (Zeitfahren, Spurt, Staffel, Climbing gemessen mit scripts/pruefe-kaderkarten-figuren.mjs, VERZOEG=3000).
    const quelle = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
    const start = quelle.indexOf("  function figur(p){");
    const ende = quelle.indexOf("\n  }\n", start);
    const koerper = quelle.slice(start, ende);
    expect(koerper).toMatch(/const nachholen=\(\)=>\{/);
    expect(koerper).toMatch(/if\(z&&!\(g&&g\.fehler\)\)nachholen\(\);/);
    // Die Kette ist begrenzt (kein endloses Nachzeichnen bei einer Figur, deren Bild nie kommt).
    expect(koerper).toMatch(/nachholVersuche>=60/);
  });
});

describe("Kein Raffer fuers Zeitfahren", () => {
  it("ANZEIGE_BREMSE fuehrt kein Zeitfahren (kein Faktor unter 1)", () => {
    const quelle = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");
    const zeile = quelle.match(/const ANZEIGE_BREMSE=\{([^}]*)\}/);
    expect(zeile).not.toBeNull();
    expect(zeile![1]).not.toMatch(/time-trial/);
  });
});
