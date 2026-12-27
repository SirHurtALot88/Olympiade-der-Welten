/**
 * Sackgassen aus dem ersten Durchlauf mit Saisonkalender: „Weiter“ darf nirgends an einem Schritt hängen, den niemand
 * erledigen kann, und lange Läufe starten genau einmal.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";
import { wochenKnopf } from "@/lib/foundation/saison-woche/wochen-modell";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { meldeKalenderFertig, type KalenderHaltStand } from "@/lib/season/kalender-halt";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiKaufVorSpieltag } from "@/lib/season/ki-kauf-vor-spieltag";
import { beginneLauf, saisonSetupSchluessel } from "@/lib/season/laufende-laeufe";

/** Saison 2, ein Mensch (T-A) mit `kader` Spielern, nichts gekauft. `erledigtBis` = geschlossene Wochen ohne Spiel. */
function spiel({ kader = 12, erledigtBis = 3, kalender = true, verletzt = false, d1Gewertet = false } = {}): GameState {
  const teams = [{ teamId: "T-A", name: "A", shortCode: "T-A", humanControlled: true, cash: 50, rosterLimit: 14 }] as unknown as GameState["teams"];
  const players = Array.from({ length: kader }, (_, i) => ({ id: `p${i}`, name: `P${i}`, traitsPositive: [], traitsNegative: [], subclasses: [], fatigue: 0, className: "Runner", race: "Human", coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, disciplineRatings: {}, preferredDisciplineIds: [] }));
  const roh = {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-2", name: "Season 2", matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`), currentMatchday: 1 },
    matchdayState: { matchdayId: verletzt ? "md-2" : "md-1", status: "planning" },
    teams,
    players,
    teamIdentities: [],
    disciplines: [],
    rosters: players.map((p) => ({ teamId: "T-A", playerId: p.id })),
    transferHistory: [],
    seasonState: {
      seasonId: "season-2",
      standings: {},
      playerAvailabilityState: verletzt
        ? [{ playerId: "p0", teamId: "T-A", seasonId: "season-2", injuryStatus: "injured", injuredAtSeasonId: "season-2", injuredAtMatchdayId: "md-1", injuryUntilMatchday: "md-3" }]
        : [],
      matchdayResults: d1Gewertet ? [{ seasonId: "season-2", matchdayId: "md-2" }] : [],
      lineupDrafts: verletzt ? [{ seasonId: "season-2", matchdayId: "md-2", teamId: "T-A", status: "submitted", entries: [{ playerId: "p0", disciplineSide: "d1" }] }] : [],
      disciplineSchedule: [],
      schedule: [],
      teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], [], null, []),
      kalender: { seasonId: "season-2", erledigtBis, fertig: null },
      newGameFlow: { active: true, dismissed: false, selectedTeamId: "T-A", steps: [{ stepId: "first_transfers", status: "open" }, { stepId: "fill_roster", status: "open" }] },
    },
  } as unknown as GameState;
  return kalender ? stempleSaisonKalenderNeuesSpiel(roh) : roh;
}

const schritt = (gs: GameState, id: string) => buildGameFlowState({ gameState: gs, activeTeamId: "T-A" }).steps.find((s) => s.stepId === id)?.status;

describe("Spieltag 1 nach der Preseason", () => {
  it("wer nichts gekauft hat, hängt nicht an „Erste Transfers“", () => {
    expect(schritt(spiel(), "first_transfers")).toBe("completed");
    expect(schritt(spiel({ kader: 5 }), "fill_roster")).toBe("completed");
  });

  it("Woche 1 der Preseason und Spiele ohne Kalender bleiben wie bisher", () => {
    expect(schritt(spiel({ erledigtBis: 0 }), "first_transfers")).toBe("ready");
    expect(schritt(spiel({ kalender: false }), "first_transfers")).toBe("ready");
    expect(schritt(spiel({ kalender: false, kader: 5 }), "fill_roster")).toBe("ready");
  });

  it("unter 7 Spielern schließt Preseason Woche 3 nicht", () => {
    expect(meldeKalenderFertig(spiel({ erledigtBis: 2, kader: 5 }), { teamId: "T-A", wocheNr: 3 })).toMatchObject({ ok: false, grund: "kader_zu_klein" });
    expect(meldeKalenderFertig(spiel({ erledigtBis: 2, kader: 7 }), { teamId: "T-A", wocheNr: 3 })).toMatchObject({ ok: true, weiter: true });
  });
});

describe("Verletzung in Disziplin 1", () => {
  const schwere = (gs: GameState) =>
    buildGameInboxItems({ gameState: gs, saveId: "s", activeTeamId: "T-A", activeOwnerId: "user_local" }).find((i) => i.itemId.startsWith("player_injured:"))?.severity;

  it("hält nicht mehr auf, sobald die Aufstellung festliegt", () => {
    expect(schwere(spiel({ verletzt: true }))).toBe("critical");
    expect(schwere(spiel({ verletzt: true, d1Gewertet: true }))).toBe("info");
  });
});

describe("Kopfzeile und Läufe", () => {
  it("sagt bei einem Spielernamen, worum es geht", () => {
    const halt = { woche: { nr: 14, art: "winterpause", imBlock: 1 }, menschen: [], wartetAuf: [], gesperrt: null } as unknown as KalenderHaltStand;
    const knopf = wochenKnopf(halt, "T-A", [{ id: "markt", titel: "Eine Entscheidung", kurz: "Tempest", hinweis: "", stand: "offen" }]);
    expect(knopf.kopfLabel).toBe("Entscheidung zu Tempest");
  });

  it("„Neue Saison“ läuft nur einmal zur selben Zeit", () => {
    const frei = beginneLauf(saisonSetupSchluessel("s"));
    expect(frei).not.toBeNull();
    expect(beginneLauf(saisonSetupSchluessel("s"))).toBeNull();
    frei!();
    expect(beginneLauf(saisonSetupSchluessel("s"))).not.toBeNull();
  });
});

describe("Preseason Woche 3 wartet auf die KI-Käufe", () => {
  const speicher = (status: "running" | "completed") => {
    const gs = spiel({ erledigtBis: 2 });
    const lauf = { status, startedAt: new Date().toISOString() };
    const gameState = { ...gs, seasonState: { ...gs.seasonState, aiPreseasonAutomationRuns: { "season-2": lauf } } };
    return { getSaveById: () => ({ gameState }) } as unknown as PersistenceService;
  };

  it("hält nur auf, solange der Lauf rechnet", () => {
    expect(kiKaufVorSpieltag("s", speicher("running"))).toMatch(/KI-Klubs/);
    expect(kiKaufVorSpieltag("s", speicher("completed"))).toBeNull();
  });
});
