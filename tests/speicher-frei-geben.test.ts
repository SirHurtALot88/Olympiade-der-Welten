import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Der Server räumt nur dann auf, wenn der Speicher knapp ist, und nie dicht hintereinander (ein Lauf hält ihn rund eine Sekunde an).
 * Und: `server.ts` und die Next-Routen laden die Module getrennt, die Spielstand-Ablage darf es trotzdem nur einmal geben.
 */
const speicher = vi.hoisted(() => ({ freiMb: 4000 }));

vi.mock("node:os", async (original) => ({
  ...(await original<typeof import("node:os")>()),
  freemem: () => speicher.freiMb * 1024 * 1024,
}));

const vorherGc = globalThis.gc;
const gc = vi.fn(() => {
  speicher.freiMb = 2200;
});
globalThis.gc = gc as unknown as typeof globalThis.gc;
afterAll(() => {
  globalThis.gc = vorherGc;
});

describe("speicher-frei-geben", () => {
  beforeEach(async () => {
    gc.mockClear();
    (await import("@/lib/persistence/speicher-frei-geben")).setzeAufraeumSperreZurueck();
  });

  it("räumt nicht auf, solange genug frei ist", async () => {
    const { freierSpeicherMb } = await import("@/lib/persistence/speicher-frei-geben");
    speicher.freiMb = 1500;
    expect(freierSpeicherMb(1300, 100_000)).toBe(1500);
    expect(gc).not.toHaveBeenCalled();
  });

  it("räumt bei Knappheit auf und danach 30 Sekunden lang nicht wieder", async () => {
    const { freierSpeicherMb } = await import("@/lib/persistence/speicher-frei-geben");
    speicher.freiMb = 700;
    expect(freierSpeicherMb(1300, 100_000)).toBe(2200);
    expect(gc).toHaveBeenCalledTimes(1);
    speicher.freiMb = 700;
    expect(freierSpeicherMb(1300, 110_000)).toBe(700);
    expect(gc).toHaveBeenCalledTimes(1);
    expect(freierSpeicherMb(1300, 140_000)).toBe(2200);
    expect(gc).toHaveBeenCalledTimes(2);
  });

  it("lässt sich mit OLY_SPEICHER_AUFRAEUMEN=aus abschalten", async () => {
    const { freierSpeicherMb } = await import("@/lib/persistence/speicher-frei-geben");
    speicher.freiMb = 700;
    vi.stubEnv("OLY_SPEICHER_AUFRAEUMEN", "aus");
    expect(freierSpeicherMb(1300, 100_000)).toBe(700);
    expect(gc).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});

describe("save-session-cache", () => {
  it("teilt die Ablage zwischen zwei getrennt geladenen Modulen", async () => {
    vi.resetModules();
    const eins = await import("@/lib/persistence/save-session-cache");
    vi.resetModules();
    const zwei = await import("@/lib/persistence/save-session-cache");
    expect(zwei).not.toBe(eins);
    eins.invalidateSaveSessionCache();
    eins.writeSaveSessionCache({ saveId: "a", updatedAt: "1", gameState: {} } as never, "s");
    expect(zwei.readSaveSessionCache("a", "1", "s")?.saveId).toBe("a");
    zwei.invalidateSaveSessionCache("a");
    expect(eins.readSaveSessionCache("a", "1", "s")).toBeNull();
  });
});
