/**
 * Die Assistentin denkt mit (27.12.): sie warnt vorausschauend, „So machen“ ändert nur die eine Sache, „Lass mal“ ruht für die
 * Woche, Anfragen unter der eigenen Grenze erkennt sie, ohne Anlass schweigt sie.
 */
import { beforeAll, describe, expect, it } from "vitest";

import { loeschePausenMarken, pausenMarkenFuer, sollPausieren } from "@/lib/assistent/pausen-marke";
import { beantworteHinweis, grosserHinweis, quittung, sortierteAnfragen, unterDerGrenze } from "@/lib/assistent/vorausschau";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

let ruhig: GameState;
let teamId = "";
let kader: string[] = [];
let heute = "";
let naechste = "";

beforeAll(() => {
  resetDatabaseForTests();
  const persistence = createPersistenceService();
  const saveId = persistence.createFreshSeasonOneSave({ name: "Vorausschau" }).saveId;
  const gs = persistence.getSaveById(saveId)!.gameState;
  teamId = gs.teams[0]!.teamId;
  const vergeben = new Set(gs.rosters.map((r) => r.playerId));
  kader = gs.players.filter((p) => !vergeben.has(p.id)).slice(0, 14).map((p) => p.id);
  heute = gs.matchdayState.matchdayId;
  naechste = gs.season.matchdayIds[gs.season.matchdayIds.indexOf(heute) + 1]!;
  const bald = getSeasonDisciplineScheduleEntry(gs, naechste)!.discipline1!.disciplineId;
  const rosters = [
    ...gs.rosters,
    ...kader.map((playerId, i) => ({ id: `v-r${i}`, teamId, playerId, contractLength: 2, salary: 1, upkeep: 1, purchasePrice: 5, currentValue: 5, joinedSeasonId: gs.season.id }) as RosterEntry),
  ];
  // Der erste Spieler ist in der ersten Disziplin der nächsten Woche klar der Beste, heute aber sicher nicht (sonst bliebe er drin).
  // 500 statt 99: freie Spieler haben teils selbst 99 und mehr, dann wäre er in manchen Spielständen nicht der Beste.
  const plan = getSeasonDisciplineScheduleEntry(gs, heute)!;
  const heutige = [plan.discipline1?.disciplineId, plan.discipline2?.disciplineId].filter(Boolean) as string[];
  const players = gs.players.map((p) =>
    kader.includes(p.id) ? { ...p, fatigue: 10, disciplineRatings: { ...p.disciplineRatings, ...(p.id === kader[0] ? { [bald]: 500 } : {}), ...(p.id === kader[1] ? Object.fromEntries(heutige.map((d) => [d, 100])) : {}), ...(p.id === kader[0] ? Object.fromEntries(heutige.map((d) => [d, 1])) : {}) } } : p,
  );
  const g = stempleSaisonKalenderNeuesSpiel({ ...gs, rosters, players, seasonState: { ...gs.seasonState, saisonKalender: null } });
  const eigen = { ...(g.seasonState.teamControlSettings ?? {}) };
  eigen[teamId] = { ...(eigen[teamId] as object), teamId, controlMode: "manual" } as (typeof eigen)[string];
  // Preseason ist hier egal: die Spieltage voraus liest sie aus jeder Woche.
  ruhig = { ...g, seasonState: { ...g.seasonState, teamControlSettings: eigen, schedule: [] } };
});

const muede = () => ({ ...ruhig, players: ruhig.players.map((p) => (p.id === kader[0] ? { ...p, fatigue: 71 } : p)) });

