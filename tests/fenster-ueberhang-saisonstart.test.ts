/**
 * Saisonstart mit Kadern ueber 18 (01.01., Messlauf: "Saison beginnen" brach mit `preseason_preview_stale` ab). Der Fensterschluss raeumt die
 * KI-Kader vor dem Wechsel; der Token darf danach nicht noch einmal verglichen werden, und bei einer Sperre des Menschen wird nichts verkauft.
 */
import { describe, expect, it } from "vitest";

import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyPreSeasonNextSeasonSetup, buildPreSeasonNextSeasonSetupToken } from "@/lib/season/preseason-workflow-service";
import { advanceSeasonTransitionToWechselFenster } from "@/lib/season/season-transition-service";

const persistence = createPersistenceService();
const laden = (saveId: string) => persistence.getSaveById(saveId)!;
const ueberMax = (gs: GameState, teamId: string) => entwicklungsKaderVon(gs, teamId).ueberMax;

/** Saisonende mit offenem Fenster; danach haben der Menschen-Klub und ein KI-Klub 21 Spieler. */
async function standImFenster(kennung: string) {
  const save = persistence.createFreshSeasonOneSave({ saveId: `ueberhang-${kennung}`, name: kennung });
  const gs = save.gameState;
  const mensch = gs.teams[0]!.teamId;
  const ki = gs.teams[1]!.teamId;
  const an = { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" as const }] };
  persistence.saveSingleplayerState(save.saveId, {
    ...gs,
    gamePhase: "season_end_management",
    seasonState: {
      ...gs.seasonState,
      transferWechsel: an,
      transferImmer: an,
      fensterUeberhang: an,
      teamControlSettings: { ...gs.seasonState.teamControlSettings, [mensch]: { ...gs.seasonState.teamControlSettings?.[mensch], teamId: mensch, controlMode: "manual" } as never },
    },
  });
  const fenster = await advanceSeasonTransitionToWechselFenster(laden(save.saveId), persistence);
  expect(fenster.blockingReasons).toEqual([]);

  const offen = laden(save.saveId).gameState;
  const frei = offen.players.filter((p) => (p.marketValue ?? 0) > 0).sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0) || a.id.localeCompare(b.id));
  // Der frische Spielstand hat noch keinen Draft: beide Klubs bekommen 21 Spieler.
  const kader = [mensch, ki].flatMap((teamId) =>
    Array.from({ length: 21 }, () => {
      const spieler = frei.shift()!;
      return { id: `zusatz-${teamId}-${spieler.id}`, teamId, playerId: spieler.id, contractLength: 3, contractEndSeasonNumber: 4, salary: 1 };
    }),
  );
  persistence.saveSingleplayerState(save.saveId, { ...offen, rosters: kader as RosterEntry[] });
  expect(ueberMax(laden(save.saveId).gameState, ki)).toBeGreaterThan(0);
  expect(ueberMax(laden(save.saveId).gameState, mensch)).toBeGreaterThan(0);
  return { saveId: save.saveId, mensch, ki };
}

