import { describe, expect, it, vi } from "vitest";

import { angebotAmTisch } from "@/app/foundation/transfermarkt-modern/tisch-angebot";
import { mitWunschGehalt } from "@/app/foundation/transfermarkt-modern/wunsch-gehalt";
import type { GameState } from "@/lib/data/olyDataTypes";
import * as vorstandFreigabe from "@/lib/finance/vorstand-budgetfreigabe";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import {
  createLocalTransfermarktRunContext,
  executeLocalTransfermarktBuy,
  listLocalTransfermarktFreeAgents,
  previewLocalTransfermarktBuy,
  wunschGehaelterFuer,
} from "@/lib/market/transfermarkt-local-service";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

/**
 * GEZEIGT = GEBUCHT im Transfermarkt (22.12.): das Verhandlungsfenster hielt die Forderung eines anderen Vertrags als „Mein Angebot“ fest
 * und buchte sie (Doom: Forderung 12,8, gebucht 18,8), die Liste zeigte das Grundgehalt ohne Kurve und Aufschlaege.
 */
const QUELLE = "economy_invariant_test_buy";

// Die echte Sperre, nur mitgeschrieben: welches Gehalt bekommt sie zu pruefen?
vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (original) => {
  const echt = await original<typeof import("@/lib/finance/vorstand-budgetfreigabe")>();
  return { ...echt, pruefeKaufGegenVorstandFreigabe: vi.fn(echt.pruefeKaufGegenVorstandFreigabe) };
});

function inMemory(gameState: GameState, saveId: string): PersistenceService {
  let save: PersistedSaveGame = {
    saveId, name: "Gehalt-Test", status: "active", createdAt: "2026-06-06T00:00:00.000Z", updatedAt: "2026-06-06T00:00:00.000Z",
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

describe("Angebot am Verhandlungstisch", () => {
  it("unberuehrt folgt es der aktuellen Forderung, selbst gesetzt bleibt es stehen", () => {
    expect(angebotAmTisch({ manuell: false, gehalt: 18.8, angeboten: 12.8, forderung: 12.8 })).toBe(12.8);
    expect(angebotAmTisch({ manuell: true, gehalt: 15, angeboten: 15, forderung: 12.8 })).toBe(15);
    expect(angebotAmTisch({ manuell: false, gehalt: null, angeboten: null, forderung: 12.8 })).toBe(12.8);
  });
});

describe("Gehalt in der Marktliste", () => {
  const zeile = { playerId: "p1", salary: 33.8, marketValueSalaryRatio: 2, forderungMarkt: null } as unknown as TransfermarktFreeAgentItem;

  it("zeigt nie das Grundgehalt des Feeds, solange die Rechnung noch laeuft", () => {
    expect(mitWunschGehalt([zeile], new Map())[0]).toMatchObject({ salary: null, gehaltOffen: true });
  });

  it("zeigt das erste Vertragsjahr und zieht Wert/Gehalt mit", () => {
    const wunsch = { erstesJahr: 67.6, jeSaison: 56, plan: [67.6, 44.4], laufzeit: 2, form: "front_loaded" as const, handgeld: null };
    expect(mitWunschGehalt([zeile], new Map([["p1", wunsch]]))[0]).toMatchObject({ salary: 67.6, marketValueSalaryRatio: 1 });
  });
});

describe("Forderung zum Wunschvertrag = gebuchtes Gehalt (Kaufweg)", () => {
  it("Liste, Tisch bei unberuehrtem Regler und Kadereintrag nennen dieselbe Zahl", () => {
    const persistence = inMemory(createFreshSeasonOneGameState(), "gehalt");
    const save = persistence.getSaveById("gehalt")!;
    const runContext = createLocalTransfermarktRunContext({ save, persistence });
    const seasonId = save.gameState.season.id;
    const teamId = save.gameState.teams[0]!.teamId;
    const basis = { saveId: "gehalt", seasonId, teamId, transferSource: QUELLE, localRunContext: runContext };
    const items = listLocalTransfermarktFreeAgents({ saveId: "gehalt", seasonId, teamId, limit: 3000, localRunContext: runContext }).items;

    // Der Fall Doom: der Vertragsvorschlag des Spiels (erste Vorschau) fordert etwas anderes als sein Wunschvertrag.
    let gefunden: { playerId: string; ersteForderung: number; laufzeit: number; form: "balanced" | "front_loaded" | "back_loaded" } | null = null;
    for (const item of items.slice(-300)) {
      const erste = previewLocalTransfermarktBuy({ ...basis, playerId: item.playerId });
      const laufzeit = erste.laufzeitForderung?.wunsch ?? erste.contractPreference?.idealLength;
      const form = erste.contractPreference?.shapePreference;
      if (!erste.canBuy || laufzeit == null || !form || erste.expectedSalary == null) continue;
      const tisch = previewLocalTransfermarktBuy({ ...basis, playerId: item.playerId, contractLength: laufzeit, contractShape: form });
      if (tisch.canBuy && Math.abs((tisch.expectedSalary ?? 0) - erste.expectedSalary) > 0.5) {
        gefunden = { playerId: item.playerId, ersteForderung: erste.expectedSalary, laufzeit, form };
        break;
      }
    }
    expect(gefunden, "ein Spieler mit abweichendem Vorschlagsvertrag").not.toBeNull();
    const { playerId, laufzeit, form } = gefunden!;

    const wunsch = wunschGehaelterFuer({ saveId: "gehalt", teamId, playerIds: [playerId], localRunContext: runContext })[playerId]!;
    const tisch = previewLocalTransfermarktBuy({ ...basis, playerId, contractLength: laufzeit, contractShape: form });
    const angebot = angebotAmTisch({ manuell: false, gehalt: gefunden!.ersteForderung, angeboten: tisch.offeredSalary ?? null, forderung: tisch.expectedSalary ?? null });
    expect(angebot).toBeCloseTo(tisch.expectedSalary!, 2);
    expect(wunsch).toMatchObject({ laufzeit, form });
    expect(wunsch.erstesJahr).toBeCloseTo(tisch.yearlySalarySchedule![0]!.salary, 2);

    const sperre = vi.mocked(vorstandFreigabe.pruefeKaufGegenVorstandFreigabe);
    sperre.mockClear();
    const kauf = executeLocalTransfermarktBuy({ ...basis, playerId, contractLength: laufzeit, contractShape: form, offeredSalary: angebot! });
    expect(kauf.transferCreated).toBe(true);
    const eintrag = runContext.save.gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)!;
    expect(eintrag.salary).toBeCloseTo(wunsch.erstesJahr, 2);
    expect(eintrag.negotiatedAnnualSalary).toBeCloseTo(wunsch.jeSaison, 2);
    // Die Vorstands-Sperre hat genau dieses Gehalt geprueft, nicht das Grundgehalt.
    expect(sperre.mock.calls.length).toBeGreaterThan(0);
    for (const [, , eingabe] of sperre.mock.calls) expect(eingabe.salary).toBeCloseTo(eintrag.salary!, 2);
  });
});
