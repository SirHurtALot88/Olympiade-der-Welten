import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import {
  fuehreScoutAuftraegeAus,
  legeScoutAuftragAn,
  scoutAuftragPlaetze,
  scoutAuftragStand,
  scoutChefscoutPlaetze,
  scoutTruppAktivFuer,
  scoutTruppVerteilung,
  setzeScoutAuftragScouts,
} from "@/lib/scouting/scout-auftraege";
import { baueScoutAuftraegeAnsicht } from "@/lib/scouting/scout-auftraege-ansicht";
import {
  SCOUT_AUFTRAEGE_MAX,
  SCOUT_TRUPP_GEBUEHR_JE_SCOUT,
  SCOUT_TRUPP_GRATIS,
  scoutTruppGebuehr,
  scoutTruppGroesse,
} from "@/lib/scouting/scout-auftrag-tabelle";

const TEAM = "M-M";
const DISZ = "disc-a";

function spieler(nr: number): Player {
  return {
    id: `p-${nr}`,
    name: `Spieler ${nr}`,
    rating: 30 + nr,
    marketValue: 10 + nr,
    salaryDemand: 2 + (nr % 5),
    className: nr % 2 === 0 ? "Krieger" : "Magier",
    race: "Mensch",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: { [DISZ]: 30 + nr, "disc-b": 30 },
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
  } as Player;
}

type Optionen = { buero?: number; cash?: number; trupp?: boolean | "alt" };

function spielstand(optionen: Optionen = {}): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "S1", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3", "md-4"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      teamFacilities: { [TEAM]: { facilities: { scouting_office: { level: optionen.buero ?? 0, enabled: true } } } },
      scoutAuftragRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      scoutTempo: { seasonId: "season-1", wechsel: [{ ab: null, format: "schnell" }] },
      ...(optionen.trupp === false ? {} : { scoutTrupp: { seasonId: "season-1", wechsel: [{ ab: null, format: optionen.trupp === "alt" ? "alt" : "neu" }] } }),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: optionen.cash ?? 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 }],
    teamIdentities: [],
    players: Array.from({ length: 200 }, (_, i) => spieler(i + 1)),
    rosters: [{ teamId: TEAM, playerId: "p-1" }],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: [],
  } as unknown as GameState;
}

function lege(gs: GameState, n: number): { gs: GameState; ids: string[] } {
  const ids: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const r = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "achse", achse: "pow", ab: 40 + i } });
    if (!r.ok) throw new Error(r.fehler);
    gs = r.gameState;
    ids.push(r.auftragId);
  }
  return { gs, ids };
}

const tag = (gs: GameState, nr: number) => fuehreScoutAuftraegeAus(gs, { matchdayId: `md-${nr}`, jetzt: "2026-12-19T00:00:00.000Z" });
const gesichtet = (gs: GameState, id: string) => scoutAuftragStand(gs, TEAM).auftraege.find((a) => a.id === id)!.gesichtet.length;

describe("Scout-Trupp: Zahlen", () => {
  it("Trupp 5/7/9/11/13/15, nur Scouts über 5 kosten", () => {
    expect([0, 1, 2, 3, 4, 5].map(scoutTruppGroesse)).toEqual([5, 7, 9, 11, 13, 15]);
    expect(scoutTruppGebuehr(5)).toBe(0);
    expect(scoutTruppGebuehr(7)).toBe(Math.round(2 * SCOUT_TRUPP_GEBUEHR_JE_SCOUT * 1000) / 1000);
    expect(scoutTruppGebuehr(15)).toBe(Math.round((15 - SCOUT_TRUPP_GRATIS) * SCOUT_TRUPP_GEBUEHR_JE_SCOUT * 1000) / 1000);
  });
});

describe("Scout-Trupp: Stempel und Rückweg", () => {
  it("ohne Stempel oder mit „alt“ gelten Plätze und Tempo der Office-Stufe wie vorher", () => {
    for (const trupp of [false, "alt"] as const) {
      const gs = spielstand({ buero: 0, trupp });
      expect(scoutTruppAktivFuer(gs)).toBe(false);
      expect(scoutAuftragPlaetze(gs, TEAM)).toBe(1);
      const { gs: mit, ids } = lege(gs, 1);
      expect(gesichtet(tag(mit, 1), ids[0]!)).toBe(4);
    }
  });

  it("mit Stempel sind es 5 Plätze, egal welche Stufe", () => {
    for (const buero of [0, 3]) {
      const gs = spielstand({ buero });
      expect(scoutTruppAktivFuer(gs)).toBe(true);
      expect(scoutAuftragPlaetze(gs, TEAM)).toBe(SCOUT_AUFTRAEGE_MAX);
    }
  });
});

