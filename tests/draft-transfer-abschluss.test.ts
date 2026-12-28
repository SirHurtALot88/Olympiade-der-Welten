/**
 * TRANSFERS MIT DEM DRAFT-ENDE ABGESCHLOSSEN (Chris, 24.12.): „sobald er zu ende ist müsste das automatisch abgeschlossen sein".
 * Gegen echte Wegwerf-Spielstände mit kleinen Draft-Regeln.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { activeTeamTransfersFinalized } from "@/lib/foundation/form-card-flow";
import { formatGameFlowBlocker } from "@/lib/foundation/game-flow-blocker-labels";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import type { PersistenceService } from "@/lib/persistence/types";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { areSeasonApronLinesFrozen } from "@/lib/season/apron-service";

const DB = path.join(os.tmpdir(), `oly-draft-transfer-abschluss-${process.pid}-${Date.now()}.sqlite`);
const REGELN = { maxRunden: 2, maxPicksJeTeam: 2 };

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let abschluss: typeof import("@/lib/draft/draft-transfer-abschluss");

function frischerSave(name: string, menschen: number) {
  const frisch = persistence.createFreshSeasonOneSave({ name });
  const reichste = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0)).slice(0, menschen);
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  for (const team of reichste) settings[team.teamId] = { ...settings[team.teamId]!, controlMode: "manual", ownerId: "user_local" };
  const menschIds = new Set(reichste.map((team) => team.teamId));
  persistence.saveSingleplayerState(frisch.saveId, {
    ...frisch.gameState,
    teams: frisch.gameState.teams.map((team) => (menschIds.has(team.teamId) ? { ...team, humanControlled: true } : team)),
    seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings },
  });
  return {
    saveId: frisch.saveId,
    teamIds: reichste.map((team) => team.teamId),
    lade: (): GameState => persistence.getSaveById(frisch.saveId)!.gameState,
  };
}

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  abschluss = await import("@/lib/draft/draft-transfer-abschluss");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

const finalizeSchritt = (gameState: GameState, teamId: string) =>
  buildGameFlowState({ gameState, activeTeamId: teamId }).steps.find((entry) => entry.stepId === "finalize_transfers")!;

/** Kleiner Pflichtkader, damit die zwei Picks des Test-Drafts ihn erfüllen. */
function laufeBisEnde(saveId: string, teamIds: readonly string[]) {
  // „Eigener GM pickt mit“ (Variante B): so läuft der Draft ohne Klicks bis zum Ende.
  for (const teamId of teamIds) dienst.bucheMenschUeberspringen({ persistence, saveId, teamId, variante: "B" });
  dienst.laufeKiZuege({ persistence, saveId, maxPicks: 500 });
}

function mitKleinemPflichtkader(state: GameState, minKader: number): GameState {
  return { ...state, seasonState: { ...state.seasonState, ligaDraft: { ...state.seasonState.ligaDraft!, regeln: { ...state.seasonState.ligaDraft!.regeln, minKader } } } };
}

