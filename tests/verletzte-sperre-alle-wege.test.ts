/**
 * WAECHTER: VERLETZTE WERDEN NIE AUFGESTELLT UND NIE GEWERTET (Chris, 28.11.).
 *
 * „verletzt an ST12 aber wurde dennoch eingesetzt? Das darf nicht sein! Verletzte Spieler koennen nicht
 * eingesetzt werden!! NIE!“ Nachgemessen am Live-Abbild: kein Verletzter stand an einem Sperr-Spieltag in der
 * Wertung (0 von 200 Verletzungen, beide Saisons). Der Fall ST12 lag im ERHOLUNGSFENSTER (einsatzfaehig, Formabzug
 * wirkt nach), die Tabelle nannte ihn trotzdem „verletzt“. Dieser Test haelt fuer alle zwanzig Disziplinen:
 *   1. `istEinsetzbar` ist die eine Frage: gesperrt am Folgespieltag, einsatzfaehig im Erholungsfenster, gesund danach.
 *   2. Ein Teamwechsel heilt nicht: ein verletzt Verkaufter bleibt beim neuen Team gesperrt (vorher gesund).
 *   3. In jeder Disziplin: Wertung ueberspringt ihn, Speichern ist ein Fehler, die Arena stellt ihn nicht auf und
 *      der Kader des Motors hat ihn nicht.
 *   4. Die Einsaetze-Tabelle unterscheidet „verletzt sich hier“, „genesen“ und „gesperrt“.
 */
import { describe, expect, it } from "vitest";

import { FORMKARTEN_ECHT_DISCIPLINE_IDS } from "@/lib/battle/formkarten-echt-disziplinen";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  ermittleArenaVerletzungsstand,
  getLineupInjuryBlockers,
  istEinsetzbar,
} from "@/lib/fatigue/fatigue-injury-service";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { bestimmeEinsatzHinweis } from "@/lib/foundation/spielerprofil-modell";
import { scoreLegacyLineupDisciplineSide } from "@/lib/lineups/legacy-score-engine";
import type { LegacyLineupContext } from "@/lib/lineups/legacy-lineup-types";
import { validateLegacyLineupContext } from "@/lib/lineups/legacy-lineup-validator";

const DISZIPLINEN = [...FORMKARTEN_ECHT_DISCIPLINE_IDS];

function spieler(id: string) {
  const wert = 70;
  return {
    id,
    name: id,
    className: "Runner",
    race: "Human",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    marketValue: 10,
    salary: 2,
    fatigue: 20,
    attributes: {},
    disciplineRatings: Object.fromEntries(DISZIPLINEN.map((d) => [d, wert])),
    attributeSheetStats: Object.fromEntries(
      ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"].map((k) => [k, wert]),
    ),
  };
}

