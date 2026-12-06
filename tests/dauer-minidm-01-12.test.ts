import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { dauerAnkerVariante, dauerWertAufAlt, dauerWertAufNeu, dauerWertFaktor, dauerWertFaktorFuer, dauerWirksam } from "@/lib/resolve/dauer-nach-kadergroesse";
import { ergebnisSkalaAnker } from "@/lib/resolve/ergebnis-skala";
import { berechneMiniDmFfaPodOverride, type MiniDmFfaPodRohdaten } from "@/lib/resolve/mini-dm-pod-resolve";

/**
 * MINI-DM: LANGE RUNDEN UND FINALE (01.12., docs/design/dauer-minidm-01-12.md). Dauer-Regel Stufe "neu2" (wie TDM-Serie).
 * Waechter: (1) wirksam nur in neu2 und mit der neuen Kampf-Regel, Umschlag und Anker-Variante, (2) der Motor spielt k lange Runden und ein Finale der besten
 * zwei Teams, das nur Platz 1/2 entscheidet, (3) neu/alt und alte Kampf-Regel rechnen bit-gleich wie vorher, (4) die Buchung (Pod-Override) folgt dem Finale
 * nur, wenn die Finalisten wirklich die zwei besten sind, (5) Anker (PP-Abbildung, E1) und die Konstanten der Dauer-Schaetzung gegen den Motor.
 */
const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const ENGINE = readFileSync(path.join(MOCKUPS, "battle-mode.engine.js"), "utf8");

type Runde = { slotId: string; dauer: number; lang?: boolean; takte: Array<{ stand: Array<{ side: number }> }>; teams: Array<{ side: number; n: string; beitrag: number; rundenPunkte: number; rundenPlatz: number }> };
type Event = {
  runden: Runde[];
  finale?: { sieger: number; verlierer: number; dauer: number; slotId: string; lang: boolean; takte: Array<{ stand: Array<{ side: number }>; ereignisse: Array<Record<string, unknown>> }>; teams: Array<{ side: number; n: string; rundenPlatz: number }> };
  teams: Array<{ side: number; rundenPunkteSumme: number; beitragSumme: number; eventPlatz: number; ligaPunkte: number }>;
};
type Arena = {
  dauerBloecke: (r: unknown) => unknown;
  kampfRegel: (r: unknown) => unknown;
  miniDmFfaEvent: (teams: unknown[][], saat: number, platz?: unknown, opt?: Record<string, unknown>) => Event;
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

const familie = JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: unknown[]; gast: unknown[] }>;
const VIER = [familie[0]!.heim, familie[0]!.gast, familie[1]!.heim, familie[1]!.gast];

type Stempel = { seasonId: string; regel: "alt" | "neu" | "neu2" };
function battleSave(seasonId: string, stempel?: Stempel, kampf?: "alt" | "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId },
    seasonState: {
      seasonId,
      matchdayResults: [],
      ...(stempel ? { dauerRegel: stempel } : {}),
      ...(kampf ? { kampfRegel: { seasonId, regel: kampf } } : {}),
    },
  } as never;
}

describe("Mini-DM Finale: Regel, Umschlag, Anker-Variante", () => {
  it("wirksam nur in neu2 und mit der neuen Kampf-Regel", () => {
    const neu2 = battleSave("season-1", { seasonId: "season-1", regel: "neu2" }, "neu");
    expect(dauerWirksam(neu2, "mini-dm")).toBe(true);
    expect(dauerAnkerVariante(neu2, "mini-dm")).toBe("serie");
    expect(dauerWertFaktorFuer(neu2, "mini-dm", 6)).not.toBeNull();
    const neu = battleSave("season-1", { seasonId: "season-1", regel: "neu" }, "neu");
    expect(dauerWirksam(neu, "mini-dm")).toBe(false);
    expect(dauerAnkerVariante(neu, "mini-dm")).toBeUndefined();
    expect(dauerWirksam(battleSave("season-1", { seasonId: "season-1", regel: "neu2" }, "alt"), "mini-dm")).toBe(false);
    expect(dauerWirksam(battleSave("season-1", { seasonId: "season-1", regel: "alt" }, "neu"), "mini-dm")).toBe(false);
  });

  it("der Umschlag traegt die Regel fuer Mini-DM", () => {
    for (const regel of ["alt", "neu", "neu2"] as const) {
      expect(arenaFormatByDisciplineId(battleSave("season-1", { seasonId: "season-1", regel }, "neu"), "md-1", "mini-dm")).toEqual({ kampf: "neu", dauer: regel });
    }
  });
});

