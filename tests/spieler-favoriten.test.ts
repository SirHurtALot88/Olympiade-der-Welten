/**
 * EIN STERN, EINE LISTE (Chris, 23.12.): Favorit in der Scout-Mappe, Merkliste im Draft, Stern im Markt und „Merken“ im Profil sind
 * dasselbe, in beide Richtungen. Vorher schrieb die Mappe nur in die Beobachtungsliste, das Draft-Brett las nur die Wunschliste.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { istGemerkt, schalteMerkliste } from "@/lib/merkliste/merkliste-service";
import { baueMerklistenAnsicht } from "@/lib/merkliste/merkliste-ansicht";
import { istFavorit, leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import { addScoutingWatchlistEntry, getScoutingWatchlistForTeam } from "@/lib/scouting/scouting-watchlist-service";
import { getTeamTransferWishlistEntries } from "@/lib/scouting/scouting-wishlist-slots";

const TEAM = "M-M";
const ANDERES = "D-P";
const FREI = "frei-1";
const FREI2 = "frei-2";
const EIGEN = "eigen-1";

function spieler(id: string) {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: 10,
    salaryDemand: 2,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "x",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 70,
    trainingMode: null,
  };
}

function stand(): GameState {
  const team = (teamId: string) => ({ teamId, name: teamId, shortCode: teamId, budget: 100, cash: 50, identityId: teamId, humanControlled: true, rosterLimit: 14 });
  return {
    gamePhase: "season_active",
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      teamFacilities: {},
      teamControlSettings: {
        [TEAM]: { teamId: TEAM, controlMode: "manual", ownerId: "user_local" },
        [ANDERES]: { teamId: ANDERES, controlMode: "manual", ownerId: "franky_remote_placeholder" },
      },
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team(TEAM), team(ANDERES)],
    teamIdentities: [],
    players: [spieler(FREI), spieler(FREI2), spieler(EIGEN)],
    rosters: [{ id: "r-1", teamId: TEAM, playerId: EIGEN, contractLength: 1, salary: 2 }],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: [],
  } as unknown as GameState;
}

const sicht = { teamId: TEAM };
const draftListe = (gs: GameState, teamId = TEAM) => getTeamTransferWishlistEntries(gs, teamId).map((e) => e.playerId);

describe("ein Stern, eine Liste", () => {
  it("Mappe nach Draft: der Favorit steht auf der Draft-Merkliste, im Profil und in der Beobachtung", () => {
    const gs = setzeFavorit({ ...sicht, gameState: stand(), playerId: FREI, an: true, saveId: "s1" });
    expect(draftListe(gs)).toEqual([FREI]);
    expect(getTeamTransferWishlistEntries(gs, TEAM)[0]!.saveId).toBe("s1");
    expect(getScoutingWatchlistForTeam(gs, TEAM).map((e) => e.playerId)).toContain(FREI);
    expect(istGemerkt(gs, { ownerId: "user_local", art: "spieler", id: FREI })).toBe(true);
    expect(istFavorit(gs, sicht, FREI)).toBe(true);
  });

  it("Draft nach Mappe: entfernen nimmt den Stern überall weg", () => {
    const mit = setzeFavorit({ ...sicht, gameState: stand(), playerId: FREI, an: true });
    const ohne = setzeFavorit({ ...sicht, gameState: mit, playerId: FREI, an: false });
    expect(draftListe(ohne)).toEqual([]);
    expect(getScoutingWatchlistForTeam(ohne, TEAM)).toEqual([]);
    expect(istGemerkt(ohne, { ownerId: "user_local", art: "spieler", id: FREI })).toBe(false);
    expect(istFavorit(ohne, sicht, FREI)).toBe(false);
  });

  it("früher gesetzte Sterne kommen überall an: nur Beobachtungsliste (alte Mappe) oder nur Lesezeichen (altes „Merken“)", () => {
    let gs = addScoutingWatchlistEntry({ gameState: stand(), teamId: TEAM, playerId: FREI });
    gs = schalteMerkliste({ gameState: gs, ownerId: "user_local", art: "spieler", id: FREI2 }).gameState;
    expect([...leseFavoritenIds(gs, sicht)].sort()).toEqual([FREI, FREI2]);
    for (const playerId of [FREI, FREI2]) gs = setzeFavorit({ ...sicht, gameState: gs, playerId, an: false });
    expect(leseFavoritenIds(gs, sicht).size).toBe(0);
  });

  it("ein eigener Spieler bekommt nur das Lesezeichen, er ist kein Transferziel", () => {
    const gs = setzeFavorit({ ...sicht, gameState: stand(), playerId: EIGEN, an: true });
    expect(istFavorit(gs, sicht, EIGEN)).toBe(true);
    expect(draftListe(gs)).toEqual([]);
  });

  it("Mehrspieler: die Sterne eines Managers erscheinen nicht beim anderen", () => {
    const gs = setzeFavorit({ ...sicht, gameState: stand(), playerId: FREI, an: true });
    expect(leseFavoritenIds(gs, { teamId: ANDERES }).size).toBe(0);
    const beide = setzeFavorit({ teamId: ANDERES, gameState: gs, playerId: FREI, an: true });
    const nurAndere = setzeFavorit({ ...sicht, gameState: beide, playerId: FREI, an: false });
    expect(istFavorit(nurAndere, { teamId: ANDERES }, FREI)).toBe(true);
    expect(istFavorit(nurAndere, sicht, FREI)).toBe(false);
  });

  it("zweimal setzen legt nichts doppelt ab", () => {
    let gs = setzeFavorit({ ...sicht, gameState: stand(), playerId: FREI, an: true });
    gs = setzeFavorit({ ...sicht, gameState: gs, playerId: FREI, an: true });
    expect(draftListe(gs)).toEqual([FREI]);
    expect(gs.merkliste).toHaveLength(1);
  });

  it("die Merkliste-Seite zeigt auch Sterne aus Draft, Markt und Mappe", () => {
    const gs = addScoutingWatchlistEntry({ gameState: stand(), teamId: TEAM, playerId: FREI });
    expect(baueMerklistenAnsicht({ gameState: gs, ownerId: "user_local", teamId: TEAM }).spieler.map((s) => s.playerId)).toEqual([FREI]);
  });
});

/** Verdrahtung am Quelltext: jede Stern-Stelle liest und schreibt über `spieler-favoriten`, keine geht am Ganzen vorbei. */
describe("jede Stern-Stelle hängt an der einen Liste", () => {
  const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

  it.each([
    "app/foundation/scouting-plan/MappeAnsicht.tsx",
    "app/foundation/spielerprofil/use-spieler-merken.ts",
    "app/foundation/spieler-modern/SpielerModern.tsx",
    "app/foundation/teams-v2/FoundationTeamsViewHost.tsx",
    "lib/draft/liga-draft-dienst.ts",
    "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx",
  ])("%s schreibt über setzeFavorit", (pfad) => {
    expect(lies(pfad)).toContain("setzeFavorit(");
  });

  it.each(["app/foundation/draft-modern/LigaDraftSeite.tsx", "lib/scouting/scout-plan-ansicht.ts", "app/foundation/scouting-plan/MappeAnsicht.tsx"])(
    "%s liest über leseFavoritenIds",
    (pfad) => {
      expect(lies(pfad)).toContain("leseFavoritenIds(");
    },
  );
});
