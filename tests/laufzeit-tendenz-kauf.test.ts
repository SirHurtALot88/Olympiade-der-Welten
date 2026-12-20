import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { createLocalTransfermarktRunContext, listLocalTransfermarktFreeAgents, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { laufzeitTendenzAktivFuer, stempleLaufzeitTendenz } from "@/lib/resolve/laufzeit-tendenz";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { stempleWirtschaftsRegelnBeimAnlegen } from "@/lib/resolve/wirtschafts-regeln";

/**
 * Laufzeit als Tendenz am echten Kaufweg (Chris 20.12.): Mit Stempel neu lehnt kein Star eine kurze Laufzeit ab, er verlangt einen Aufschlag und
 * nennt den Grund; mit Rückweg `OLY_LAUFZEIT_TENDENZ=alt` bleibt die harte Ablehnung (zwei Saisons unter der Mindestlaufzeit).
 */
const ENV = ["OLY_LAUFZEIT_TENDENZ", "NEXT_PUBLIC_OLY_LAUFZEIT_TENDENZ", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_HANDGELD", "NEXT_PUBLIC_OLY_HANDGELD"] as const;
const gemerkt: Record<string, string | undefined> = {};
const QUELLE = "economy_invariant_test_buy";

function inMemory(gameState: GameState, saveId: string): PersistenceService {
  const save: PersistedSaveGame = {
    saveId, name: "Tendenz-Test", status: "active", createdAt: "2026-06-06T00:00:00.000Z", updatedAt: "2026-06-06T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };
  const nein = () => { throw new Error("nicht gebraucht"); };
  return {
    bootstrapSingleplayerSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (id: string) => (save.saveId === id ? save : null),
    getSaveVersionMetadata: () => null,
    saveSingleplayerState: nein, createSave: nein, createFreshSeasonOneSave: nein, cloneSave: nein, createScenarioSnapshot: nein,
    activateSave: (id: string) => (save.saveId === id ? save : null),
    listSaves: () => [],
    deleteSave: () => false,
    deleteSaves: () => [],
  } as unknown as PersistenceService;
}

/** Ein neues Spiel mit allen Stempeln, die der Server beim Anlegen setzt (Laufzeit-Forderung, Verhandlung, Handgeld, Tendenz). */
function fresh(): GameState {
  return stempleLaufzeitTendenz(stempleHandgeldRegel(stempleVerhandlungRegel(stempleWirtschaftsRegelnBeimAnlegen(createFreshSeasonOneGameState()))));
}

function sterneEinJahr(saveId: string, persistence: PersistenceService) {
  const save = persistence.getSaveById(saveId)!;
  const runContext = createLocalTransfermarktRunContext({ save, persistence });
  const seasonId = save.gameState.season.id;
  const team = save.gameState.teams[0]!;
  const items = listLocalTransfermarktFreeAgents({ saveId, seasonId, teamId: team.teamId, limit: 3000, localRunContext: runContext }).items;
  return items.slice(-250).map((item) =>
    previewLocalTransfermarktBuy({ saveId, seasonId, teamId: team.teamId, playerId: item.playerId, contractLength: 1, transferSource: QUELLE, localRunContext: runContext }).laufzeitForderung ?? null,
  );
}

describe("laufzeit-tendenz: echter Kaufweg", () => {
  beforeEach(() => {
    for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; }
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
  });
  afterEach(() => {
    for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; }
  });

  it("neu: ein Jahr wird nie abgelehnt, die Forderung trägt Tendenz und Aufschlag", () => {
    const gs = fresh();
    expect(laufzeitTendenzAktivFuer(gs)).toBe(true);
    const bewertungen = sterneEinJahr("lt-neu", inMemory(gs, "lt-neu")).filter((b): b is NonNullable<typeof b> => b != null);
    expect(bewertungen.length).toBeGreaterThan(50);
    expect(bewertungen.every((b) => b.abgelehnt === false)).toBe(true);
    expect(bewertungen.every((b) => b.tendenz != null)).toBe(true);
    expect(bewertungen.some((b) => b.unter >= 2 && b.aufschlagPct > 0.25)).toBe(true);
  });

  it("Rückweg alt: Stars lehnen zwei Saisons unter der Mindestlaufzeit weiter ab", () => {
    process.env.OLY_LAUFZEIT_TENDENZ = "alt";
    const gs = fresh();
    expect(laufzeitTendenzAktivFuer(gs)).toBe(false);
    const bewertungen = sterneEinJahr("lt-alt", inMemory(gs, "lt-alt")).filter((b): b is NonNullable<typeof b> => b != null);
    expect(bewertungen.some((b) => b.abgelehnt)).toBe(true);
    expect(bewertungen.every((b) => b.tendenz == null)).toBe(true);
  });
});
