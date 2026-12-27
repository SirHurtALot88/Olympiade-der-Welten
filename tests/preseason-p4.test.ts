/**
 * Preseason in drei Wochen (P4): KI-Käufe erst nach Woche 2, die Binde in Woche 3 ist eine eigene Wahl, alte Spielstände bleiben gleich.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { saisonstartStand } from "@/lib/foundation/saisonstart-wahlen";
import { KAPITAEN_AUTO_QUELLE } from "@/lib/morale/kapitaens-binde";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { kalenderHaltStand, meldeKalenderFertig } from "@/lib/season/kalender-halt";
import { kiWartetMitKaeufen } from "@/lib/season/preseason-markt";

const TEAMS = ["T-A", "T-B", "T-KI"].map((teamId) => ({ teamId, name: teamId, humanControlled: teamId !== "T-KI" }));

function zustand(seasonNr: number): GameState {
  const teams = TEAMS as unknown as GameState["teams"];
  return {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: `season-${seasonNr}`, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`), currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1", status: "planning" },
    teams,
    players: [{ id: "p1", name: "Eins" }],
    rosters: [{ teamId: "T-A", playerId: "p1" }],
    seasonState: {
      seasonId: `season-${seasonNr}`,
      matchdayResults: [],
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], ["T-B"], null, []),
    },
  } as unknown as GameState;
}

const kalenderSpiel = (seasonNr: number) => stempleSaisonKalenderNeuesSpiel(zustand(seasonNr));

function fertig(gs: GameState, teamId: string): GameState {
  const wocheNr = kalenderHaltStand(gs)!.woche.nr;
  const ergebnis = meldeKalenderFertig(gs, { teamId, wocheNr, fertig: true }, null);
  if (!ergebnis.ok) throw new Error(ergebnis.grund);
  return ergebnis.gameState;
}

const beide = (gs: GameState) => fertig(fertig(gs, "T-A"), "T-B");

describe("KI-Käufe warten auf den Markt der Menschen", () => {
  it("Woche 1 und 2 warten, erst wenn alle in Woche 2 fertig sind geht es los", () => {
    let gs = kalenderSpiel(2);
    expect(kalenderHaltStand(gs)!.woche.imBlock).toBe(1);
    expect(kiWartetMitKaeufen(gs)).toBe(true);
    gs = beide(gs);
    expect(kalenderHaltStand(gs)!.woche.imBlock).toBe(2);
    gs = fertig(gs, "T-A");
    expect(kiWartetMitKaeufen(gs)).toBe(true);
    gs = fertig(gs, "T-B");
    expect(kiWartetMitKaeufen(gs)).toBe(false);
  });

  it("Saison 1 hat den Draft, ein Spielstand ohne Kalender bleibt wie er war", () => {
    expect(kiWartetMitKaeufen(kalenderSpiel(1))).toBe(false);
    expect(kiWartetMitKaeufen(zustand(2))).toBe(false);
  });
});

describe("Binde in der Woche „Der Kader steht“", () => {
  const mitBinde = (source: string): GameState => ({
    ...kalenderSpiel(2),
    teamCaptains: [{ seasonId: "season-2", teamId: "T-A", playerId: "p1", playerName: "Eins", source }],
  }) as unknown as GameState;

  it("der automatisch eingetragene Vorschlag ist dort noch keine Wahl", () => {
    expect(saisonstartStand(mitBinde(KAPITAEN_AUTO_QUELLE), "T-A", "kapitaen", { kaderSteht: true })).toBe("offen");
    expect(saisonstartStand(mitBinde("manual_assignment"), "T-A", "kapitaen", { kaderSteht: true })).toBe("erledigt");
  });
});
