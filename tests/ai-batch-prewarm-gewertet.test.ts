import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Nach der letzten Disziplin ruft die Oberflaeche `ai-batch-prewarm` und, wenn einem Team Spieler fehlen, `ai-batch-apply`. Beide Laeufe
 * schreiben den Stand auch dann, wenn sich nichts aendert, und verwarfen damit den vorgerechneten Abschluss: „Spieltag abschliessen“ rechnete
 * beim Klick neu.
 */
const gewertet = vi.hoisted(() => ({ wert: false }));
const batch = vi.hoisted(() => vi.fn(() => ({ summary: { savedTeams: 0 } })));

vi.mock("@/lib/season/abschluss-nebenlauf", () => ({
  abschliessbar: vi.fn(async () => gewertet.wert),
  uebernimmAufstellungen: vi.fn(async () => null),
}));
vi.mock("@/lib/ai/ai-legacy-lineup-batch-apply-service", () => ({ applyAiLegacyLineupBatchLocally: batch }));
vi.mock("@/lib/ai/ki-mittelrunde", () => ({ mittelRundeOffen: () => false }));
vi.mock("@/lib/persistence/persistence-service", () => ({ createPersistenceService: () => ({}) }));
vi.mock("@/lib/persistence/resolve-local-save", () => ({
  SaveResolutionError: class extends Error {},
  requireLocalPersistedSave: () => ({ save: { gameState: { season: { id: "s1" }, matchdayState: { matchdayId: "md1" } } } }),
}));
vi.mock("@/lib/room/server-authoritative-write-guard", () => ({ authorizeServerRoomWrite: () => ({ allowed: true, warnings: [] }) }));
vi.mock("@/lib/room/parse-room-write-context", () => ({ parseRoomWriteContextFromRequestAndBody: () => ({}) }));
vi.mock("@/lib/room/room-gameplay-write-notifier", () => ({ notifyRoomGameplayWrite: vi.fn() }));

const { POST } = await import("@/app/api/lineups/legacy/ai-batch-prewarm/route");

const rufe = async () =>
  (await POST(new Request("http://localhost/api/lineups/legacy/ai-batch-prewarm?saveId=a&seasonId=s1", { method: "POST" }))).json();

describe("Aufwaermen der KI-Aufstellungen", () => {
  beforeEach(() => {
    batch.mockClear();
  });

  it("schreibt nichts, solange der gewertete Spieltag auf den Abschluss wartet", async () => {
    gewertet.wert = true;
    expect(await rufe()).toMatchObject({ ok: true, skipped: true, reason: "spieltag_schon_gewertet" });
    expect(batch).not.toHaveBeenCalled();
  });

  it("stellt vor der Wertung wie bisher auf", async () => {
    gewertet.wert = false;
    expect(await rufe()).toMatchObject({ ok: true, skipped: false, matchdayId: "md1" });
    expect(batch).toHaveBeenCalledOnce();
  });
});

describe("KI-Aufstellungen von der Arena aus", () => {
  const apply = async () => {
    const { POST: anwenden } = await import("@/app/api/lineups/legacy/ai-batch-apply/route");
    const request = new Request("http://localhost/api/lineups/legacy/ai-batch-apply?saveId=a&seasonId=s1&matchdayId=md1", {
      method: "POST",
      body: JSON.stringify({ dryRun: false, confirm: true }),
    });
    return (await anwenden(request)).json();
  };

  beforeEach(() => {
    batch.mockClear();
  });

  it("rechnet nur, solange der gewertete Spieltag auf den Abschluss wartet", async () => {
    gewertet.wert = true;
    await apply();
    expect(batch).toHaveBeenCalledWith(expect.objectContaining({ dryRun: true }));
  });

  it("schreibt vor der Wertung wie bisher", async () => {
    gewertet.wert = false;
    await apply();
    expect(batch).toHaveBeenCalledWith(expect.objectContaining({ dryRun: false }));
  });
});
