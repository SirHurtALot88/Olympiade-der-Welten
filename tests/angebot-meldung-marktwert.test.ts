/**
 * Postfach (28.12.): ein Angebot aus der Liga nennt denselben Marktwert wie die Seiten, die Assistentin und das Auslandsangebot daneben,
 * nicht die veraltete Abschrift `marketValue` am Spieler (Befund: 27,3 C und 28,7 C fuer dieselbe Spielerin).
 */
import { expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildAngebotMeldungen } from "@/lib/foundation/inbox-angebote";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

it("Liga-Angebot zeigt den Marktwert der Anzeige", () => {
  const team = (teamId: string) => ({ teamId, name: `Team ${teamId}`, cash: 50, humanControlled: teamId === "V1" });
  const gameState = {
    gamePhase: "season_active",
    season: { id: "season-2", currentMatchday: 4, matchdayIds: MD },
    matchdayState: { matchdayId: MD[3], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      angebotVorgang: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] },
      angebote: [{ id: "a1", seasonId: "season-2", anbieterart: "ki-team", kaeuferTeamId: "K1", verkaeuferTeamId: "V1", playerId: "p1", activePlayerId: "r-p1", betrag: 11, gestelltAm: MD[2], status: "offen", reserviert: 11, fristAbschluesse: 2 }],
    },
    rosters: [{ id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3, salary: 2 }],
    teams: [team("V1"), team("K1")],
    players: [{ id: "p1", name: "Lyra", marketValue: 28.7, displayMarketValue: 27.3 }],
    transferHistory: [],
    logs: [],
  } as unknown as GameState;

  const [meldung] = buildAngebotMeldungen({ gameState, saveId: "s", team: gameState.teams[0]! } as never);
  expect(meldung?.description).toContain("Marktwert 27,3 C");
  expect(meldung?.description).not.toContain("28,7");
  expect(meldung?.targetParams.marktwert).toBe(27.3);
});