/** Alle Spieltage gebucht, mit Leistungen: das verlangt der Saisonwechsel fuer seinen Rueckblick. */
function mitRueckblick(saveId: string) {
  const gs = laden(saveId).gameState;
  const saison = gs.season.id;
  const md = gs.season.matchdayIds;
  const zeit = "2027-01-01T00:00:00.000Z";
  const [a, b] = gs.teams.map((t) => t.teamId) as [string, string];
  const eintrag = [a, b].map((id) => gs.rosters.find((r) => r.teamId === id)!);
  const je = <T,>(f: (matchdayId: string, i: number) => T) => md.map(f) as never;
  persistence.saveSingleplayerState(saveId, {
    ...gs,
    season: { ...gs.season, currentMatchday: md.length },
    seasonState: {
      ...gs.seasonState,
      standings: Object.fromEntries(gs.teams.map((t, i) => [t.teamId, { points: 40 - i, rank: i + 1 }])),
      standingsApplyLogs: je((m, i) => ({ id: `s${i}`, saveId, seasonId: saison, matchdayId: m, action: "apply", payload: { idempotencyKey: `s${i}`, totalTeams: gs.teams.length, appliedTeams: gs.teams.length, tieGroupsCount: 0, previewWarningsCount: 0 }, createdAt: zeit })),
      cashPrizeApplyLogs: je((m, i) => ({ id: `c${i}`, saveId, seasonId: saison, matchdayId: m, action: "apply", payload: { idempotencyKey: `c${i}`, totalTeams: gs.teams.length, appliedTeams: gs.teams.length, totalPrizeMoney: 10 }, createdAt: zeit })),
      matchdayResults: je((m, i) => ({ id: `r${i}`, saveId, seasonId: saison, matchdayId: m, status: "preview_applied", sourceVersion: "test", teamsTotal: 2, teamsReady: 2, teamsUnderfilled: 0, teamsMissingLineup: 0, teamsInvalidLineup: 0, teamsMissingScoreCoverage: 0, warningsCount: 0, createdAt: zeit, updatedAt: zeit })),
      disciplineResults: je((_m, i) => ({ id: `d${i}`, matchdayResultId: `r${i}`, teamId: i % 2 === 0 ? a : b, disciplineId: "tdm", disciplineSide: "d1", rank: (i % 2) + 1, baseScore: 20, totalScore: 24, readinessStatus: "ready", warnings: [], createdAt: zeit })),
      playerDisciplinePerformances: je((_m, i) => ({ id: `p${i}`, matchdayResultId: `r${i}`, teamId: i % 2 === 0 ? a : b, playerId: eintrag[i % 2]!.playerId, activePlayerId: eintrag[i % 2]!.id, disciplineId: "tdm", disciplineSide: "d1", slotIndex: 0, baseValue: 30, finalPlayerScore: 40, scoreContribution: 12, rankInTeam: 1, rankInDiscipline: i + 1, isTop10: true, isMvpCandidate: i === 0, storyWeight: null, createdAt: zeit })),
    },
  });
}

const klick = (saveId: string) => applyPreSeasonNextSeasonSetup(laden(saveId), buildPreSeasonNextSeasonSetupToken(laden(saveId)).confirmToken, persistence, { ohneVorschau: true });

describe("Saisonstart mit Kader-Ueberhang", () => {
  it("sperrt den Menschen ueber 18, ohne irgendetwas zu verkaufen; nach seinem Verkauf klappt der erste Klick", async () => {
    const s = await standImFenster("selbst");
    const vorher = laden(s.saveId).gameState;
    const gesperrt = await klick(s.saveId);
    expect(gesperrt.applied).toBe(false);
    expect(gesperrt.blockingReasons.join()).toContain(`kader_ueberhang:${s.mensch}`);
    expect(laden(s.saveId).gameState.rosters).toEqual(vorher.rosters);

    // Der Mensch bringt seinen Kader selbst herunter.
    let zuViel = ueberMax(vorher, s.mensch);
    persistence.saveSingleplayerState(s.saveId, { ...vorher, rosters: vorher.rosters.filter((r) => !(r.teamId === s.mensch && r.id.startsWith("zusatz-") && zuViel-- > 0)) });
    const kaderMensch = laden(s.saveId).gameState.rosters.filter((r) => r.teamId === s.mensch).map((r) => r.playerId).sort();
    const kiVorher = laden(s.saveId).gameState.rosters.filter((r) => r.teamId === s.ki).length;

    // Lehnt eine spaetere Pruefung ab (hier: Saison noch ohne Leistungen), sind auch die KI-Verkaeufe nicht gespeichert.
    const vorRueckblick = laden(s.saveId).gameState.rosters;
    const spaet = await klick(s.saveId);
    expect(spaet.applied).toBe(false);
    expect(laden(s.saveId).gameState.rosters).toEqual(vorRueckblick);

    mitRueckblick(s.saveId);
    const erg = await klick(s.saveId);
    expect(erg.blockingReasons).toEqual([]);
    expect(erg.applied).toBe(true);
    const nachher = laden(s.saveId).gameState;
    expect(nachher.season.id).not.toBe(vorher.season.id);
    expect(nachher.rosters.filter((r) => r.teamId === s.ki).length).toBeLessThan(kiVorher);
    // Beim Menschen wird nichts verkauft (weniger werden darf der Kader nur durch Karriereenden beim Wechsel).
    expect(nachher.transferHistory.filter((t) => t.source === "fenster_ueberhang" && t.fromTeamId === s.mensch)).toEqual([]);
    expect(nachher.transferHistory.filter((t) => t.source === "fenster_ueberhang" && t.fromTeamId === s.ki).length).toBeGreaterThan(0);
    const nachherMensch = nachher.rosters.filter((r) => r.teamId === s.mensch).map((r) => r.playerId);
    expect(nachherMensch.filter((id) => !kaderMensch.includes(id))).toEqual([]);
  }, 300_000);
});
