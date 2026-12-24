/**
 * SCHRITT 1 DES TECHNIK-UMBAUS (24.12.): Zwischenspeicher wachsen nicht mehr mit jedem Stand, und beim Warten auf den Server wird
 * erst am Ende einmal neu geladen.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCockpitMatchdayApplyHandlers } from "@/lib/foundation/tabs/cockpit-matchday-handlers";
import { freeAgentCacheStaendeForTests, listLocalTransfermarktFreeAgents } from "@/lib/market/transfermarkt-local-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getSaveSessionCacheMaxEntries } from "@/lib/persistence/save-session-cache";

afterEach(() => vi.unstubAllGlobals());

describe("Zwischenspeicher sind begrenzt", () => {
  it("die Marktliste hält höchstens zwei Stände, die Liste selbst bleibt gleich", () => {
    const persistence = createPersistenceService();
    const save = persistence.createFreshSeasonOneSave({ saveId: "leck-markt", name: "leck-markt" });
    const lies = () => listLocalTransfermarktFreeAgents({ saveId: save.saveId, limit: 20 });
    const erste = lies();
    for (let runde = 1; runde <= 4; runde += 1) {
      const gs = persistence.getSaveById(save.saveId)!.gameState;
      const [kopf, ...rest] = gs.players;
      persistence.saveSingleplayerState(save.saveId, { ...gs, players: [{ ...kopf!, marketValue: (kopf!.marketValue ?? 1) + 1 }, ...rest] });
      lies();
      expect(freeAgentCacheStaendeForTests()).toBeLessThanOrEqual(2);
    }
    expect(lies().items.length).toBe(erste.items.length);
  }, 300_000);

  it("der Spielstand-Zwischenspeicher hält ohne Server-Schalter zwei Stände", () => {
    expect(getSaveSessionCacheMaxEntries()).toBe(2);
  });
});

describe("Warten auf den Server", () => {
  function handler() {
    const loadSave = vi.fn(async () => undefined);
    const still = vi.fn();
    const nichts = vi.fn(async () => undefined);
    const deps = new Proxy(
      { loadSave, activeSaveId: "s", seasonId: "season-1", matchdayId: "matchday-1", readMetaSource: "sqlite", withRoomBody: (b: unknown) => b } as Record<string, unknown>,
      { get: (ziel, name: string) => (name in ziel ? ziel[name] : name.startsWith("reload") ? nichts : still) },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ success: false, summary: { blockingReasons: ["ki_mittelrunde_laeuft"], steps: [] }, skipped: true }))),
    );
    return { loadSave, handlers: createCockpitMatchdayApplyHandlers(deps as never) };
  }

  it("lädt nicht neu, solange gleich noch einmal gefragt wird", async () => {
    const { loadSave, handlers } = handler();
    for (let versuch = 0; versuch < 3; versuch += 1) await handlers.runCockpitMatchdayAutoRun(true, "d1", false, null, {}, () => true);
    expect(loadSave).not.toHaveBeenCalled();
    await handlers.runCockpitMatchdayAutoRun(true, "d1", false, null, {}, () => false);
    expect(loadSave).toHaveBeenCalledTimes(1);
  });
});