/** md-2: `gesperrt` hat sich an md-1 verletzt (gesperrt bis md-2) und steht im Entwurf von md-2 auf `disziplinId`. */
function stand(disziplinId: string): GameState {
  const teamId = "A-A";
  const ids = ["partner", "gesperrt", "bank"];
  return {
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 2, matchdayIds: ["md-1", "md-2", "md-3", "md-4"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      lineupDrafts: [
        {
          lineupId: "lineup-1",
          saveId: "save-1",
          seasonId: "season-1",
          matchdayId: "md-2",
          teamId,
          status: "submitted",
          entries: [
            { disciplineId: disziplinId, disciplineSide: "d1", slotIndex: 0, playerId: "partner", activePlayerId: "roster-partner" },
            { disciplineId: disziplinId, disciplineSide: "d1", slotIndex: 1, playerId: "gesperrt", activePlayerId: "roster-gesperrt" },
          ],
          createdAt: "2026-11-28T00:00:00.000Z",
          updatedAt: "2026-11-28T00:00:00.000Z",
        },
      ],
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      disciplineHighlights: [],
      resultAuditLogs: [],
      playerAvailabilityState: ids.map((playerId) =>
        playerId === "gesperrt"
          ? { playerId, teamId, fatigue: 60, injuryStatus: "injured" as const, injuredAtSeasonId: "season-1", injuredAtMatchdayId: "md-1", injuryUntilMatchday: "md-2" }
          : { playerId, teamId, fatigue: 10, injuryStatus: "healthy" as const },
      ),
    },
    matchdayState: { matchdayId: "md-2", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [
      { teamId, shortCode: teamId, name: teamId, budget: 100, cash: 100, identityId: "id", humanControlled: false, rosterLimit: 12 },
      { teamId: "B-B", shortCode: "B-B", name: "B-B", budget: 100, cash: 100, identityId: "id2", humanControlled: false, rosterLimit: 12 },
    ],
    teamIdentities: [],
    players: ids.map(spieler),
    disciplines: [],
    rosters: ids.map((playerId) => ({ id: `roster-${playerId}`, teamId, playerId, role: "core", joinedSeasonId: "season-1" })),
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
  } as unknown as GameState;
}

describe("Waechter: zentrale Frage istEinsetzbar", () => {
  it("gesperrt am Folgespieltag, einsatzfaehig im Erholungsfenster, gesund danach", () => {
    const gs = stand("tdm");
    expect(istEinsetzbar(gs, "gesperrt", "A-A", "md-2")).toBe(false);
    expect(istEinsetzbar(gs, "partner", "A-A", "md-2")).toBe(true);
    // Nach dem Abschluss-Commit von md-2 steht er auf recovering: md-3 ist das Erholungsfenster, einsatzfaehig.
    gs.seasonState.playerAvailabilityState = gs.seasonState.playerAvailabilityState!.map((e) =>
      e.playerId === "gesperrt" ? { ...e, injuryStatus: "recovering" as const } : e,
    );
    expect(istEinsetzbar(gs, "gesperrt", "A-A", "md-3")).toBe(true);
    expect(istEinsetzbar(gs, "gesperrt", "A-A", "md-4")).toBe(true);
  });

  it("ein Teamwechsel heilt nicht: der verletzt Verkaufte bleibt beim neuen Team gesperrt", () => {
    const gs = stand("tdm");
    gs.rosters = gs.rosters.map((r) => (r.playerId === "gesperrt" ? { ...r, teamId: "B-B" } : r));
    expect(istEinsetzbar(gs, "gesperrt", "B-B", "md-2")).toBe(false);
    expect([...ermittleArenaVerletzungsstand({ gameState: gs, saveId: "save-1", seasonId: "season-1", matchdayId: "md-2" }).gesperrt]).toEqual(["B-B::gesperrt"]);
  });
});

describe("Waechter: jede der zwanzig Disziplinen", () => {
  it("es sind zwanzig", () => {
    expect(DISZIPLINEN).toHaveLength(20);
  });

  for (const disciplineId of DISZIPLINEN) {
    it(`${disciplineId}: Wertung, Speichern, Arena-Aufstellung und Motor-Kader sperren den Verletzten`, () => {
      const gs = stand(disciplineId);
      const rosterPlayers = [
        { id: "gesperrt", name: "gesperrt", coreStats: { pow: 1, spe: 1, men: 1, soc: 1 }, injuryStatus: "injured" as const, injuredAtMatchdayId: "md-1", availabilityBlocker: "player_injured_unavailable" as const },
        { id: "partner", name: "partner", coreStats: { pow: 1, spe: 1, men: 1, soc: 1 } },
      ];
      const entries = [
        { disciplineId, disciplineSide: "d1" as const, slotIndex: 0, playerId: "partner", activePlayerId: "roster-partner" },
        { disciplineId, disciplineSide: "d1" as const, slotIndex: 1, playerId: "gesperrt", activePlayerId: "roster-gesperrt" },
      ];

      // 1. Wertung
      const wertung = scoreLegacyLineupDisciplineSide({
        disciplineId,
        disciplineSide: "d1",
        matchdayId: "md-2",
        entries,
        disciplineScores: [
          { playerId: "gesperrt", disciplineId, score: 95 },
          { playerId: "partner", disciplineId, score: 40 },
        ],
        rosterPlayers,
        requiredPlayers: 2,
        fatigueSourceStatus: "mapped",
      });
      expect(wertung.entries.map((e) => e.playerId)).toEqual(["partner"]);

      // 2. Speichern / Pruefung (offener Entwurf mit Sperre aus einem Vorspieltag)
      const kontext = {
        saveId: "s",
        seasonId: "season-1",
        matchdayId: "md-2",
        teamId: "A-A",
        entries,
        disciplinePlayerCounts: { [disciplineId]: 2 },
        activePlayers: [],
        rosterPlayers,
        disciplineScores: [],
      } as unknown as LegacyLineupContext;
      expect(validateLegacyLineupContext(kontext, { enforceCompleteness: false }).isValid).toBe(false);
      expect(getLineupInjuryBlockers(gs, gs.seasonState.lineupDrafts![0]!).map((b) => b.playerId)).toEqual(["gesperrt"]);

      // 3. Arena: Aufstellung + Motor-Kader
      const aufstellung = buildArenaAufstellung(gs, "A-A", "md-2");
      expect(aufstellung.gesperrt).toBeUndefined();
      expect(aufstellung.partner?.d).toBe(disciplineId);
      const verletzungsstand = ermittleArenaVerletzungsstand({ gameState: gs, saveId: "save-1", seasonId: "season-1", matchdayId: "md-2" });
      expect(buildArenaTeam(gs, "A-A", undefined, verletzungsstand).map((s) => s.id)).not.toContain("gesperrt");
    });
  }
});

describe("Waechter: Einsaetze-Tabelle unterscheidet die Faelle", () => {
  const zeilen = [
    { seasonId: "season-1", matchdayId: "season-1-matchday-10", unavailableUntil: "season-1-matchday-11", disciplines: [{ disciplineId: "takeshis-castle" }] },
  ];
  const hinweis = (matchdayId: string, disziplinId: string, formBremseVerletzung = false) =>
    bestimmeEinsatzHinweis({ matchdayId, disziplinId, seasonId: "season-1", injuryHistoryRows: zeilen, formBremseVerletzung });

  it("verletzt sich hier / gesperrt (nie erwartet) / genesen / Form-Nachwirkung / nichts", () => {
    expect(hinweis("season-1-matchday-10", "takeshis-castle")?.art).toBe("verletzt-hier");
    expect(hinweis("season-1-matchday-11", "mini-dm")?.art).toBe("gesperrt");
    expect(hinweis("season-1-matchday-12", "mini-dm", true)?.art).toBe("genesen");
    expect(hinweis("season-1-matchday-12", "mini-dm")?.text).toContain("genesen");
    expect(hinweis("season-1-matchday-13", "tdm", true)?.art).toBe("form-nachwirkung");
    expect(hinweis("season-1-matchday-13", "tdm")).toBeNull();
  });
});
