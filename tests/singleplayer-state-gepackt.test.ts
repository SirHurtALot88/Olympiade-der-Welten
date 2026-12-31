import { gunzipSync } from "node:zlib";

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { loadSeedData } from "@/lib/data/dataAdapter";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { GEPACKT_ANTWORTKOPF, GEPACKT_MOEGLICH_ANFRAGEKOPF } from "@/lib/server/gepackte-antwort";

vi.mock("@/lib/auth/session", () => ({ resolveSessionOwnerId: async () => null }));

let GET: typeof import("@/app/api/singleplayer-state/route").GET;

beforeAll(async () => {
  ({ GET } = await import("@/app/api/singleplayer-state/route"));
}, 30000);

// Die aufgehobene gzip-Antwort (31.12.): gleicher Inhalt wie ungepackt, nach jedem Speichern sofort der neue Stand.
describe("GET /api/singleplayer-state gepackt", () => {
  beforeEach(() => resetDatabaseForTests());
  afterEach(() => resetDatabaseForTests());

  const hole = async (acceptEncoding?: string, ueberHuelle = true) => {
    const headers: Record<string, string> = {};
    if (acceptEncoding) headers["accept-encoding"] = acceptEncoding;
    if (ueberHuelle) headers[GEPACKT_MOEGLICH_ANFRAGEKOPF] = "1";
    const antwort = await GET(new Request("http://localhost/api/singleplayer-state?compact=foundation-initial", { headers }));
    const gepackt = antwort.headers.get(GEPACKT_ANTWORTKOPF) === "gzip";
    const bytes = Buffer.from(await antwort.arrayBuffer());
    return { gepackt, daten: JSON.parse((gepackt ? gunzipSync(bytes) : bytes).toString()) };
  };

  it("liefert gepackt dasselbe wie ungepackt und nach einer Aenderung den neuen Stand", async () => {
    const repository = createSaveRepository();
    repository.createSaveFromSeed({ saveId: "gz", name: "gz", status: "archived", seedData: loadSeedData() });
    repository.setActiveSave("gz", DEFAULT_ACTIVE_OWNER_ID);
    await hole(); // erstes Laden darf noch nachreichen (Sponsor-Angebote)

    const klar = await hole();
    const gz = await hole("gzip, deflate, br");
    expect(klar.gepackt).toBe(false);
    expect(gz.gepackt).toBe(true);
    expect(gz.daten.save).toEqual(klar.daten.save);
    expect(gz.daten.saves).toEqual(klar.daten.saves);
    expect((await hole("gzip;q=0")).gepackt).toBe(false);
    expect((await hole("gzip", false)).gepackt).toBe(false);

    const persistence = createPersistenceService();
    const stand = persistence.getSaveById("gz")!.gameState;
    persistence.saveSingleplayerState("gz", { ...stand, season: { ...stand.season, name: "Neu gespeichert" } });
    expect((await hole("gzip")).daten.save.gameState.season.name).toBe("Neu gespeichert");
  }, 90_000);
});
