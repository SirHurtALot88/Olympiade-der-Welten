import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { loadSeedData } from "@/lib/data/dataAdapter";
import { darfSeiteNeuLaden, SpeicherWiederholung } from "@/lib/foundation/speicher-wiederholung";
import { uebernimmServerVersion } from "@/lib/foundation/server-version";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { compactFoundationInitialGameState } from "@/lib/persistence/foundation-initial-compact-state";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";

vi.mock("@/lib/auth/session", () => ({ resolveSessionOwnerId: async () => null, resolveAuthoritativeWriteOwnerId: async () => "user_local" }));

let route: typeof import("@/app/api/singleplayer-state/route");

beforeAll(async () => {
  route = await import("@/app/api/singleplayer-state/route");
}, 30_000);

// 02.01., Chris' PC: „Auto-Save … AbortError“, danach Konflikt auf Konflikt. Die Antwort ging verloren, geschrieben war trotzdem.
describe("Speichern, dessen Antwort nie ankommt", () => {
  beforeEach(() => resetDatabaseForTests());
  afterEach(() => resetDatabaseForTests());

  async function oeffne() {
    const repository = createSaveRepository();
    repository.createSaveFromSeed({ saveId: "va", name: "va", status: "archived", seedData: loadSeedData() });
    repository.setActiveSave("va", DEFAULT_ACTIVE_OWNER_ID);
    const lade = async () => (await (await route.GET(new Request("http://localhost/api/singleplayer-state?saveId=va&compact=foundation-initial"))).json()).save.gameState;
    await lade(); // erstes Laden darf noch nachreichen (Sponsor-Angebote)
    return await lade();
  }

  const speichere = async (stand: Awaited<ReturnType<typeof oeffne>>, sendung: ReturnType<SpeicherWiederholung["beginne"]>, name: string) => {
    const gameState = { ...stand, season: { ...stand.season, name } };
    const antwort = await route.PUT(
      new Request("http://localhost/api/singleplayer-state", {
        method: "PUT",
        body: JSON.stringify({ saveId: "va", gameState: compactFoundationInitialGameState(gameState), expectedSaveVersion: stand.saveVersion ?? 0, compactPut: true, ...sendung }),
      }),
    );
    return { status: antwort.status, daten: await antwort.json() };
  };
  const serverStand = () => createPersistenceService().getSaveById("va")!.gameState;

  it("nimmt das nächste Speichern an, und der Browser kennt danach wieder die richtige Nummer", async () => {
    const stand = await oeffne();
    const browser = new SpeicherWiederholung();
    expect((await speichere(stand, browser.beginne(), "erste Änderung")).status).toBe(200); // Antwort geht verloren
    expect((await speichere(stand, browser.beginne(), "zweite Änderung")).status).toBe(200); // auch diese
    const dritte = await speichere(stand, browser.beginne(), "dritte Änderung");
    expect(dritte.status).toBe(200);
    expect(serverStand().season.name).toBe("dritte Änderung");
    expect(uebernimmServerVersion(stand.saveVersion, dritte.daten.save.saveVersion, dritte.daten.vorherigeVersion)).toBe(serverStand().saveVersion);
  }, 90_000);

  it("überschreibt nie, was inzwischen jemand anders geschrieben hat", async () => {
    const stand = await oeffne();
    const browser = new SpeicherWiederholung();
    expect((await speichere(stand, browser.beginne(), "eigene Änderung")).status).toBe(200); // Antwort geht verloren
    const persistence = createPersistenceService();
    const fremd = persistence.getSaveById("va")!.gameState;
    persistence.saveSingleplayerState("va", { ...fremd, season: { ...fremd.season, name: "vom Mitspieler" } });
    expect((await speichere(stand, browser.beginne(), "veraltet")).status).toBe(409);
    expect(serverStand().season.name).toBe("vom Mitspieler");
    // Auch ein zweites Fenster mit altem Stand kennt die IDs nicht und bleibt draußen.
    expect((await speichere(stand, new SpeicherWiederholung().beginne(), "zweites Fenster")).status).toBe(409);
  }, 90_000);
});

describe("SpeicherWiederholung", () => {
  it("meldet den zweiten Konflikt in Folge und staffelt Versuche", () => {
    const w = new SpeicherWiederholung();
    expect(w.konflikt(w.beginne().schreibId)).toBe(false);
    expect(w.konflikt(w.beginne().schreibId)).toBe(true);
    w.gespeichert();
    expect(w.konflikt(w.beginne().schreibId)).toBe(false);
    expect([w.wartezeitNachFehler(), w.wartezeitNachFehler(), w.wartezeitNachFehler()]).toEqual([5_000, 10_000, 20_000]);
  });

  it("lädt die Seite höchstens einmal je Sperrzeit neu", () => {
    const werte = new Map<string, string>();
    const ablage = { getItem: (k: string) => werte.get(k) ?? null, setItem: (k: string, v: string) => void werte.set(k, v) };
    expect(darfSeiteNeuLaden(ablage, 1_000_000)).toBe(true);
    expect(darfSeiteNeuLaden(ablage, 1_060_000)).toBe(false);
    expect(darfSeiteNeuLaden(ablage, 1_400_000)).toBe(true);
  });
});
