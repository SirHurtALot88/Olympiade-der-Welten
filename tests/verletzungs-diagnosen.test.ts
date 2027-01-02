/**
 * V3: benannte Verletzungen. Liste (Spannen je Schwere, Abdeckung jeder Dauer, Markierungen), Buchung (Name am Ereignis) und Anzeige (eine Quelle für Name, Ursache, Restdauer;
 * eine reine Einsatzverletzung wird nirgends als „× 50 %“ gezeigt).
 */
import { spanneText } from "@/lib/verletzung/verletzungs-spanne";
import { describe, expect, it } from "vitest";
import type { GameState, LineupDraft, Player, RosterEntry, SeasonDisciplineScheduleEntry, Team } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday, ermittleArenaVerletzungsstand, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { buildAusfallPflichtMeldungen } from "@/lib/foundation/inbox-ausfall-pflicht";
import { LEIDEN } from "@/lib/leiden/leiden-anzeige";
import { ART_MISCHUNG, ARTEN, type VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { AUSDAUER_DIAGNOSEN, AUSDAUER_DIAGNOSEN_ESSEN, AUSDAUER_DIAGNOSEN_GEIST, DIAGNOSEN, zieheDiagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import { halbiertAmSpieltag, verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { SCHWERE, SCHWEREN } from "@/lib/verletzung/verletzungs-tabelle";

const ARTEN_LISTE = Object.keys(ARTEN) as VerletzungsArt[];
const LEIDEN_IDS = new Set(LEIDEN.map((l) => l.id));

describe("Liste der Verletzungen", () => {
  it("jede Art hat je Schwere Namen, deren Spanne in der Schwere liegt", () => {
    for (const art of ARTEN_LISTE) {
      for (const schwere of SCHWEREN) {
        const liste = DIAGNOSEN[art][schwere];
        expect(liste.length, `${art}/${schwere}`).toBeGreaterThanOrEqual(4);
        for (const e of liste) {
          expect(e.von, e.name).toBeGreaterThanOrEqual(SCHWERE[schwere].dauerMin);
          expect(e.bis, e.name).toBeLessThanOrEqual(SCHWERE[schwere].dauerMax);
          expect(e.von, e.name).toBeLessThanOrEqual(e.bis);
        }
      }
    }
  });

  it("jede Dauer jeder Disziplin hat mindestens zwei passende Namen", () => {
    for (const [disziplinId, mischung] of Object.entries(ART_MISCHUNG)) {
      for (const [art] of mischung) {
        for (const schwere of SCHWEREN) {
          for (let dauer = SCHWERE[schwere].dauerMin; dauer <= SCHWERE[schwere].dauerMax; dauer += 1) {
            const passend = DIAGNOSEN[art][schwere].filter((e) => dauer >= e.von && dauer <= e.bis && (!e.nur || e.nur.includes(disziplinId)));
            expect(passend.length, `${disziplinId}/${art}/${schwere}/${dauer}`).toBeGreaterThanOrEqual(2);
            for (const u of [0, 0.5, 0.999]) {
              expect(passend.map((e) => e.name)).toContain(zieheDiagnose({ art, schwere, dauer, disziplinId }, u).name);
            }
          }
        }
      }
    }
  });

  it("Kreuzbandriss ist nie leicht, Namen sind eindeutig und Leiden-Marken gibt es wirklich", () => {
    const alle = [...Object.values(DIAGNOSEN).flatMap((je) => Object.values(je).flat()), ...AUSDAUER_DIAGNOSEN, ...AUSDAUER_DIAGNOSEN_GEIST, ...AUSDAUER_DIAGNOSEN_ESSEN];
    expect(new Set(alle.map((e) => e.name)).size).toBe(alle.length);
    expect(Object.values(DIAGNOSEN).flatMap((je) => je.sehr_schwer).map((e) => e.name)).toContain("Kreuzbandriss");
    for (const e of alle) for (const id of e.leiden ?? []) expect(LEIDEN_IDS.has(id), `${e.name}: ${id}`).toBe(true);
    expect(alle.some((e) => e.chronisch)).toBe(true);
  });
});

const TEAMS = 24;
const SPIELER_JE_TEAM = 12;
const SPIELTAGE = 10;
const ENV = ["OLY_VERLETZUNG_FOLGEN", "NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spieler(id: string, health: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: 20,
    className: "Hero",
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 60, spe: 60, men: 60, soc: 60 },
    fatigue: 0,
    form: 50,
    potential: 50,
    attributeSheetStats: { health },
  } as unknown as Player;
}

function plan(): SeasonDisciplineScheduleEntry[] {
  // Jeder Spieltag: D1 Football (hohe Gefahr), D2 Zeitfahren (mittlere Gefahr).
  return Array.from({ length: SPIELTAGE }, (_, i) => ({
    seasonId: "season-1",
    matchdayId: `md-${i + 1}`,
    matchdayIndex: i + 1,
    matchdayLabel: `Spieltag ${i + 1}`,
    discipline1: { disciplineId: "football", displayName: "Football", order: 1, playerCount: 6, category: "team", legacyScorePlayerCount: 6 },
    discipline2: { disciplineId: "time-trial", displayName: "Zeitfahren", order: 2, playerCount: 6, category: "bahn", legacyScorePlayerCount: 6 },
    sourceStatus: "discipline_schedule_rule",
    sourceNote: null,
  })) as unknown as SeasonDisciplineScheduleEntry[];
}

function liga(stempel: "neu" | null, gesundheit = 50): GameState {
  const teams: Team[] = [];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  for (let t = 0; t < TEAMS; t += 1) {
    const teamId = `T-${t}`;
    teams.push({ teamId, shortCode: teamId, name: teamId, budget: 50, cash: 50, identityId: `I-${t}`, humanControlled: false, rosterLimit: 20, rosterMinTarget: 4, rosterOptTarget: 10 } as unknown as Team);
    for (let p = 0; p < SPIELER_JE_TEAM; p += 1) {
      const playerId = `p-${t}-${p}`;
      players.push(spieler(playerId, gesundheit));
      rosters.push({ id: `r-${t}-${p}`, teamId, playerId, contractLength: 2, salary: 5, upkeep: 5, joinedSeasonId: "season-1" } as unknown as RosterEntry);
    }
  }
  return {
    gamePhase: "matchday",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: Array.from({ length: SPIELTAGE }, (_, i) => `md-${i + 1}`) },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      disciplineSchedule: plan(),
      lineupDrafts: [],
      injuryEvents: [],
      playerAvailabilityState: [],
      ...(stempel ? { verletzungsFolgen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
    matchdayState: { matchdayId: "md-1", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [],
    players,
    disciplines: [{ id: "football", name: "Football" }, { id: "time-trial", name: "Zeitfahren" }],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
  } as unknown as GameState;
}

/** Alle verfuegbaren Spieler jedes Teams laufen, die ersten sechs in D1, die uebrigen in D2 (Hoechstzahl 6 je Seite). */
function aufstellung(gameState: GameState, matchdayId: string, saveId: string): LineupDraft[] {
  return gameState.teams.map((team) => {
    const frei = gameState.rosters
      .filter((r) => r.teamId === team.teamId)
      .map((r) => r.playerId)
      .filter((playerId) => !getPlayerAvailabilityView(gameState, playerId, team.teamId, matchdayId).isUnavailable);
    const d1 = frei.slice(0, 6);
    const d2 = frei.slice(6, 12);
    return {
      lineupId: `lineup-${team.teamId}-${matchdayId}`,
      saveId,
      seasonId: "season-1",
      matchdayId,
      teamId: team.teamId,
      status: "submitted",
      entries: [
        ...d1.map((playerId, slotIndex) => ({ disciplineId: "football", disciplineSide: "d1" as const, slotIndex, playerId, activePlayerId: playerId })),
        ...d2.map((playerId, slotIndex) => ({ disciplineId: "time-trial", disciplineSide: "d2" as const, slotIndex, playerId, activePlayerId: playerId })),
      ],
      modifiers: { d1: { intensity: "normal" }, d2: { intensity: "normal" } },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    } as LineupDraft;
  });
}

/** Spielt Spieltage, bis ein Ereignis die Bedingung erfüllt; liefert Stand und Ereignis. */
function bisEreignis(passt: (e: ReturnType<typeof applyFatigueAndInjuryAfterMatchday>["injuryEvents"][number]) => boolean, saveId = "save-v3") {
  let gameState = liga("neu");
  for (let i = 1; i < SPIELTAGE; i += 1) {
    const matchdayId = `md-${i}`;
    gameState = { ...gameState, matchdayState: { ...gameState.matchdayState, matchdayId }, seasonState: { ...gameState.seasonState, lineupDrafts: aufstellung(gameState, matchdayId, saveId) } };
    const buchung = applyFatigueAndInjuryAfterMatchday({ gameState, saveId, seasonId: "season-1", matchdayId, matchdayResultId: `r-${i}`, timestamp: "2026-01-01T00:00:00.000Z" });
    gameState = { ...buchung.gameState, seasonState: { ...buchung.gameState.seasonState, matchdayResults: [{ id: `r-${i}`, saveId, seasonId: "season-1", matchdayId, status: "preview_applied" }] as never } };
    const event = buchung.injuryEvents.find((e) => e.result === "injured" && passt(e));
    if (event) return { gameState, event, matchdayId, saveId };
  }
  throw new Error("kein passendes Ereignis");
}

describe("Buchung und Anzeige", () => {
  it("jede gebuchte Verletzung trägt einen Namen, und die Anzeige liest genau diesen", () => {
    const { gameState, event } = bisEreignis((e) => (e.unavailableForMatchdays ?? 1) >= 2 && e.matchdayId <= "md-3");
    expect(event.diagnose).toBeTruthy();
    const angabe = verletzungsAngabeFuer(gameState, event.playerId);
    expect(angabe?.diagnose).toBe(event.diagnose);
    expect(angabe?.ursache).toBe("einsatz");
    expect(angabe?.ursacheText).toMatch(/^Einsatz: (Football|Zeitfahren)$/);
    // Die gebuchte Dauer steht nie da, nur eine Spanne, die sie enthält (kurze Verletzungen genau).
    const dauer = event.unavailableForMatchdays!;
    expect(angabe!.spanne!.min).toBeLessThanOrEqual(dauer);
    expect(angabe!.spanne!.max).toBeGreaterThanOrEqual(dauer);
    expect(angabe?.kurz).toBe(`${event.diagnose} · noch ${spanneText(angabe!.spanne!)}`);
  });

  it("die rote Meldung nennt Name, Schwere und Ursache", () => {
    const { gameState, event, saveId, matchdayId } = bisEreignis((e) => e.ursache === "einsatz");
    const team = { ...gameState.teams.find((t) => t.teamId === event.teamId)!, humanControlled: true };
    const meldungen = buildAusfallPflichtMeldungen({
      saveId,
      gameState: { ...gameState, matchdayState: { ...gameState.matchdayState, matchdayId } },
      team,
      roster: gameState.rosters.filter((r) => r.teamId === event.teamId),
      playerById: new Map(gameState.players.map((p) => [p.id, p])),
      controlMode: "manual",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const meldung = meldungen.find((m) => m.playerId === event.playerId)!;
    expect(meldung.title).toContain(event.diagnose!);
    expect(meldung.description).toContain(event.diagnose!);
    expect(meldung.targetParams.grund).toBe(event.diagnose);
  });

  it("eine reine Einsatzverletzung wird an ihrem Spieltag nicht halbiert, auch nicht in der Arena", () => {
    const { gameState, event, saveId, matchdayId } = bisEreignis((e) => e.ohneAbzug === true);
    expect(halbiertAmSpieltag(event)).toBe(false);
    const stand = ermittleArenaVerletzungsstand({ gameState, saveId, seasonId: "season-1", matchdayId });
    expect(stand.heuteVerletzt.has(`${event.teamId}::${event.playerId}`)).toBe(false);
  });

  it("ohne Stempel bleiben Ereignis und Anzeige wie bisher", () => {
    let gameState = liga(null);
    gameState = { ...gameState, seasonState: { ...gameState.seasonState, lineupDrafts: aufstellung(gameState, "md-1", "alt") } };
    const buchung = applyFatigueAndInjuryAfterMatchday({ gameState, saveId: "alt", seasonId: "season-1", matchdayId: "md-1", matchdayResultId: "r-1", timestamp: "2026-01-01T00:00:00.000Z" });
    for (const e of buchung.injuryEvents) {
      expect(e.diagnose).toBeUndefined();
      expect(e.ohneAbzug).toBeUndefined();
      expect(verletzungsAngabeFuer(buchung.gameState, e.playerId)).toBeNull();
    }
  });
});
