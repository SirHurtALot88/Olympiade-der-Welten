/**
 * S1 (21.12.): der Spieler im Angebotskasten. `angebotPaketFuer` liest Gehalt, Laufzeit, Handgeld, freie Kasse und die Grenzen des Vorstands aus derselben Vorschau wie der echte Kauf.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { createLocalTransfermarktRunContext, listLocalTransfermarktFreeAgents, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { angebotPaketFuer, laufzeitWunschAus } from "@/lib/market/angebot-vorgang";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_HANDGELD", "NEXT_PUBLIC_OLY_HANDGELD", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function inMemory(gameState: GameState, saveId: string): PersistenceService {
  const save: PersistedSaveGame = {
    saveId, name: "Paket-Test", status: "active", createdAt: "2026-06-06T00:00:00.000Z", updatedAt: "2026-06-06T00:00:00.000Z",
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

describe("Angebots-Paket (S1)", () => {
  beforeEach(() => {
    for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; }
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_HANDGELD = "neu";
  });
  afterEach(() => {
    for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; }
  });

  it("liefert Gehalt, Laufzeit und Handgeld wie die Kauf-Vorschau, dazu freie Kasse und Rahmen; ein Star hat Handgeld", () => {
    const persistence = inMemory(stempleVerhandlungRegel(stempleHandgeldRegel(createFreshSeasonOneGameState())), "paket");
    const save = persistence.getSaveById("paket")!;
    const runContext = createLocalTransfermarktRunContext({ save, persistence });
    const gs = save.gameState;
    const team = gs.teams[0]!;
    const items = listLocalTransfermarktFreeAgents({ saveId: "paket", seasonId: gs.season.id, teamId: team.teamId, limit: 3000, localRunContext: runContext }).items;
    const star = items[items.length - 1]!;
    const paket = angebotPaketFuer(gs, "paket", team.teamId, star.playerId, 40, runContext);
    expect(paket).not.toBeNull();
    if (!paket) return;
    const vorschau = previewLocalTransfermarktBuy({ saveId: "paket", seasonId: gs.season.id, teamId: team.teamId, playerId: star.playerId, purchasePriceOverride: 40, localRunContext: runContext });
    // Laufzeit = sein Wunsch, dieselbe Quelle wie im Spielergespraech (22.12.: vorher stand hier eine andere Zahl als dort).
    expect(paket.laufzeit).toBe(laufzeitWunschAus(vorschau));
    // Gehalt und Handgeld gehoeren zu genau dieser Laufzeit (27.12.: mit ihr wird auch gebucht).
    const zurLaufzeit = previewLocalTransfermarktBuy({ saveId: "paket", seasonId: gs.season.id, teamId: team.teamId, playerId: star.playerId, purchasePriceOverride: 40, contractLength: paket.laufzeit, localRunContext: runContext });
    expect(paket.gehalt).toBeCloseTo(zurLaufzeit.gehaltMitKlausel ?? zurLaufzeit.salary ?? 0, 1);
    expect(paket.handgeld).toBeCloseTo(zurLaufzeit.handgeld?.betrag ?? 0, 1);
    expect(paket.gehalt).toBeGreaterThan(0);
    expect(paket.handgeld).toBeGreaterThan(0);
    expect(paket.kasseFrei).toBeCloseTo(team.cash, 1);
  });

  it("eine offene Zusage mindert den Transfertopf im Paket (Probelauf 30.12.)", () => {
    const frisch = stempleVerhandlungRegel(stempleHandgeldRegel(createFreshSeasonOneGameState()));
    // Ab Saison 2 deckelt der Vorstand die Töpfe, erst dann gibt es `rahmen`.
    const basis = { ...frisch, season: { ...frisch.season, id: "season-2" } } as GameState;
    const persistence = inMemory(basis, "paket-zusage");
    const runContext = createLocalTransfermarktRunContext({ save: persistence.getSaveById("paket-zusage")!, persistence });
    const gs = persistence.getSaveById("paket-zusage")!.gameState;
    const team = gs.teams[0]!;
    const items = listLocalTransfermarktFreeAgents({ saveId: "paket-zusage", seasonId: gs.season.id, teamId: team.teamId, limit: 5, localRunContext: runContext }).items;
    const [zugesagt, ziel] = items;
    const mitZusage: GameState = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        kaufVormerkungen: [{ id: "v1", teamId: team.teamId, playerId: zugesagt!.playerId, seasonId: gs.season.id, reserviert: 5, zusage: { abloese: 5, gehalt: 7, jahresGehaelter: [7] } }],
      },
    } as unknown as GameState;
    const ohne = angebotPaketFuer(gs, "paket-zusage", team.teamId, ziel!.playerId, 10, runContext)!;
    const mit = angebotPaketFuer(mitZusage, "paket-zusage", team.teamId, ziel!.playerId, 10, runContext)!;
    expect(ohne.rahmen).not.toBeNull();
    expect(mit.rahmen!.abloeseFrei).toBeCloseTo(Math.max(0, ohne.rahmen!.abloeseFrei - 5), 1);
    expect(mit.kasseFrei).toBeCloseTo(ohne.kasseFrei - 5, 1);
  });

  it("ohne die Regel Handgeld ist es 0; ein unbekannter Spieler gibt kein Paket statt eines Fehlers", () => {
    process.env.OLY_HANDGELD = "alt";
    const persistence = inMemory(stempleVerhandlungRegel(stempleHandgeldRegel(createFreshSeasonOneGameState())), "paket2");
    const save = persistence.getSaveById("paket2")!;
    const runContext = createLocalTransfermarktRunContext({ save, persistence });
    const gs = save.gameState;
    const team = gs.teams[0]!;
    const item = listLocalTransfermarktFreeAgents({ saveId: "paket2", seasonId: gs.season.id, teamId: team.teamId, limit: 5, localRunContext: runContext }).items[0]!;
    expect(angebotPaketFuer(gs, "paket2", team.teamId, item.playerId, 10, runContext)?.handgeld).toBe(0);
    expect(angebotPaketFuer(gs, "paket2", team.teamId, "gibt-es-nicht", 10, runContext)).toBeNull();
  });

  it("auch fuer einen Spieler, der schon bei einem anderen Team unter Vertrag steht (der Fall im Angebotskasten)", () => {
    const basis = stempleVerhandlungRegel(stempleHandgeldRegel(createFreshSeasonOneGameState()));
    const persistence0 = inMemory(basis, "paket3");
    const runContext0 = createLocalTransfermarktRunContext({ save: persistence0.getSaveById("paket3")!, persistence: persistence0 });
    const gs0 = persistence0.getSaveById("paket3")!.gameState;
    const teamK = gs0.teams[0]!;
    const teamV = gs0.teams[1]!;
    const items = listLocalTransfermarktFreeAgents({ saveId: "paket3", seasonId: gs0.season.id, teamId: teamK.teamId, limit: 3000, localRunContext: runContext0 }).items;
    const star = items[items.length - 1]!;
    const mitVertrag: GameState = {
      ...gs0,
      rosters: [...gs0.rosters, { id: "r-star", playerId: star.playerId, teamId: teamV.teamId, salary: 6, contractLength: 3 } as never],
    };
    const persistence = inMemory(mitVertrag, "paket4");
    const runContext = createLocalTransfermarktRunContext({ save: persistence.getSaveById("paket4")!, persistence });
    const paket = angebotPaketFuer(mitVertrag, "paket4", teamK.teamId, star.playerId, 40, runContext);
    expect(paket).not.toBeNull();
    expect(paket!.gehalt).toBeGreaterThan(0);
    expect(paket!.laufzeit).toBeGreaterThan(0);
  });
});
