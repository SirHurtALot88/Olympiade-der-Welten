import { afterEach, describe, expect, it } from "vitest";

import {
  applyAiLegacyLineupBatchLocally,
  buildAiLegacyLineupModifiers,
  ergaenzeDelegierteFormkarten,
  pflichtMinusKartenHeute,
} from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import {
  createDefaultLineupDraftModifiers,
  ensureLocalFormCardsForSeason,
} from "@/lib/lineups/legacy-lineup-modifiers";
import { saveLocalLegacyLineupDraft } from "@/lib/lineups/legacy-lineup-local-service";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import type { LegacyFormCardOption, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

/**
 * KARTEN-PFLICHT (Chris, 24.12.: „die ki muss verstehen dass das absolute pflicht ist“): am Saisonende bleibt bei einer
 * KI-Einsatzliste keine Minuskarte liegen — auch im schlechtesten Fall (beide Seiten an jedem Spieltag „stark“), und auch bei
 * einem menschlichen Team mit delegierten Formkarten, das selbst speichert.
 */

afterEach(() => {
  delete process.env.OLY_KI_KARTEN_PFLICHT;
});

const SPIELTAGE = 20;

/** Ein Team, das in beiden Disziplinen an jedem Spieltag stark ist: dort landet ohne Pflicht nie eine Minuskarte. */
function starkerSpieltag(spieltag: number, karten: LegacyFormCardOption[]): LegacyLineupLoadedContext {
  return {
    saveId: "s",
    seasonId: "season-1",
    matchdayId: `matchday-${spieltag}`,
    teamId: "A-A",
    entries: [],
    disciplinePlayerCounts: { tdm: 1, spurt: 1 },
    disciplineSidePlayerCounts: { "tdm::d1": 1, "spurt::d2": 1 },
    disciplineScores: [
      { playerId: "p1", disciplineId: "tdm", score: 90 },
      { playerId: "p2", disciplineId: "spurt", score: 90 },
    ],
    teamDisciplineRanks: {
      tdm: { rank: 1, score: 300, sourceStatus: "mapped" },
      spurt: { rank: 1, score: 300, sourceStatus: "mapped" },
    },
    matchday: { id: `matchday-${spieltag}`, index: spieltag },
    season: { id: "season-1", currentMatchday: spieltag },
    activePlayers: [],
    rosterPlayers: [],
    formCards: karten,
    matchdayContract: {
      totalDisciplineSidesInSeason: SPIELTAGE * 2,
      discipline1: { disciplineId: "tdm", category: "power", requiredPlayers: 1 },
      discipline2: { disciplineId: "spurt", category: "speed", requiredPlayers: 1 },
    },
  } as unknown as LegacyLineupLoadedContext;
}

function minusKarten(anzahl: number): LegacyFormCardOption[] {
  const farben = ["red", "blue", "green", "yellow"] as const;
  return Array.from({ length: anzahl }, (_, i) => ({
    id: `neg-${String(i).padStart(2, "0")}`,
    playerId: `p${i}`,
    playerName: `P${i}`,
    color: farben[i % 4]!,
    value: -2 * ((i % 4) + 1),
    isUsed: false,
    usedByLineupId: null,
  })) as LegacyFormCardOption[];
}

/** Spielt die Saison ab `von` durch; die Aufstellung steht, nur die Karten werden gewaehlt. Liefert die liegengebliebenen. */
function restNachSaisonende(anzahl: number, von: number) {
  const karten = minusKarten(anzahl);
  const entries = [
    { disciplineId: "tdm", disciplineSide: "d1" as const, slotIndex: 0, playerId: "p1", activePlayerId: "a1" },
    { disciplineId: "spurt", disciplineSide: "d2" as const, slotIndex: 0, playerId: "p2", activePlayerId: "a2" },
  ];
  for (let spieltag = von; spieltag <= SPIELTAGE; spieltag += 1) {
    const modifiers = buildAiLegacyLineupModifiers(starkerSpieltag(spieltag, karten), entries);
    for (const id of [modifiers.d1.primaryFormCardId, modifiers.d2.primaryFormCardId]) {
      const karte = karten.find((k) => k.id === id);
      if (karte) karte.isUsed = true;
    }
  }
  return karten.filter((k) => !k.isUsed).length;
}

describe("Karten-Pflicht: nichts bleibt liegen", () => {
  it("zaehlt, was heute fallen muss (ein Spieltag Puffer, hoechstens zwei)", () => {
    expect(pflichtMinusKartenHeute(3, 5)).toBe(0);
    expect(pflichtMinusKartenHeute(7, 3)).toBe(2);
    expect(pflichtMinusKartenHeute(5, 3)).toBe(1);
    expect(pflichtMinusKartenHeute(2, 0)).toBe(2);
    expect(pflichtMinusKartenHeute(9, 0)).toBe(2);
  });

  it.each([
    [18, 1],
    [30, 1],
    [7, 17],
    [3, 19],
  ])("%i Minuskarten ab Spieltag %i: am Saisonende liegt keine mehr", (anzahl, von) => {
    expect(restNachSaisonende(anzahl, von)).toBe(0);
  });

  it("Rueckweg OLY_KI_KARTEN_PFLICHT=aus: die starke Seite wird wieder geschont", () => {
    process.env.OLY_KI_KARTEN_PFLICHT = "aus";
    expect(restNachSaisonende(7, 17)).toBeGreaterThan(0);
  });
});

const SAVE_ID = "karten-pflicht-save";

function speicher(gameState: GameState) {
  let save = { saveId: SAVE_ID, name: "Karten", status: "active", createdAt: "x", updatedAt: "x", gameState } as PersistedSaveGame;
  return {
    current: () => save,
    getActiveSave: () => save,
    getSaveById: () => save,
    saveSingleplayerState(_: string, next: GameState) {
      save = { ...save, gameState: structuredClone(next) };
      return save;
    },
    listSaves: () => [save],
  } as unknown as PersistenceService & { current: () => PersistedSaveGame };
}

/** Frisches Spiel mit gefuellten Kadern und einem Menschen-Team in der Halbautomatik. */
function delegiertesSpiel() {
  const base = createFreshSeasonOneGameState();
  const vergeben = new Set(base.rosters.map((r) => r.playerId));
  const frei = base.players.filter((p) => !vergeben.has(p.id));
  let n = 0;
  for (const team of base.teams) {
    const fehlen = Math.max(0, 14 - base.rosters.filter((r) => r.teamId === team.teamId).length);
    for (let i = 0; i < fehlen; i += 1) {
      const player = frei[n++]!;
      base.rosters.push({
        id: `pflicht-${n}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: 1,
        upkeep: 1,
        purchasePrice: 1,
        currentValue: 1,
        joinedSeasonId: base.season.id,
      });
    }
  }
  const [chris, ramona] = base.teams.map((t) => t.teamId);
  const gameState = applyGameModeOwnership(base, { saveMode: "custom", chrisTeamIds: [chris!], frankyTeamIds: [], ramonaTeamIds: [ramona!] });
  gameState.seasonState.lineupDrafts = [];
  return { gameState: ensureLocalFormCardsForSeason(gameState, SAVE_ID, gameState.season.id), chris: chris!, ramona: ramona! };
}

const karteIn = (m: LineupDraftModifiers | null | undefined) =>
  [m?.d1.primaryFormCardId, m?.d2.primaryFormCardId, m?.d1.secondaryFormCardId, m?.d2.secondaryFormCardId].filter(Boolean);

describe("Karten-Pflicht: delegiertes Menschen-Team speichert selbst", () => {
  function aufstellung(teamId: string, gameState: GameState) {
    // Die Spieler, wie sie die KI setzen wuerde — gespeichert werden sie ohne Karten, wie es die Oberflaeche tat.
    const persistence = speicher(structuredClone(gameState));
    const settings = persistence.current().gameState.seasonState.teamControlSettings!;
    settings[teamId] = { ...settings[teamId]!, controlMode: "ai", aiLineupApplyEnabled: true };
    applyAiLegacyLineupBatchLocally(
      { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, dryRun: false, includeWarningTeams: true },
      persistence,
    );
    return persistence.current().gameState.seasonState.lineupDrafts!.find((d) => d.teamId === teamId)!.entries;
  }

  it("Halbautomatik: die Karten werden vor dem Sperren nachgelegt und bleiben gespeichert", () => {
    const { gameState, ramona } = delegiertesSpiel();
    const entries = aufstellung(ramona, gameState);
    const params = { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, teamId: ramona };
    const modifiers = ergaenzeDelegierteFormkarten({ gameState, params, entries, modifiers: createDefaultLineupDraftModifiers() })!;
    expect(karteIn(modifiers).length).toBeGreaterThan(0);

    const persistence = speicher(gameState);
    const result = saveLocalLegacyLineupDraft(params, entries, modifiers, persistence, { lockMatchday: true });
    expect(result.ok).toBe(true);
    const draft = persistence.current().gameState.seasonState.lineupDrafts!.find((d) => d.teamId === ramona)!;
    expect(draft.status).toBe("locked");
    expect(karteIn(draft.modifiers)).toEqual(karteIn(modifiers));
  });

  it("voll selbst und selbst gesetzte Karte bleiben unberuehrt; Rueckweg aus", () => {
    const { gameState, chris, ramona } = delegiertesSpiel();
    const entries = aufstellung(ramona, gameState);
    const params = { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, teamId: ramona };
    const leer = createDefaultLineupDraftModifiers();

    expect(ergaenzeDelegierteFormkarten({ gameState, params: { ...params, teamId: chris }, entries, modifiers: leer })).toBe(leer);

    const eigene = createDefaultLineupDraftModifiers();
    eigene.d1.primaryFormCardId = "meine-karte";
    expect(ergaenzeDelegierteFormkarten({ gameState, params, entries, modifiers: eigene })).toBe(eigene);

    process.env.OLY_KI_KARTEN_PFLICHT = "aus";
    expect(ergaenzeDelegierteFormkarten({ gameState, params, entries, modifiers: leer })).toBe(leer);
  });
});
