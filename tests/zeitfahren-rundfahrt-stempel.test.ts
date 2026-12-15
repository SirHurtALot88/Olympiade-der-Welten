import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  RUNDFAHRT_GEBIETE,
  RUNDFAHRT_SAETZE,
  stempleZeitfahrenRundfahrt,
  zeitfahrenRundfahrtFuer,
  zeitfahrenRundfahrtSatzFuer,
  zeitfahrenRundfahrtSchalter,
  zeitfahrenRundfahrtUmschlag,
  zieheRundfahrtSatz,
} from "@/lib/resolve/zeitfahren-rundfahrt";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_ZEITFAHREN_RUNDFAHRT", "NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], seasonId = "season-1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId, matchdayId })),
    },
  } as never;
}

describe("zeitfahren-rundfahrt: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Standard ist aus; Schalter rundfahrt/an schaltet ein, alt/aus/aus-sofort aus", () => {
    expect(zeitfahrenRundfahrtSchalter()).toBe("aus");
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    expect(zeitfahrenRundfahrtSchalter()).toBe("rundfahrt");
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "an";
    expect(zeitfahrenRundfahrtSchalter()).toBe("rundfahrt");
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_ZEITFAHREN_RUNDFAHRT = w;
      expect(zeitfahrenRundfahrtSchalter()).toBe("aus");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent; ohne Schalter bleibt alles aus", () => {
    const gs = stempleZeitfahrenRundfahrt(spielstand());
    expect(gs.seasonState.zeitfahrenRundfahrt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "aus" }] });
    expect(stempleZeitfahrenRundfahrt(gs)).toBe(gs);
    expect(zeitfahrenRundfahrtFuer(gs, "md-1")).toBe("aus");
    expect(zeitfahrenRundfahrtSatzFuer(gs, "md-1")).toBeNull();
    expect(zeitfahrenRundfahrtUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter rundfahrt: neues Spiel ab Saison 1 Rundfahrt; laufende Saison faehrt zu Ende, ab der naechsten Saison Rundfahrt", () => {
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const neu = stempleZeitfahrenRundfahrt(spielstand());
    expect(zeitfahrenRundfahrtFuer(neu, "md-1")).toBe("rundfahrt");
    const laufend = stempleZeitfahrenRundfahrt(spielstand(["md-1"], "season-2"));
    expect(zeitfahrenRundfahrtFuer(laufend, "md-1")).toBe("aus");
    expect(zeitfahrenRundfahrtFuer(laufend, "md-2")).toBe("aus");
    const naechste = stempleZeitfahrenRundfahrt(spielstand([], "season-3"));
    expect(zeitfahrenRundfahrtFuer(naechste, "md-1")).toBe("rundfahrt");
  });

  it("Rueckweg aus wirkt fuer neue Saisons, ein gestempelter Spielstand behaelt seine Regel; Notbremse aus-sofort sofort", () => {
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const gs = stempleZeitfahrenRundfahrt(spielstand());
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "aus";
    expect(zeitfahrenRundfahrtFuer(gs, "md-1")).toBe("rundfahrt");
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "aus-sofort";
    expect(zeitfahrenRundfahrtFuer(gs, "md-1")).toBe("aus");
    expect(zeitfahrenRundfahrtSatzFuer(gs, "md-1")).toBeNull();
  });

  it("Manager-Spielstand wird nicht Rundfahrt", () => {
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(zeitfahrenRundfahrtFuer(stempleZeitfahrenRundfahrt(gs), "md-1")).toBe("aus");
  });
});

describe("zeitfahren-rundfahrt: Satz-Ziehung", () => {
  it("immer drei Etappen, genau ein Zeitfahren, drei verschiedene Gebiete, deterministisch", () => {
    for (let i = 0; i < 200; i += 1) {
      const a = zieheRundfahrtSatz(`season-${i % 7}`, `md-${i}`);
      expect(a).toEqual(zieheRundfahrtSatz(`season-${i % 7}`, `md-${i}`));
      expect(a.etappen).toHaveLength(3);
      expect(a.etappen.filter((e) => e.art === "zeitfahren")).toHaveLength(1);
      expect(a.etappen.filter((e) => e.art === "feld")).toHaveLength(2);
      expect(new Set(a.etappen.map((e) => e.gebiet)).size).toBe(3);
      for (const e of a.etappen) expect(RUNDFAHRT_GEBIETE).toContain(e.gebiet);
      const vorlage = RUNDFAHRT_SAETZE.find((s) => s.id === a.id)!;
      expect(a.etappen.find((e) => e.art === "zeitfahren")!.typ).toBe(vorlage.zeitfahren);
      expect(a.etappen.filter((e) => e.art === "feld").map((e) => e.typ)).toEqual([...vorlage.feld]);
    }
  });

  it("Wertungsmodus (R5): je Spiel Solo oder Team gezogen (etwa 50 zu 50), in allen drei Etappen gleich, deterministisch", () => {
    const n = { solo: 0, team: 0 };
    for (let i = 0; i < 400; i += 1) {
      const s = zieheRundfahrtSatz("season-1", `md-${i}`);
      const modus = s.etappen[0].modus;
      expect(["solo", "team"]).toContain(modus);
      for (const e of s.etappen) expect(e.modus).toBe(modus);
      n[modus] += 1;
    }
    expect(n.solo).toBeGreaterThan(140);
    expect(n.team).toBeGreaterThan(140);
  });

  it("das Zeitfahren liegt an Stelle 1, 2 und 3 (Chris, 14.12.), alle drei Satz-Arten kommen vor", () => {
    const plaetze = new Set<number>();
    const arten = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const s = zieheRundfahrtSatz("season-1", `md-${i}`);
      plaetze.add(s.etappen.findIndex((e) => e.art === "zeitfahren"));
      arten.add(s.id);
    }
    expect([...plaetze].sort()).toEqual([0, 1, 2]);
    expect(arten.size).toBe(RUNDFAHRT_SAETZE.length);
  });

  it("Kader-Umschlag: nur in einer Rundfahrt, sonst byte-gleich", () => {
    const aus = stempleZeitfahrenRundfahrt(spielstand());
    expect(arenaFormatByDisciplineId(aus, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenRundfahrt");
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    try {
      const an = stempleZeitfahrenRundfahrt(spielstand());
      const umschlag = arenaFormatByDisciplineId(an, "md-1", "time-trial");
      expect(umschlag?.zeitfahrenRundfahrt).toEqual(zieheRundfahrtSatz("season-1", "md-1").etappen);
      expect(arenaFormatByDisciplineId(an, "md-1", "spurt")).not.toHaveProperty("zeitfahrenRundfahrt");
    } finally {
      delete process.env.OLY_ZEITFAHREN_RUNDFAHRT;
    }
  });
});
