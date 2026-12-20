import { afterEach, beforeEach, describe, expect, it } from "vitest";
import teams from "@/data/source/teams.json";
import { LIGA_40_TABELLE } from "@/lib/season/liga-format";
import { ARENA_START_TABELLE, arenaStartAusTabelle, arenaStartEintragFuer } from "@/lib/arena/arena-start-tabelle";
import { neuerArenaStand } from "@/lib/arena/arena-stand";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { arenaStartFuer, stempleArenaStart } from "@/lib/resolve/arena-start";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * START-STADION UND FANBASIS JE TEAM (18.12., Teil A des Einnahmen-Konzepts): Waechter ueber `data/source/team-arena-start.json` und
 * Rechnung `neuerArenaStand` mit und ohne Stempel `arenaStart`. Kein Messlauf; Wertung und Fingerabdruck bleiben unberuehrt.
 */

const plaetze = (e: { steh: number; sitz: number; loge: number }) => e.steh + e.sitz + e.loge;
const liga1 = ARENA_START_TABELLE.filter((e) => e.liga === 1);
const liga2 = ARENA_START_TABELLE.filter((e) => e.liga === 2);

describe("arena-start-tabelle: Waechter ueber die Datei", () => {
  it("40 Eintraege, jedes Team der Quelle genau einmal", () => {
    expect(ARENA_START_TABELLE).toHaveLength(40);
    const ids = ARENA_START_TABELLE.map((e) => e.teamId).sort();
    expect(new Set(ids).size).toBe(40);
    expect(ids).toEqual(teams.map((t) => t.teamId).sort());
  });

  it("Feld liga = echte Liga im 40er-Spiel (20.12.): Stadien folgen der Liga, in der das Team wirklich spielt", () => {
    for (const z of LIGA_40_TABELLE) expect(arenaStartEintragFuer(z.teamId)!.liga, z.teamId).toBe(z.liga === "liga1" ? 1 : 2);
  });

  it("alle Werte positiv, Logen ein Vielfaches von 50, ganze Zahlen", () => {
    for (const e of ARENA_START_TABELLE) {
      for (const v of [e.steh, e.sitz, e.loge, e.fanbasis]) {
        expect(Number.isInteger(v), e.teamId).toBe(true);
        expect(v, e.teamId).toBeGreaterThan(0);
      }
      expect(e.loge % 50, e.teamId).toBe(0);
      expect([1, 2], e.teamId).toContain(e.liga);
    }
  });

  it("Liga 1: mindestens 7.000 Plaetze; Liga 2: nie groesser als das kleinste Liga-1-Stadion (H-T = 7.000 ist die Ausnahme-Grenze)", () => {
    const min1 = Math.min(...liga1.map(plaetze));
    expect(min1).toBe(7000);
    for (const e of liga2) {
      expect(plaetze(e), e.teamId).toBeLessThanOrEqual(min1);
      if (e.teamId !== "H-T") expect(plaetze(e), e.teamId).toBeLessThan(min1);
    }
    expect(plaetze(arenaStartEintragFuer("H-T")!)).toBe(7000);
  });

  it("Story-Werte: Tradition, Elite, Hof, Diskrepanz", () => {
    const f = (id: string) => arenaStartEintragFuer(id)!;
    expect(plaetze(f("M-M"))).toBe(9500);
    expect(f("M-M").fanbasis).toBe(7400);
    expect(plaetze(f("G-G"))).toBe(10500);
    expect(f("G-G").fanbasis).toBe(8400);
    expect(plaetze(f("B-P"))).toBe(11000);
    expect(f("B-P").fanbasis).toBe(10000);
    expect(f("R-C").loge).toBe(350);
    expect(f("R-C").loge / plaetze(f("R-C"))).toBeCloseTo(0.05, 1);
    expect(f("R-C").fanbasis).toBe(7800);
    expect(f("H-T").fanbasis).toBe(2500);
    // groesstes Stadion der Liga ist ein Traditions- oder Elite-Team, nicht der Reichste
    expect(Math.max(...ARENA_START_TABELLE.map(plaetze))).toBe(11000);
  });

  it("Team ohne Eintrag: null (Rueckfall auf die Formel)", () => {
    expect(arenaStartEintragFuer("X-X")).toBeNull();
    expect(arenaStartAusTabelle("X-X")).toBeNull();
    const a = arenaStartAusTabelle("M-M")!;
    a.plaetze.steh = 1;
    expect(arenaStartAusTabelle("M-M")!.plaetze.steh).toBe(5400);
  });
});