describe("Mini-DM Finale: Anker", () => {
  it("Beitrag-Abbildung fuer jedes k: die langen Runden tragen rund das 1,8fache, die Abbildung ist umkehrbar", () => {
    for (const k of [2, 3, 4, 5, 6]) {
      const f = dauerWertFaktor("mini-dm", k);
      expect(f, `k=${k}`).not.toBeNull();
      expect(f!.qAlt!.length).toBe(f!.qNeu!.length);
      expect(f!.p50).toBeGreaterThan(1.5);
      expect(f!.p50).toBeLessThan(2.2);
      const probe = f!.qNeu![4]!;
      expect(dauerWertAufNeu(f!, dauerWertAufAlt(f!, probe))).toBeCloseTo(probe, 3);
      expect(dauerWertAufAlt(f!, probe)).toBeCloseTo(f!.qAlt![4]!, 3);
    }
  });

  it("E1: die langen Runden mit Finale haben eigene Pod-Anker, alle anderen Mini-DM-Spieltage behalten ihre", () => {
    for (const k of [2, 4, 6]) {
      const serie = ergebnisSkalaAnker("mini-dm", "pod", k, "serie");
      const standard = ergebnisSkalaAnker("mini-dm", "pod", k, "standard");
      expect(serie, `k=${k}`).not.toBeNull();
      expect(serie!.knoten.length).toBe(13);
      expect(standard!.knoten.length).toBe(13);
      // Das Finale aendert die Spanne der Luecken kaum: die Knoten liegen nahe an den bisherigen.
      expect(Math.abs(serie!.knoten[6]! - standard!.knoten[6]!)).toBeLessThan(Math.max(1.5, standard!.knoten[6]! * 0.25));
    }
  });
});