describe("Draft-Ende schließt die Transfers ab", () => {
  it("laufender Draft: nichts wird abgeschlossen; Draft-Ende: Menschen-Team ist fertig, Kaufen bleibt offen", () => {
    const s = frischerSave("abschluss", 1);
    const [teamId] = s.teamIds;
    dienst.starteLigaDraft({ persistence, saveId: s.saveId, selbstPickendeTeamIds: [], regeln: REGELN });
    const nachStart = s.lade();
    expect(nachStart.seasonState.ligaDraft!.status).not.toBe("fertig");
    expect(activeTeamTransfersFinalized(nachStart, teamId!)).toBe(false);

    persistence.saveSingleplayerState(s.saveId, mitKleinemPflichtkader(nachStart, 1));
    laufeBisEnde(s.saveId, s.teamIds);

    const ende = s.lade();
    expect(ende.seasonState.ligaDraft!.status).toBe("fertig");
    expect(activeTeamTransfersFinalized(ende, teamId!)).toBe(true);
    expect(areSeasonApronLinesFrozen(ende)).toBe(true);
    expect(finalizeSchritt(ende, teamId!).status).toBe("completed");
    expect(evaluateGamePhaseAction(ende, "buy_players").allowed).toBe(true);
    expect(evaluateGamePhaseAction(ende, "sell_players").allowed).toBe(true);
  }, 180_000);

  it("offene Pflichtplätze: Schritt bleibt, mit deutschem Grund", () => {
    const s = frischerSave("abschluss-pflicht", 1);
    const [teamId] = s.teamIds;
    dienst.starteLigaDraft({ persistence, saveId: s.saveId, selbstPickendeTeamIds: [], regeln: REGELN });
    laufeBisEnde(s.saveId, s.teamIds);
    const ende = s.lade();
    expect(ende.seasonState.ligaDraft!.status).toBe("fertig");
    // Höchstens 2 Picks je Team, der Mindestkader liegt darüber.
    expect(activeTeamTransfersFinalized(ende, teamId!)).toBe(false);
    const schritt = finalizeSchritt(ende, teamId!);
    expect(schritt.status).toBe("ready");
    expect(schritt.warnings[0]).toMatch(/^transfers_pflichtplaetze_offen:\d+$/);
    expect(formatGameFlowBlocker(schritt.warnings[0]!)).toMatch(/^Noch \d+ Pflichtpl(atz|ätze) offen/);
  }, 180_000);

  it("zu zweit: nur das Team mit vollem Pflichtkader wird abgeschlossen", () => {
    const s = frischerSave("abschluss-zwei", 2);
    const [a, b] = s.teamIds;
    dienst.starteLigaDraft({ persistence, saveId: s.saveId, selbstPickendeTeamIds: [], regeln: REGELN });
    persistence.saveSingleplayerState(s.saveId, mitKleinemPflichtkader(s.lade(), 2));
    laufeBisEnde(s.saveId, s.teamIds);
    const ende = s.lade();
    // Team b verliert einen Spieler: ein Platz ist offen, seine Karten gibt es noch nicht.
    const weg = ende.rosters.find((eintrag) => eintrag.teamId === b)!;
    const ohneKarten: GameState = {
      ...ende,
      rosters: ende.rosters.filter((eintrag) => eintrag !== weg),
      seasonState: { ...ende.seasonState, formCards: [], apronLinesSnapshot: undefined, apronLinesSnapshotByLeague: undefined },
    };
    const danach = abschluss.schliesseTransfersNachDraftAb(ohneKarten, s.saveId);
    expect(activeTeamTransfersFinalized(danach, a!)).toBe(true);
    expect(activeTeamTransfersFinalized(danach, b!)).toBe(false);
    expect(areSeasonApronLinesFrozen(danach)).toBe(false);
  }, 180_000);

  it("Preseason Woche 3 zu (ohne Draft, wie ab Saison 2): das Menschen-Team ist abgeschlossen", () => {
    const s = frischerSave("abschluss-preseason", 1);
    const [teamId] = s.teamIds;
    dienst.starteLigaDraft({ persistence, saveId: s.saveId, selbstPickendeTeamIds: [], regeln: REGELN });
    persistence.saveSingleplayerState(s.saveId, mitKleinemPflichtkader(s.lade(), 1));
    laufeBisEnde(s.saveId, s.teamIds);
    const ende = s.lade();
    const ohneDraft: GameState = {
      ...ende,
      seasonState: { ...ende.seasonState, formCards: [], apronLinesSnapshot: undefined, apronLinesSnapshotByLeague: undefined, ligaDraft: { ...ende.seasonState.ligaDraft!, seasonId: "season-0" } },
    };
    expect(activeTeamTransfersFinalized(ohneDraft, teamId!)).toBe(false);
    const danach = abschluss.schliesseTransfersNachPreseasonAb(ohneDraft, s.saveId);
    expect(activeTeamTransfersFinalized(danach, teamId!)).toBe(true);
    expect(areSeasonApronLinesFrozen(danach)).toBe(true);
  }, 180_000);

  it("die Gründe im Ablauf sind deutsch, kein Rohcode", () => {
    for (const code of ["transfers_finalize_pending", "transfers_not_finalized", "facility_upgrade_optional", "missing_results", "training_mode_missing:2:Ada, Bo"]) {
      expect(formatGameFlowBlocker(code)).not.toBe(code.replaceAll("_", " "));
    }
    expect(formatGameFlowBlocker("training_mode_missing:2:Ada, Bo")).toBe("Training fehlt noch bei 2 Spielern: Ada, Bo");
  });
});
