/**
 * Postseason (P6): was die drei Wochen zeigen, und dass Spiele ohne Kalender unberührt bleiben.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { abschiedsDaten, eigeneAbschiede, playoffDuellKarten, saisonSchicksal } from "@/lib/foundation/saison-woche/postseason-modell";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { kalenderSperrtSpieltag } from "@/lib/season/kalender-sperre";
import { kalenderFuer } from "@/lib/season/saison-kalender";

const TEAMS = ["T-A", "T-B"].map((teamId) => ({ teamId, name: `Team ${teamId}`, shortCode: teamId, logoPath: null }));
const IDS = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

function spiel({ kalender = true, buchSpieltag = 10 } = {}): GameState {
  const teams = TEAMS as unknown as GameState["teams"];
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_completed",
    season: { id: "season-1", matchdayIds: IDS, currentMatchday: 20 },
    matchdayState: { matchdayId: "md-20", status: "resolved" },
    teams,
    disciplines: [],
    transferHistory: [],
    players: [
      { id: "p1", name: "Alt", className: "Tank", age: 37 },
      { id: "p2", name: "Offen", className: "Mage", age: 25 },
      { id: "p3", name: "Neu", className: "Bard", age: 24 },
    ],
    rosters: [
      { id: "r2", teamId: "T-A", playerId: "p2", salary: 3, contractLength: 0, contractStatus: "renewal_pending" },
      { id: "r3", teamId: "T-A", playerId: "p3", salary: 4, contractLength: 2, contractStatus: "active" },
    ],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], ["T-B"]),
      leagueByTeamId: { "T-A": "liga1", "T-B": "liga2" },
      standings: { "T-A": { rank: 8, points: 30 }, "T-B": { rank: 4, points: 40 } },
      playoffSerie: {
        seasonId: "season-1",
        duelle: [{ nr: 1, liga1TeamId: "T-A", liga1Rang: 17, liga2TeamId: "T-B", liga2Rang: 4, disziplinen: ["a", "b", "c"], spiele: [] }],
      },
      karriereBuch: {
        seasonId: "season-1",
        saison: 1,
        spieltag: buchSpieltag,
        ausgefuehrt: true,
        wiedergeboren: false,
        entscheidungen: [{ playerId: "p1", teamId: "T-A", alter: 37, zusatzJahre: 0, chance: 0.2, ende: true }],
      },
      contractEvents: [{ eventId: "e1", seasonId: "season-1", teamId: "T-A", playerId: "p3", eventType: "contract_renewed", newLength: 2 }],
    },
  } as unknown as GameState;
  return kalender ? stempleSaisonKalenderNeuesSpiel(roh) : roh;
}

describe("Kalender und alte Spiele", () => {
  it("ohne Kalender sperrt nichts", () => {
    const alt = spiel({ kalender: false });
    expect(kalenderFuer(alt)).toBeNull();
    expect(kalenderSperrtSpieltag(alt)).toBe(false);
  });

  it("mit Kalender hält die Postseason den Spieltag, bis alle fertig sind", () => {
    const neu = spiel();
    expect(kalenderFuer(neu)!.aktuell).toMatchObject({ art: "postseason", imBlock: 1 });
    expect(kalenderSperrtSpieltag(neu)).toBe(true);
  });
});

describe("Aufstiegsspiele", () => {
  it("stellt das eigene Duell mit allen drei Spielen und den Mitspielern dar", () => {
    const [duell] = playoffDuellKarten(spiel(), "T-A");
    expect(duell).toMatchObject({ eigen: true, naechstesSpiel: 0, siegerTeamId: null, andereMenschen: ["T-B"] });
    expect(duell!.spiele.map((s) => s.disziplinId)).toEqual(["a", "b", "c"]);
    expect(saisonSchicksal(spiel(), "T-A").art).toBe("duell");
  });
});

describe("Abschiede", () => {
  it("zeigt ein Karriereende, das im Winter entschieden wurde", () => {
    expect(eigeneAbschiede(spiel(), "T-A").map((a) => a.playerId)).toEqual(["p1"]);
  });

  it("zeigt keines, das erst am Saisonende nachgeholt wurde", () => {
    expect(eigeneAbschiede(spiel({ buchSpieltag: 20 }), "T-A")).toEqual([]);
  });

  it("zeigt kein Karriereende eines fremden Teams", () => {
    expect(eigeneAbschiede(spiel(), "T-B")).toEqual([]);
  });

  it("trennt offene und in dieser Saison verlängerte Verträge", () => {
    const daten = abschiedsDaten(spiel(), "T-A");
    expect(daten.vertraege.map((v) => [v.playerId, v.stand, v.jahre])).toEqual([
      ["p2", "offen", null],
      ["p3", "verlaengert", 2],
    ]);
    expect(daten.kader.offen).toBe(1);
    expect(daten.kader.sicher).toBe(1);
  });
});