describe("Mini-DM Finale: Motor", () => {
  it("neu2: k lange Runden, ein Finale der zwei besten Teams, Platz 1/2 durch das Finale, Platz 3/4 nach den Rundenpunkten", async () => {
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    let mitFinale = 0;
    for (const k of [2, 4, 6]) {
      for (const saat of [1, 7, 42, 99]) {
        const e = A.miniDmFfaEvent(VIER, saat, undefined, { k });
        expect(e.runden.length).toBe(k);
        expect(e.runden.every((r) => r.lang === true)).toBe(true);
        expect(e.runden.reduce((a, r) => a + r.dauer, 0) / k).toBeGreaterThan(12);
        const f = e.finale!;
        expect(f, `k=${k} saat=${saat}`).toBeTruthy();
        mitFinale += 1;
        expect(f.slotId).toBe("finale");
        expect(f.teams.length).toBe(2);
        expect(f.takte.length).toBe(f.dauer);
        // Die Finalisten sind die zwei besten nach den Rollenrunden (Rundenpunkte, dann Beitrag).
        const vor = e.teams.slice().sort((a, b) => b.rundenPunkteSumme - a.rundenPunkteSumme || b.beitragSumme - a.beitragSumme);
        expect(new Set([f.sieger, f.verlierer])).toEqual(new Set([vor[0]!.side, vor[1]!.side]));
        // Die Sieger-/Verlierer-Seiten tragen die ECHTEN Team-Seiten (nicht 0/1 des Duells): jeder Takt kennt nur die zwei Finalisten.
        for (const tk of f.takte) expect(new Set(tk.stand.map((s) => s.side))).toEqual(new Set([f.sieger, f.verlierer]));
        expect(e.teams.find((t) => t.side === f.sieger)!.eventPlatz).toBe(1);
        expect(e.teams.find((t) => t.side === f.verlierer)!.eventPlatz).toBe(2);
        expect(e.teams.find((t) => t.side === f.sieger)!.ligaPunkte).toBe(2);
        expect(e.teams.find((t) => t.side === f.verlierer)!.ligaPunkte).toBe(1);
        // Platz 3 und 4: Reihenfolge der Rollenrunden.
        const rest = e.teams.filter((t) => t.side !== f.sieger && t.side !== f.verlierer).sort((a, b) => a.eventPlatz - b.eventPlatz);
        expect(rest[0]!.eventPlatz).toBeGreaterThanOrEqual(3);
        expect(rest[0]!.rundenPunkteSumme + rest[0]!.beitragSumme / 1e6).toBeGreaterThanOrEqual(rest[1]!.rundenPunkteSumme + rest[1]!.beitragSumme / 1e6 - 1e-9);
        // Die Rundenpunkte bleiben 4-3-2-1: Summe je volle Runde 10.
        expect(e.teams.reduce((a, t) => a + t.rundenPunkteSumme, 0)).toBe(10 * k);
      }
    }
    expect(mitFinale).toBe(12);
  }, 60000);

  it("das Finale hat einen echten Sieger: wer am Ende steht, sonst die Kampfrichterwertung", async () => {
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    for (const saat of [3, 5, 11, 13, 17, 19, 23]) {
      const e = A.miniDmFfaEvent(VIER, saat, undefined, { k: 6 });
      const f = e.finale!;
      const sieger = f.teams.find((t) => t.side === f.sieger)!;
      const verlierer = f.teams.find((t) => t.side === f.verlierer)!;
      expect(sieger.rundenPlatz).toBe(1);
      expect(verlierer.rundenPlatz).toBe(2);
    }
  });

  it("neu / alt und die alte Kampf-Regel rechnen wie vor dem 01.12. (kurze Runden, kein Finale, bit-gleich)", async () => {
    const neu2 = await oeffne({ dauer: "neu2", kampf: "neu" });
    neu2.dauerBloecke("neu");
    const einzel = JSON.stringify(neu2.miniDmFfaEvent(VIER, 7, undefined, { k: 6 }));
    expect(einzel).not.toContain('"finale"');
    for (const umschlag of [{ dauer: "neu", kampf: "neu" }, { dauer: "alt", kampf: "neu" }]) {
      const A = await oeffne(umschlag);
      expect(JSON.stringify(A.miniDmFfaEvent(VIER, 7, undefined, { k: 6 })), JSON.stringify(umschlag)).toBe(einzel);
    }
    // Die Event-Option `dauer` (Runner aus dem Saison-Stempel) gewinnt vor dem Umschlag des Motors.
    const A = await oeffne({ dauer: "neu2", kampf: "neu" });
    expect(JSON.stringify(A.miniDmFfaEvent(VIER, 7, undefined, { k: 6, dauer: "neu" }))).toBe(einzel);
    expect(A.miniDmFfaEvent(VIER, 7, undefined, { k: 6, dauer: "neu2" }).finale).toBeTruthy();
    // Alte Kampf-Regel: auch in neu2 kurze Runden ohne Finale, gleich dem alten Stand.
    const altKampf = await oeffne({ dauer: "neu2", kampf: "alt" });
    const alt = JSON.stringify(altKampf.miniDmFfaEvent(VIER, 7, undefined, { k: 6 }));
    expect(alt).not.toContain('"finale"');
    const ganzAlt = await oeffne({ dauer: "alt", kampf: "alt" });
    expect(JSON.stringify(ganzAlt.miniDmFfaEvent(VIER, 7, undefined, { k: 6 }))).toBe(alt);
  }, 60000);
});

