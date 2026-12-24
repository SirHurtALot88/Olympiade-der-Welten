import { afterEach, beforeEach, describe, expect, it } from "vitest";
import teams from "@/data/source/teams.json";
import { LIGA_40_TABELLE } from "@/lib/season/liga-format";
import { ARENA_START_TABELLE, arenaStartAusTabelle, arenaStartEintragFuer } from "@/lib/arena/arena-start-tabelle";
import { neuerArenaStand } from "@/lib/arena/arena-stand";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleArenaSpreizungNeuesSpiel } from "@/lib/resolve/arena-spreizung";
import { arenaStartFuer, stempleArenaStart } from "@/lib/resolve/arena-start";
import { ARENA_MASSSTAB_WEIT, ausbauVorschau, dauerkartenBasis, dauerkartenPlaetze, obergrenze, rechneHeimspiel } from "@/lib/arena/arena-modell";
import { ARENA_BEREICHE } from "@/lib/arena/arena-typen";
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

describe("arena-spreizung: Werte vom 24.12. (Spalte `weit`, Massstab 2,5)", () => {
  const eintrag = (teamId: string) => arenaStartEintragFuer(teamId)!;
  const weit = (teamId: string) => eintrag(teamId).weit;
  const M = ARENA_MASSSTAB_WEIT;
  const tickets = (e: { steh: number; sitz: number; loge: number; fanbasis: number }, l1: boolean, massstab = 1) =>
    rechneHeimspiel({ plaetze: { steh: e.steh, sitz: e.sitz, loge: e.loge }, fanbasis: e.fanbasis, stimmung: 50, liga1: l1, sponsorStufe: 0.5, tabellenAnteil: 0.5, massstab }).tickets * 10;

  it("Groesse: Spitze rund 40.000, kleinster Klub 5.000 bis 6.000, alles unter den Obergrenzen", () => {
    const alle = ARENA_START_TABELLE.map((e) => plaetze(e.weit));
    expect(Math.max(...alle)).toBeGreaterThanOrEqual(38000);
    expect(Math.max(...alle)).toBeLessThanOrEqual(45000);
    expect(Math.min(...alle)).toBeGreaterThanOrEqual(5000);
    expect(Math.min(...alle)).toBeLessThanOrEqual(6000);
    for (const e of ARENA_START_TABELLE) for (const b of ARENA_BEREICHE) expect(e.weit[b], `${e.teamId} ${b}`).toBeLessThanOrEqual(obergrenze(M)[b]);
  });

  it("das Ticketgeld je Liga bleibt wie vor der Skalierung (hoechstens 1 % daneben)", () => {
    for (const [liga, l1] of [[liga1, true], [liga2, false]] as const) {
      const alt = liga.reduce((s, e) => s + tickets(e, l1), 0);
      const neu = liga.reduce((s, e) => s + tickets(e.weit, l1, M), 0);
      expect(Math.abs(neu / alt - 1), `Liga ${l1 ? 1 : 2}: ${alt.toFixed(1)} -> ${neu.toFixed(1)}`).toBeLessThanOrEqual(0.01);
    }
  });

  it("der Massstab allein aendert kein Geld: gleiche Arena mal 2,5 bringt dieselben Tickets", () => {
    for (const e of ARENA_START_TABELLE) {
      const mal = { steh: e.steh * M, sitz: e.sitz * M, loge: e.loge * M, fanbasis: e.fanbasis * M };
      expect(tickets(mal, e.liga === 1, M)).toBeCloseTo(tickets(e, e.liga === 1), 8);
    }
  });

  it("Dauerkarten: nie mehr, als Fans kommen wollen; laufende Spiele (Massstab 1) wie bisher", () => {
    for (const e of ARENA_START_TABELLE) {
      const stand = { plaetze: { steh: e.weit.steh, sitz: e.weit.sitz, loge: e.weit.loge }, fanbasis: e.weit.fanbasis, stimmung: 50, massstab: M };
      const basis = dauerkartenBasis(stand)!;
      const d = dauerkartenPlaetze(stand.plaetze, "viel", basis);
      for (const b of ARENA_BEREICHE) expect(d[b], `${e.teamId} ${b}`).toBeLessThanOrEqual(Math.round(basis[b]));
      expect(dauerkartenBasis({ ...stand, massstab: 1 }), e.teamId).toBeUndefined();
    }
    const ht = weit("H-T");
    const plaetzeHt = { steh: ht.steh, sitz: ht.sitz, loge: ht.loge };
    const d = dauerkartenPlaetze(plaetzeHt, "viel", dauerkartenBasis({ plaetze: plaetzeHt, fanbasis: ht.fanbasis, stimmung: 50, massstab: M }));
    expect(d.steh + d.sitz).toBeLessThanOrEqual(ht.fanbasis);
  });

  it("keine Klone: je Liga keine zwei gleichen Fanbasen, hoechstens zwei gleiche Stadiongroessen", () => {
    for (const liga of [liga1, liga2]) {
      expect(new Set(liga.map((e) => e.weit.fanbasis)).size).toBe(liga.length);
      for (const e of liga) expect(liga.filter((x) => plaetze(x.weit) === plaetze(e.weit)).length, e.teamId).toBeLessThanOrEqual(2);
    }
  });

  it("Chris' Geschichte: Mavericks groesster Klub, Zero Heroes darunter, Black Panthers kleine Elite, H-T grosses Haus ohne Volk, Royal Court Logen", () => {
    const max = (f: (e: (typeof ARENA_START_TABELLE)[number]) => number) => Math.max(...ARENA_START_TABELLE.map(f));
    expect(plaetze(weit("M-M"))).toBe(max((e) => plaetze(e.weit)));
    expect(weit("M-M").fanbasis).toBe(max((e) => e.weit.fanbasis));
    expect(plaetze(weit("Z-H"))).toBeLessThan(plaetze(weit("M-M")));
    expect(weit("Z-H").fanbasis).toBeLessThan(weit("M-M").fanbasis / 2);
    const groessenLiga1 = liga1.map((e) => plaetze(e.weit)).sort((a, b) => b - a);
    expect(plaetze(weit("B-P"))).toBeLessThan(groessenLiga1[9]!);
    expect(weit("B-P").fanbasis).toBeGreaterThan(plaetze(weit("B-P")));
    expect(plaetze(weit("H-T"))).toBeGreaterThanOrEqual(30000);
    expect(weit("H-T").fanbasis).toBeLessThan(plaetze(weit("H-T")) / 5);
    expect(weit("R-C").loge / plaetze(weit("R-C"))).toBeCloseTo(0.05, 2);
  });

  it("volles Haus ist gewollt: mehr Fans als Plaetze, und ein Schritt Sitzplaetze zahlt sich dort in hoechstens vier Saisons aus", () => {
    for (const id of ["P-I", "M-S", "D-P"]) {
      const w = weit(id);
      expect(w.fanbasis, id).toBeGreaterThan(plaetze(w));
      const v = ausbauVorschau({ plaetze: { steh: w.steh, sitz: w.sitz, loge: w.loge }, schritte: { sitz: 1 }, fanbasis: w.fanbasis, stimmung: 50, liga1: false, sponsorStufe: 0.5, tabellenAnteil: 0.5, massstab: M });
      expect(v.nettoErwartet, id).toBeGreaterThan(0.5);
      expect(v.bezahltErwartet!, id).toBeLessThanOrEqual(4);
    }
  });

  it("neues Spiel mit Spreizung: Arena-Stand aus `weit` mit Massstab; ohne Stempel nicht; OLY_ARENA_START=alt: Formel mal Massstab", () => {
    const basis = stempleArenaStart(stempleArenaBeimAnlegen(createFreshSeasonOneGameState()));
    const ohne = { ...basis, seasonState: { ...basis.seasonState, arenaSpreizung: null } };
    const mit = stempleArenaSpreizungNeuesSpiel(ohne);
    const stand = neuerArenaStand(mit, "M-M");
    expect(stand.massstab).toBe(M);
    expect(stand.fanbasis).toBe(weit("M-M").fanbasis);
    expect(stand.plaetze).toEqual({ steh: weit("M-M").steh, sitz: weit("M-M").sitz, loge: weit("M-M").loge });
    expect(neuerArenaStand(ohne, "M-M").massstab).toBeUndefined();
    expect(neuerArenaStand(ohne, "M-M").fanbasis).toBe(7400);
    const alt = process.env.OLY_ARENA_START;
    process.env.OLY_ARENA_START = "alt";
    try {
      const nurFormel = stempleArenaStart({ ...ohne, seasonState: { ...ohne.seasonState, arenaStart: null } });
      const klein = neuerArenaStand(nurFormel, "M-M");
      const gross = neuerArenaStand(stempleArenaSpreizungNeuesSpiel(nurFormel), "M-M");
      expect(gross.fanbasis).toBe(Math.round(klein.fanbasis * M));
      expect(plaetze(gross.plaetze)).toBe(plaetze(klein.plaetze) * M);
    } finally {
      if (alt === undefined) delete process.env.OLY_ARENA_START;
      else process.env.OLY_ARENA_START = alt;
    }
  });
});
