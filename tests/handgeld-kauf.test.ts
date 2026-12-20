import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import {
  createLocalTransfermarktRunContext,
  executeLocalTransfermarktBuy,
  listLocalTransfermarktFreeAgents,
  previewLocalTransfermarktBuy,
} from "@/lib/market/transfermarkt-local-service";
import { getTeamNegotiatedSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

/**
 * H1 am echten Kaufweg: mit `OLY_VERHANDLUNG=neu` und `OLY_HANDGELD=neu` kostet ein Star zusaetzlich zur Ablöse sein Handgeld sofort aus
 * der Kasse (Vorschau = Buchung), es steht im Kadereintrag (Apron-Basis ueber die Laufzeit verteilt), in der Transferhistorie und im
 * Kontoauszug. Standard alt: nichts davon.
 */
const ENV = ["OLY_HANDGELD", "NEXT_PUBLIC_OLY_HANDGELD", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};
const QUELLE = "economy_invariant_test_buy";

function inMemory(gameState: GameState, saveId: string): PersistenceService {
  let save: PersistedSaveGame = {
    saveId, name: "Handgeld-Test", status: "active", createdAt: "2026-06-06T00:00:00.000Z", updatedAt: "2026-06-06T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };
  const nein = () => { throw new Error("nicht gebraucht"); };
  return {
    bootstrapSingleplayerSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (id: string) => (save.saveId === id ? save : null),
    getSaveVersionMetadata: () => null,
    saveSingleplayerState: (id: string, next: GameState) => {
      if (save.saveId !== id) throw new Error("unbekannt");
      save = { ...save, gameState: structuredClone(next) };
      return save;
    },
    createSave: nein, createFreshSeasonOneSave: nein, cloneSave: nein, createScenarioSnapshot: nein,
    activateSave: (id: string) => (save.saveId === id ? save : null),
    listSaves: () => [],
    deleteSave: () => false,
    deleteSaves: () => [],
  } as unknown as PersistenceService;
}

function fresh(): GameState {
  return stempleVerhandlungRegel(stempleHandgeldRegel(createFreshSeasonOneGameState()));
}

function besterKauf(saveId: string, persistence: PersistenceService) {
  const save = persistence.getSaveById(saveId)!;
  const runContext = createLocalTransfermarktRunContext({ save, persistence });
  const seasonId = save.gameState.season.id;
  let best: { teamId: string; playerId: string; handgeld: number } | null = null;
  const team = save.gameState.teams[0]!;
  const items = listLocalTransfermarktFreeAgents({ saveId, seasonId, teamId: team.teamId, limit: 3000, localRunContext: runContext }).items;
  // Die Liste steigt nach Marktwert: die teuersten 400 sind die Stars.
  for (const item of items.slice(-400)) {
    const vorschau = previewLocalTransfermarktBuy({ saveId, seasonId, teamId: team.teamId, playerId: item.playerId, transferSource: QUELLE, localRunContext: runContext });
    const hg = vorschau.handgeld?.betrag ?? 0;
    if (vorschau.canBuy && hg > 0 && (!best || hg > best.handgeld)) best = { teamId: team.teamId, playerId: item.playerId, handgeld: hg };
  }
  return { best, runContext, seasonId };
}

describe("handgeld: echter Kaufweg", () => {
  beforeEach(() => {
    for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; }
  });
  afterEach(() => {
    for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; }
  });

  it("Rückweg alt: die Vorschau kennt kein Handgeld", () => {
    // Seit 19.12. ist neu der Standard; der Rückweg wird ausdrücklich gesetzt.
    process.env.OLY_HANDGELD = "alt";
    const persistence = inMemory(fresh(), "hg-alt");
    const save = persistence.getSaveById("hg-alt")!;
    const runContext = createLocalTransfermarktRunContext({ save, persistence });
    const team = save.gameState.teams[0]!;
    const item = listLocalTransfermarktFreeAgents({ saveId: "hg-alt", seasonId: save.gameState.season.id, teamId: team.teamId, limit: 5, localRunContext: runContext }).items[0]!;
    const v = previewLocalTransfermarktBuy({ saveId: "hg-alt", seasonId: save.gameState.season.id, teamId: team.teamId, playerId: item.playerId, transferSource: QUELLE, localRunContext: runContext });
    expect(v.handgeld ?? null).toBeNull();
  });

  it("neu: Kasse sinkt um Ablöse plus Handgeld, Eintrag, Historie, Kontoauszug und Apron-Basis tragen es", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
    const persistence = inMemory(fresh(), "hg-neu");
    const { best, runContext, seasonId } = besterKauf("hg-neu", persistence);
    expect(best, "ein Kauf mit Handgeld muss in der Frischkopie moeglich sein").not.toBeNull();
    const vorher = persistence.getSaveById("hg-neu")!.gameState;
    const kasseVorher = vorher.teams.find((t) => t.teamId === best!.teamId)!.cash;
    const apronVorher = getTeamNegotiatedSalaryTotal(vorher, best!.teamId);
    const vorschau = previewLocalTransfermarktBuy({ saveId: "hg-neu", seasonId, teamId: best!.teamId, playerId: best!.playerId, transferSource: QUELLE, localRunContext: runContext });
    const erg = executeLocalTransfermarktBuy({ saveId: "hg-neu", seasonId, teamId: best!.teamId, playerId: best!.playerId, transferSource: QUELLE, localRunContext: runContext });
    expect(erg.transferCreated).toBe(true);
    const nachher = persistence.getSaveById("hg-neu")!.gameState;
    const kasseNachher = nachher.teams.find((t) => t.teamId === best!.teamId)!.cash;
    const hg = vorschau.handgeld!.betrag;
    expect(kasseVorher - kasseNachher).toBeCloseTo((vorschau.purchasePrice ?? 0) + hg, 1);
    expect(vorschau.cashAfter).toBeCloseTo(kasseVorher - (vorschau.purchasePrice ?? 0) - hg, 1);
    const eintrag = nachher.rosters.find((r) => r.teamId === best!.teamId && r.playerId === best!.playerId)!;
    expect(eintrag.handgeld?.betrag).toBe(hg);
    expect(eintrag.handgeld!.proJahr * eintrag.handgeld!.laufzeit).toBeCloseTo(hg, 1);
    const historie = nachher.transferHistory.find((h) => h.playerId === best!.playerId && h.transferType === "buy")!;
    expect(historie.handgeld).toBe(hg);
    expect(historie.fee).toBeCloseTo(vorschau.purchasePrice ?? 0, 2);
    // Apron-Basis: verhandeltes Gehalt plus Handgeld ÷ Laufzeit
    expect(getTeamNegotiatedSalaryTotal(nachher, best!.teamId)).toBeGreaterThan(apronVorher);
    const konto = buildKontoauszuege(nachher).get(best!.teamId)!;
    expect(konto.zeilen.filter((z) => z.art === "handgeld").reduce((s, z) => s + z.betrag, 0)).toBeCloseTo(-hg, 2);
  });

  it("KI-Schnellkauf (Batch) zahlt dasselbe Handgeld wie der Mensch", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
    const persistence = inMemory(fresh(), "hg-fast");
    const { best, runContext, seasonId } = besterKauf("hg-fast", persistence);
    expect(best).not.toBeNull();
    const kasseVorher = runContext.save.gameState.teams.find((t) => t.teamId === best!.teamId)!.cash;
    const erg = executeLocalTransfermarktBuy({
      saveId: "hg-fast", seasonId, teamId: best!.teamId, playerId: best!.playerId, transferSource: QUELLE,
      localRunContext: runContext, fastLocalBatch: true, deferPersist: true,
    });
    expect(erg.transferCreated).toBe(true);
    const nachher = runContext.save.gameState;
    const kasseNachher = nachher.teams.find((t) => t.teamId === best!.teamId)!.cash;
    const eintrag = nachher.rosters.find((r) => r.teamId === best!.teamId && r.playerId === best!.playerId)!;
    const hg = eintrag.handgeld?.betrag ?? 0;
    expect(hg).toBeGreaterThan(0);
    expect(kasseVorher - kasseNachher).toBeCloseTo((erg.purchasePrice ?? 0) + hg, 1);
    expect(nachher.transferHistory.find((h) => h.playerId === best!.playerId)?.handgeld).toBe(hg);
  });

  it("Handgeld ueber der freien Kasse blockt den Kauf, ohne dass ein Kredit entsteht", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
    const gs = fresh();
    const persistence = inMemory(gs, "hg-knapp");
    const { best, runContext, seasonId } = besterKauf("hg-knapp", persistence);
    expect(best).not.toBeNull();
    const save = persistence.getSaveById("hg-knapp")!;
    const vorschau = previewLocalTransfermarktBuy({ saveId: "hg-knapp", seasonId, teamId: best!.teamId, playerId: best!.playerId, transferSource: QUELLE, localRunContext: runContext });
    const preis = vorschau.purchasePrice ?? 0;
    // Kasse auf Ablöse plus die Haelfte des Handgelds setzen
    const knapp = { ...save.gameState, teams: save.gameState.teams.map((t) => (t.teamId === best!.teamId ? { ...t, cash: preis + best!.handgeld / 2 } : t)) };
    const p2 = inMemory(knapp, "hg-knapp2");
    const ctx2 = createLocalTransfermarktRunContext({ save: p2.getSaveById("hg-knapp2")!, persistence: p2 });
    const v2 = previewLocalTransfermarktBuy({ saveId: "hg-knapp2", seasonId, teamId: best!.teamId, playerId: best!.playerId, transferSource: QUELLE, localRunContext: ctx2 });
    expect(v2.canBuy).toBe(false);
    expect(v2.blockingReasons).toContain("insufficient_cash_handgeld");
  });
});