describe("Mini-DM Finale: Buchung (Pod-Override)", () => {
  const teamIds = ["t1", "t2", "t3", "t4"] as const;
  const pod = { id: "pod-1", disciplineId: "mini-dm", seasonId: "s", matchdayId: "md", leagueTier: null, occurrenceInSeason: 1, teamIds: [...teamIds] } as never;
  // k=2: Rundenpunkte t1 4+4=8, t2 3+3=6, t3 2+2=4, t4 1+1=2 (Beitraege fallen mit der Platzierung).
  const rundeMit = (reihenfolge: number[]) => (r: number) => ({
    runde: r,
    teams: teamIds.map((teamId, i) => ({ teamId, teilnahme: true, beitrag: 100 - reihenfolge[i]! * 10 })),
  });
  const rohdaten = (finale?: MiniDmFfaPodRohdaten["finale"]): MiniDmFfaPodRohdaten => ({
    podId: "pod-1",
    teamIds: [...teamIds] as unknown as MiniDmFfaPodRohdaten["teamIds"],
    playerCount: 2,
    runden: [rundeMit([0, 1, 2, 3])(1), rundeMit([0, 1, 2, 3])(2)],
    ...(finale ? { finale } : {}),
  });
  const pps = new Map(teamIds.map((id) => [id, 1] as const));
  const plaetze = (finale?: MiniDmFfaPodRohdaten["finale"]) => {
    const o = berechneMiniDmFfaPodOverride({ pod, rohdaten: rohdaten(finale), ppsScoreByTeamId: pps, disciplineId: "mini-dm", playerCount: 2 })!;
    return { platz: Object.fromEntries(teamIds.map((id) => [id, o.get(id)!.platz])), warnungen: [...o.values()].flatMap((x) => x.warnings), o };
  };

  it("ohne Finale gilt die Reihenfolge der Rundenpunkte", () => {
    expect(plaetze().platz).toEqual({ t1: 1, t2: 2, t3: 3, t4: 4 });
  });

  it("das Finale dreht Platz 1 und 2, Platz 3 und 4 bleiben", () => {
    const e = plaetze({ teamIds: ["t1", "t2"], siegerTeamId: "t2" });
    expect(e.platz).toEqual({ t1: 2, t2: 1, t3: 3, t4: 4 });
    expect(e.warnungen).not.toContain("mini_dm_ffa_finale_verworfen");
    // Liga-Punkte 2-1-0-0 nach dem Finale; die Luecke zum Naechstbesseren wird nie negativ.
    expect(e.o.get("t2")!.teamPoints).toBe(2);
    expect(e.o.get("t1")!.teamPoints).toBe(1);
    expect(e.o.get("t1")!.margeZumNaechstbesserenPlatz).toBeGreaterThanOrEqual(0);
  });

  it("gewinnt der Fuehrende das Finale, aendert sich nichts", () => {
    expect(plaetze({ teamIds: ["t1", "t2"], siegerTeamId: "t1" }).platz).toEqual({ t1: 1, t2: 2, t3: 3, t4: 4 });
  });

  it("Finalisten, die nicht die zwei besten sind, werden verworfen (Warnung), die Rundenpunkte gelten", () => {
    const e = plaetze({ teamIds: ["t3", "t4"], siegerTeamId: "t4" });
    expect(e.platz).toEqual({ t1: 1, t2: 2, t3: 3, t4: 4 });
    expect(e.warnungen).toContain("mini_dm_ffa_finale_verworfen");
  });
});

describe("Mini-DM Finale: Schaetzung der Show-Dauer gegen den Motor", () => {
  it("die Konstanten von scripts/schaetze-dauer-minidm.mjs stehen so im Motor (Tempo, Schlagphase, Pausen der Kette)", () => {
    const skript = readFileSync(path.join(process.cwd(), "scripts/schaetze-dauer-minidm.mjs"), "utf8");
    const motor = /const LANG_TEMPO=(\d+), LANG_SCHLAG=([\d.]+);/.exec(ENGINE)!;
    expect(skript).toContain(`tempoLang: ${motor[1]}`);
    expect(skript).toContain(`schlagLang: ${motor[2]}`);
    expect(ENGINE).toContain("Math.max(0.35,Math.min(1.6,weit/LANG_TEMPO))");
    // Kette: Titelkarte 1500, Tafelzeile 550, Tafel danach 1600, Summe danach 1500, Finale danach 2400 (ms).
    expect(ENGINE).toContain("enthuelleSchritt(idx+1),ms(550)");
    expect(ENGINE).toContain("},ms(1600));");
    expect(ENGINE).toContain("naechsteRunde(i+1),ms(1500)");
    expect(ENGINE).toContain("},ms(2400));");
  });
});
