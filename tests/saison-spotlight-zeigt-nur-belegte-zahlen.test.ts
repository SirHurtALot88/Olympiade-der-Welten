/**
 * SAISON-RÜCKBLICK (`5hcq2p`): Werte kommen aus den Saison-Schnappschüssen; was nicht belegt ist, fehlt statt Null zu zeigen.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSaisonSpotlight } from "@/lib/foundation/saison-spotlight";

const werte = (basis: number, erstes = basis) => [erstes, ...Array(11).fill(basis)];
const spieler = (id: string, className: string, marketValue: number, classHistory?: unknown[]) => ({ id, name: id, className, marketValue, ...(classHistory ? { classHistory } : {}) });
const zeile = (playerId: string, teamId: string, marketValue: number) => ({ playerId, playerName: playerId, teamId, teamName: teamId, appearances: 7, marketValue });

function spielstand(saison: number, snapshots: unknown[]): GameState {
  return {
    season: { id: `season-${saison}`, currentMatchday: 1 },
    seasonState: { seasonId: `season-${saison}`, seasonSnapshots: snapshots },
    teams: [{ teamId: "V-W", name: "Vigilante Wranglers" }],
    rosters: ["alt", "neu"].map((playerId) => ({ teamId: "V-W", playerId })),
    players: [
      spieler("alt", "Templar", 30, [{ seasonId: `season-${saison - 1}`, previousClassName: "Berserker", className: "Templar", begruendung: "Power sank." }]),
      spieler("neu", "Mage", 12),
    ],
    playerBaselines: [{ playerId: "alt", marketValue: 20 }],
  } as unknown as GameState;
}

const vorsaison = (nummer: number, ende: number[], start?: number[]) => ({
  seasonId: `season-${nummer}`,
  seasonName: `Season ${nummer}`,
  finalStandings: [],
  teamSnapshots: [{ teamId: "V-W", rank: 4, rankDiff: 2, leagueTier: "liga1" }, { teamId: "P-C", rank: 1, leagueTier: "liga2" }],
  playerPerformances: [zeile("alt", "V-W", 25), zeile("neu", "P-C", 10)],
  attributStaende: { version: 1, ende: { alt: ende }, ...(start ? { start: { alt: start } } : {}) },
});

describe("Saison-Rückblick", () => {
  it("Saison 2: Attribute gegen den Saisonstart, Marktwert gegen die Saison-0-Basislinie, Neuzugang getrennt", () => {
    const m = buildSaisonSpotlight({ gameState: spielstand(2, [vorsaison(1, werte(50, 55), werte(50))]), teamId: "V-W" })!;
    expect(m.rows.map((r) => r.playerId)).toEqual(["alt"]);
    expect(m.rows[0]).toMatchObject({ attributeDelta: 5, marketValueFrom: 20, marketValueNow: 30, marketValueDelta: 10, appearances: 7 });
    expect(m.rows[0]!.classChange).toMatchObject({ from: "Berserker", to: "Templar" });
    expect(m.newcomers.map((n) => n.playerId)).toEqual(["neu"]);
    expect(m).toMatchObject({ rank: 4, teamCount: 1, leagueLevel: 1, rankDelta: null, seasonLabelFrom: "Saison 1", improvedCount: 1, classChangeCount: 1 });
  });

  it("ab Saison 3 zählt das Ende der Saison davor", () => {
    const m = buildSaisonSpotlight({ gameState: spielstand(3, [vorsaison(1, werte(40)), vorsaison(2, werte(40, 37))]), teamId: "V-W" })!;
    expect(m.rows[0]).toMatchObject({ attributeDelta: -3, marketValueFrom: 25 });
    expect(m).toMatchObject({ rankDelta: 2, leagueMove: null });
  });

  it("nach einem Abstieg steht „Abstieg“ statt der Plätze", () => {
    const stand = spielstand(3, [vorsaison(2, werte(40, 37))]);
    stand.seasonState.leagueByTeamId = { "V-W": "liga2" };
    expect(buildSaisonSpotlight({ gameState: stand, teamId: "V-W" })).toMatchObject({ leagueMove: "Abstieg", rankDelta: null });
  });

  it("ohne Stand davor bleiben die Attribute leer statt 0", () => {
    const m = buildSaisonSpotlight({ gameState: spielstand(2, [vorsaison(1, werte(50))]), teamId: "V-W" })!;
    expect(m.rows[0]!.attributeDelta).toBeNull();
    expect(m.attributeDeltaTotal).toBeNull();
  });

  it("ohne Vorsaison gibt es keinen Rückblick", () => {
    expect(buildSaisonSpotlight({ gameState: spielstand(1, []), teamId: "V-W" })).toBeNull();
  });
});