describe("Scout-Trupp: Verteilung und Sichtungen", () => {
  it("Standardzuteilung = altes Tempo in Scouts (Stufe 0: Tempo 4, also 2 Scouts je Auftrag); der Rest bekommt, was übrig ist", () => {
    const { gs, ids } = lege(spielstand({ buero: 0 }), 3);
    const v = scoutTruppVerteilung(gs, TEAM);
    expect(v.trupp).toBe(5);
    expect(ids.map((id) => v.jeAuftrag[id])).toEqual([2, 2, 1]);
    expect(v.frei).toBe(0);
    const nachTag = tag(gs, 1);
    // 2 Sichtungen je Scout
    expect(ids.map((id) => gesichtet(nachTag, id))).toEqual([4, 4, 2]);
  });

  it("gesetzte Scouts gelten zuerst, 0 Scouts = der Auftrag sichtet nichts", () => {
    let { gs, ids } = lege(spielstand({ buero: 1 }), 2);
    const a = setzeScoutAuftragScouts(gs, TEAM, ids[1]!, 5);
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    gs = a.gameState;
    const v = scoutTruppVerteilung(gs, TEAM);
    expect(v.jeAuftrag[ids[1]!]).toBe(5);
    expect(v.jeAuftrag[ids[0]!]).toBe(2);
    const b = setzeScoutAuftragScouts(gs, TEAM, ids[0]!, 0);
    if (!b.ok) throw new Error(b.fehler);
    const nachTag = tag(b.gameState, 1);
    expect(gesichtet(nachTag, ids[0]!)).toBe(0);
    expect(gesichtet(nachTag, ids[1]!)).toBe(10);
  });

  it("mehr Scouts setzen als der Trupp hat, geht nicht", () => {
    const { gs, ids } = lege(spielstand({ buero: 0 }), 2);
    expect(setzeScoutAuftragScouts(gs, TEAM, ids[0]!, 6)).toEqual({ ok: false, fehler: "zu_viele_scouts" });
    const erst = setzeScoutAuftragScouts(gs, TEAM, ids[0]!, 4);
    if (!erst.ok) throw new Error(erst.fehler);
    expect(setzeScoutAuftragScouts(erst.gameState, TEAM, ids[1]!, 2)).toEqual({ ok: false, fehler: "zu_viele_scouts" });
    expect(setzeScoutAuftragScouts(gs, TEAM, "gibt-es-nicht", 1)).toEqual({ ok: false, fehler: "unbekannter_auftrag" });
    expect(setzeScoutAuftragScouts(spielstand({ trupp: false }), TEAM, "x", 1)).toEqual({ ok: false, fehler: "regel_aus" });
  });

  it("Chefscout füllt nur so viele Aufträge, wie der Trupp mit Standardzuteilung versorgt", () => {
    expect(scoutChefscoutPlaetze(spielstand({ buero: 0 }), TEAM)).toBe(3);
    expect(scoutChefscoutPlaetze(spielstand({ buero: 5 }), TEAM)).toBe(3);
    expect(scoutChefscoutPlaetze(spielstand({ buero: 0, trupp: false }), TEAM)).toBe(1);
  });
});

describe("Scout-Trupp: Gebühr", () => {
  it("Stufe 0 kostet nichts, Stufe 2 (9 Scouts) kostet 4 Scouts über der Grenze, mit Rundungsrest", () => {
    const { gs: g0 } = lege(spielstand({ buero: 0, cash: 10 }), 1);
    expect(tag(g0, 1).teams[0]!.cash).toBe(10);

    const { gs: g2 } = lege(spielstand({ buero: 5, cash: 10 }), 1);
    let gs = g2;
    let gebucht = 0;
    for (let nr = 1; nr <= 4; nr += 1) {
      const vorher = gs.teams[0]!.cash;
      gs = tag(gs, nr);
      gebucht += Math.round((vorher - gs.teams[0]!.cash) * 100) / 100;
    }
    // 10 Scouts über der Grenze: 0,2 C je Spieltag, vier Spieltage = 0,8 C
    expect(Math.round(gebucht * 10) / 10).toBe(0.8);
  });

  it("reicht die Kasse nicht, arbeiten nur die gratis Scouts und es wird nichts abgebucht", () => {
    const { gs, ids } = lege(spielstand({ buero: 5, cash: 0 }), 3);
    const nachTag = tag(gs, 1);
    expect(nachTag.teams[0]!.cash).toBe(0);
    // 5 gratis Scouts, Standard 5 je Auftrag: nur der erste sichtet (10), die anderen ruhen
    expect(ids.map((id) => gesichtet(nachTag, id))).toEqual([10, 0, 0]);
  });
});

describe("Scout-Trupp: Ansicht (gezeigt = gebucht)", () => {
  it("zeigt Trupp, Scouts je Karte und die Trupp-Gebühr", () => {
    const { gs, ids } = lege(spielstand({ buero: 2, cash: 10 }), 2);
    const m = baueScoutAuftraegeAnsicht(gs, TEAM);
    expect(m.trupp).toMatchObject({ aktiv: true, groesse: 9, eingesetzt: 6, frei: 3, gratisBis: 5, naechsteGroesse: 11 });
    expect(m.plaetze).toBe(5);
    expect(m.gebuehrHeute).toBe(scoutTruppGebuehr(9));
    expect(m.karten.map((k) => [k.id, k.scouts, k.tempo, k.gratis])).toEqual(ids.map((id) => [id, 3, 6, true]));
    const alt = baueScoutAuftraegeAnsicht(spielstand({ buero: 2, trupp: "alt" }), TEAM);
    expect(alt.trupp.aktiv).toBe(false);
    expect(alt.plaetze).toBe(2);
  });
});