describe("Assistentin denkt mit", () => {
  it("schweigt, wenn alle frisch und fit sind", () => {
    expect(grosserHinweis(ruhig, teamId)).toBeNull();
  });

  it("rät, den müden Besten heute draußen zu lassen, und „So machen“ ändert nur das", () => {
    const g = muede();
    const h = grosserHinweis(g, teamId)!;
    expect(h.aktion).toEqual({ art: "pausieren", playerId: kader[0], matchdayId: heute });
    const entries = [kader[0]!, kader[1]!].map((playerId, slotIndex) => ({ disciplineId: "x", disciplineSide: "d1" as const, slotIndex, playerId, activePlayerId: null }));
    const mitListe = { ...g, seasonState: { ...g.seasonState, lineupDrafts: [{ lineupId: "l", saveId: "s", seasonId: g.season.id, matchdayId: heute, teamId, status: "draft" as const, createdAt: "", updatedAt: "", entries }] } };
    const danach = beantworteHinweis(mitListe, teamId, grosserHinweis(mitListe, teamId)!.schluessel, "so_machen")!;
    expect(sollPausieren(danach, teamId, kader[0]!, heute)).toBe(true);
    expect(sollPausieren(danach, teamId, kader[0]!, naechste)).toBe(false);
    expect(danach.seasonState.lineupDrafts![0]!.entries.map((e) => e.playerId)).toEqual([kader[1]]);
    expect(danach.players).toBe(mitListe.players);
    expect(grosserHinweis(danach, teamId)).toBeNull();
    // „Doch nicht“ stellt alles wieder her.
    const zurueck = beantworteHinweis(danach, teamId, quittung(danach, teamId)!.zurueck!, "doch_nicht")!;
    expect(pausenMarkenFuer(zurueck, teamId, heute)).toEqual([]);
    expect(zurueck.seasonState.lineupDrafts![0]!.entries.map((e) => e.playerId).sort()).toEqual([kader[0], kader[1]].sort());
    expect(grosserHinweis(zurueck, teamId)).not.toBeNull();
    // Von Hand aufgestellt: die Marke ist weg.
    expect(pausenMarkenFuer(loeschePausenMarken(danach, teamId, heute, [kader[0]!]), teamId, heute)).toEqual([]);
  });

  it("„Lass mal“ setzt keine Marke und fragt in dieser Woche nicht erneut", () => {
    const g = muede();
    const danach = beantworteHinweis(g, teamId, grosserHinweis(g, teamId)!.schluessel, "lass_mal")!;
    expect(pausenMarkenFuer(danach, teamId, heute)).toEqual([]);
    expect(grosserHinweis(danach, teamId)).toBeNull();
    expect(beantworteHinweis(danach, teamId, "gibtsnicht", "so_machen")).toBeNull();
  });

  it("meldet zu wenige fitte Spieler auch dann, wenn schon etwas abgetan wurde", () => {
    const g = muede();
    const danach = beantworteHinweis(g, teamId, grosserHinweis(g, teamId)!.schluessel, "lass_mal")!;
    const krank = {
      ...danach,
      seasonState: { ...danach.seasonState, playerAvailabilityState: kader.slice(1, 12).map((playerId) => ({ playerId, teamId, injuryStatus: "injured", injuryUntilMatchday: naechste }) as never) },
    };
    expect(grosserHinweis(krank, teamId)).toMatchObject({ brennt: true, aktion: { art: "markt" } });
  });

  it("kennt die eigene Grenze für Anfragen und fasst gelistete Spieler nicht an", () => {
    const mw = getPlayerDisplayMarketValue(ruhig.players.find((p) => p.id === kader[0]))!;
    const angebot = { id: "a1", seasonId: ruhig.season.id, verkaeuferTeamId: teamId, kaeuferTeamId: ruhig.teams[1]!.teamId, playerId: kader[0]!, betrag: mw * 0.5, status: "offen", runde: 1 } as never;
    const g = { ...ruhig, seasonState: { ...ruhig.seasonState, angebote: [angebot] } };
    expect(mw).toBeGreaterThan(0);
    expect(unterDerGrenze(g, teamId, "a1", 80)).toBe(true);
    expect(unterDerGrenze(g, teamId, "a1", 40)).toBe(false);
    expect(unterDerGrenze(g, teamId, "a1", 0)).toBe(false);
  });

  it("nennt denselben Marktwert wie die Seiten, nicht die Abschrift am Spieler", () => {
    const players = ruhig.players.map((p) => (p.id === kader[0] ? { ...p, marketValue: 28.8, marktwertAnzeige: { von: 25.7, bis: 25.7 } } : p));
    const angebot = { id: "a2", seasonId: ruhig.season.id, verkaeuferTeamId: teamId, kaeuferTeamId: ruhig.teams[1]!.teamId, playerId: kader[0]!, betrag: 21, status: "offen", runde: 1 } as never;
    const g = { ...ruhig, players, seasonState: { ...ruhig.seasonState, angebote: [angebot] } };
    expect(sortierteAnfragen(g as never, teamId).ernste[0]!.marktwert).toBe(25.7);
    // 21 liegt über 80 % von 25,7, aber unter 80 % von 28,8: es zählt die gezeigte Zahl.
    expect(unterDerGrenze(g, teamId, "a2", 80)).toBe(false);
  });

  it("zählt Angebote aus dem Ausland mit", () => {
    const klub = { id: "a3", seasonId: ruhig.season.id, verkaeuferTeamId: teamId, kaeuferTeamId: ruhig.teams[1]!.teamId, playerId: kader[0]!, betrag: 3, status: "offen", runde: 1 } as never;
    const fern = (id: string, status: string) => ({ id, seasonId: ruhig.season.id, teamId, playerId: kader[1]!, kaeuferName: "Pensive Poets", betrag: 17.9, mw: 9, status }) as never;
    const g = { ...ruhig, seasonState: { ...ruhig.seasonState, angebote: [klub], auslandsAngebotListe: [fern("x1", "offen"), fern("x2", "offen"), fern("x3", "abgelehnt")] } };
    const anfragen = sortierteAnfragen(g, teamId);
    expect(anfragen.gesamt).toBe(3);
    expect(anfragen.ernste.some((z) => z.ausland && z.klub === "Pensive Poets")).toBe(true);
  });
});
