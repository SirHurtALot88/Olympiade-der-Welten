import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Die Projektion merkt sich Saison-Kennung und Ableitungen, solange der gespeicherte Text gleich bleibt. Der Waechter:
 * jede Aenderung in der Datenbank kommt sofort an, auch eine, die weder `save_version` noch `updated_at` anfasst.
 */
describe("readPersistedSeasonDerivationsProjection", () => {
  const ordner = mkdtempSync(path.join(tmpdir(), "oly-projektion-"));
  const vorher = process.env.OLY_APP_SQLITE_PATH;

  beforeAll(() => {
    process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "test.sqlite");
  });
  afterAll(() => {
    if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
    else process.env.OLY_APP_SQLITE_PATH = vorher;
    rmSync(ordner, { recursive: true, force: true });
  });

  it("liefert nach jedem Schreiben den neuen Stand", async () => {
    const { getDatabase } = await import("@/lib/persistence/sqlite");
    const { readPersistedSeasonDerivationsProjection } = await import("@/lib/persistence/save-projection-read");
    const db = getDatabase();
    const ableitungen = (marke: string) => ({ seasonId: "season-1", contentSignature: "sig", ratingsByPlayerId: { [marke]: {} } });
    db.prepare(
      "INSERT INTO saves (save_id, name, status, created_at, updated_at, content_signature) VALUES ('s', 'n', 'active', 't', 't', 'sig')",
    ).run();
    db.prepare("INSERT INTO seasons (save_id, payload_json) VALUES ('s', ?)").run(JSON.stringify({ id: "season-1" }));
    db.prepare("INSERT INTO season_states (save_id, payload_json) VALUES ('s', ?)").run(
      JSON.stringify({ persistedSeasonDerivations: ableitungen("alt") }),
    );
    const marken = () => Object.keys(readPersistedSeasonDerivationsProjection("s")?.persistedSeasonDerivations?.ratingsByPlayerId ?? {});

    expect(marken()).toEqual(["alt"]);
    expect(marken()).toEqual(["alt"]);

    db.prepare("UPDATE season_states SET payload_json = ? WHERE save_id = 's'").run(
      JSON.stringify({ persistedSeasonDerivations: ableitungen("neu") }),
    );
    expect(marken()).toEqual(["neu"]);

    db.prepare("UPDATE seasons SET payload_json = ? WHERE save_id = 's'").run(JSON.stringify({ id: "season-2" }));
    expect(readPersistedSeasonDerivationsProjection("s")?.seasonId).toBe("season-2");
    expect(marken()).toEqual([]);

    db.prepare("DELETE FROM season_states WHERE save_id = 's'").run();
    expect(readPersistedSeasonDerivationsProjection("s")).toBeNull();
  });
});
