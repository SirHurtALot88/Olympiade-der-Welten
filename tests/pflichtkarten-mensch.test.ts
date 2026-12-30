import { describe, expect, it } from "vitest";

import { ergaenzePflichtKarten, pflichtKartenOffen } from "@/lib/ai/pflichtkarten";
import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { createDefaultLineupDraftModifiers } from "@/lib/lineups/legacy-lineup-modifiers";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { minuskartenFristFuer, pflichtKartenWarnung } from "@/lib/lineups/minuskarten-frist";

/** Letzter Spieltag, zwei offene Minuskarten: beide sind heute Pflicht. */
function stand() {
  const basis = createFreshSeasonOneGameState();
  const spieltage = basis.season.matchdayIds!;
  const letzter = spieltage[spieltage.length - 1]!;
  const gameState: GameState = {
    ...basis,
    season: { ...basis.season, currentMatchday: spieltage.length },
    matchdayState: { ...basis.matchdayState, matchdayId: letzter },
  };
  const teamId = gameState.teams[0]!.teamId;
  const behalten = [-4, -2, 6, 4, 2].map((cardValue, i) => ({
    id: `k${i}`,
    seasonId: basis.season.id,
    teamId,
    playerId: `p${i}`,
    playerName: `P${i}`,
    cardValue,
    cardColor: "red",
  }));
  gameState.seasonState = { ...gameState.seasonState, formCards: behalten as GameState["seasonState"]["formCards"] };
  const params = { saveId: "s", seasonId: gameState.season.id, matchdayId: letzter, teamId };
  const plus = behalten.filter((k) => k.cardValue > 0).map((k) => k.id);
  const minus = behalten.filter((k) => k.cardValue < 0).map((k) => k.id);
  return { gameState, params, plus, minus };
}

const karten = (m: LineupDraftModifiers) =>
  [m.d1.primaryFormCardId, m.d1.secondaryFormCardId, m.d2.primaryFormCardId, m.d2.secondaryFormCardId].filter(Boolean);

/** Der Lade-Kontext, so weit die Kartenwahl ihn liest (ohne Kader, damit die Karten oben stehen bleiben). */
function kontext(gameState: GameState, teamId: string): LegacyLineupLoadedContext {
  return {
    gameState,
    teamId,
    entries: [],
    activePlayers: [],
    rosterPlayers: [],
    disciplinePlayerCounts: {},
    disciplineScores: [],
    matchday: { id: gameState.matchdayState.matchdayId, index: gameState.season.currentMatchday },
    season: { id: gameState.season.id, currentMatchday: gameState.season.currentMatchday },
    formCards: [],
    matchdayContract: {
      totalDisciplineSidesInSeason: gameState.season.matchdayIds!.length * 2,
      discipline1: { disciplineId: "tdm", category: "power", requiredPlayers: 1 },
      discipline2: { disciplineId: "spurt", category: "speed", requiredPlayers: 1 },
    },
  } as unknown as LegacyLineupLoadedContext;
}

const lege = (gameState: GameState, teamId: string, modifiers: LineupDraftModifiers | null) =>
  ergaenzePflichtKarten({ context: kontext(gameState, teamId), entries: [], modifiers });

describe("Pflichtkarten für den Menschen", () => {
  it("legt die heute fälligen Minuskarten, danach fehlt nichts", () => {
    const { gameState, params, minus } = stand();
    const offen = pflichtKartenOffen({ gameState, params, entries: [], modifiers: null });
    expect(offen).toEqual({ fehlen: 2, punkte: 3 });

    const ergebnis = lege(gameState, params.teamId, null);
    expect(ergebnis).toMatchObject({ gelegt: 2, fehlen: 0, punkte: 0 });
    expect([ergebnis.modifiers.d1.primaryFormCardId, ergebnis.modifiers.d2.primaryFormCardId].sort()).toEqual([...minus].sort());
    expect(pflichtKartenOffen({ gameState, params, entries: [], modifiers: ergebnis.modifiers }).fehlen).toBe(0);
    expect(minuskartenFristFuer(gameState, params.teamId, { heuteModifiers: ergebnis.modifiers })).toBeNull();
  });

  it("überschreibt keine eigene Karte: eine eigene Pluskarte rückt auf den zweiten Platz", () => {
    const { gameState, params, plus } = stand();
    const eigene = createDefaultLineupDraftModifiers();
    eigene.d1.primaryFormCardId = plus[0]!;
    eigene.d2.primaryFormCardId = plus[1]!;
    eigene.d2.secondaryFormCardId = plus[2]!;
    const ergebnis = lege(gameState, params.teamId, eigene);
    expect(ergebnis).toMatchObject({ gelegt: 1, fehlen: 1 });
    expect(ergebnis.punkte).toBeGreaterThan(0);
    expect(ergebnis.modifiers.d1.secondaryFormCardId).toBe(plus[0]);
    expect(ergebnis.modifiers.d2).toMatchObject({ primaryFormCardId: plus[1], secondaryFormCardId: plus[2] });
    for (const id of plus) expect(karten(ergebnis.modifiers)).toContain(id);
  });

  it("legt nichts, solange keine Karte fällig ist, und zählt nur Karten des eigenen Teams", () => {
    const { gameState, params } = stand();
    const frueh = { ...gameState, matchdayState: { ...gameState.matchdayState, matchdayId: gameState.season.matchdayIds![0]! } };
    expect(lege(frueh, params.teamId, null).gelegt).toBe(0);
    expect(lege(gameState, gameState.teams[1]!.teamId, null).gelegt).toBe(0);
  });

  it("warnt kurz", () => {
    expect(pflichtKartenWarnung(0, 0)).toBeNull();
    expect(pflichtKartenWarnung(2, 8)).toBe("2 Pflichtkarten fehlen · kostet am Saisonende 8 Punkte");
  });
});