describe("arena-start: neuerArenaStand mit Stempel und Rueckweg", () => {
  const ENV = ["OLY_ARENA_START", "NEXT_PUBLIC_OLY_ARENA_START"] as const;
  const gemerkt: Record<string, string | undefined> = {};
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

  const neuesSpiel = (): GameState => stempleArenaStart(stempleArenaBeimAnlegen(createFreshSeasonOneGameState()));

  it("neues Spiel: Stempel neu, Plaetze und Fans kommen aus der Tabelle", () => {
    const gs = neuesSpiel();
    expect(arenaStartFuer(gs)).toBe("neu");
    for (const [id, pl, fans] of [["M-M", 9500, 7400], ["G-G", 10500, 8400], ["B-P", 11000, 10000], ["R-C", 6500, 7800], ["H-T", 7000, 2500]] as const) {
      if (!gs.teams.some((t) => t.teamId === id)) continue;
      const s = neuerArenaStand(gs, id);
      expect(s.plaetze.steh + s.plaetze.sitz + s.plaetze.loge, id).toBe(pl);
      expect(s.fanbasis, id).toBe(fans);
      expect(s.fanAnker).toBe(fans);
      expect(s.fanStart).toBe(fans);
      expect(s.fanVerlauf).toEqual([fans]);
    }
    if (gs.teams.some((t) => t.teamId === "R-C")) expect(neuerArenaStand(gs, "R-C").plaetze.loge).toBe(350);
  });

  it("jedes Team der Tabelle im Spiel bekommt genau seine Tabellenwerte", () => {
    const gs = neuesSpiel();
    for (const t of gs.teams) {
      const e = arenaStartEintragFuer(t.teamId);
      if (!e) continue;
      const s = neuerArenaStand(gs, t.teamId);
      expect(s.plaetze, t.teamId).toEqual({ steh: e.steh, sitz: e.sitz, loge: e.loge });
      expect(s.fanbasis, t.teamId).toBe(e.fanbasis);
    }
  });

  it("Rueckweg OLY_ARENA_START=alt: neue Spiele rechnen wieder mit der Formel", () => {
    process.env.OLY_ARENA_START = "alt";
    const gs = neuesSpiel();
    expect(arenaStartFuer(gs)).toBe("alt");
    const s = neuerArenaStand(gs, "M-M");
    // Formel: Grundarena 4.000 plus 0 bis 3 Schritte je 1.000; Tabelle waere 9.500
    expect(s.plaetze.steh + s.plaetze.sitz + s.plaetze.loge).toBeLessThanOrEqual(7500);
    expect(s.fanbasis).not.toBe(7400);
  });

  it("Notbremse aus-sofort wirkt wie alt", () => {
    process.env.OLY_ARENA_START = "aus-sofort";
    expect(arenaStartFuer(neuesSpiel())).toBe("alt");
  });

  it("laufender Spielstand (Spieltag gebucht): behaelt die Formel, kein Stempel mitten in der Saison", () => {
    const frisch = stempleArenaBeimAnlegen(createFreshSeasonOneGameState());
    const laufend = {
      ...frisch,
      seasonState: {
        ...frisch.seasonState,
        matchdayResults: [{ seasonId: frisch.seasonState.seasonId, matchdayId: frisch.season.matchdayIds[0] }],
      },
    } as unknown as GameState;
    const gs = stempleArenaStart(laufend);
    expect(arenaStartFuer(gs, frisch.season.matchdayIds[1])).toBe("alt");
    const s = neuerArenaStand(gs, "M-M");
    expect(s.plaetze.steh + s.plaetze.sitz + s.plaetze.loge).toBeLessThanOrEqual(7500);
  });

  it("ohne Stempel, Spieltag schon gebucht (Spielstand von vor der Regel): Formel", () => {
    const frisch = stempleArenaBeimAnlegen(createFreshSeasonOneGameState());
    const gs = {
      ...frisch,
      seasonState: {
        ...frisch.seasonState,
        matchdayResults: [{ seasonId: frisch.seasonState.seasonId, matchdayId: frisch.season.matchdayIds[0] }],
      },
    } as unknown as GameState;
    const s = neuerArenaStand(gs, "M-M");
    expect(s.plaetze.steh + s.plaetze.sitz + s.plaetze.loge).toBeLessThanOrEqual(7500);
  });
});
