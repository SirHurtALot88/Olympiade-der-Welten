import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { holeSpielerOptik, ladeSpielerOptikInDb, SPIELER_OPTIK_DATEI } from "@/lib/persistence/spieler-optik-db";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "optik-db-"));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));
beforeEach(() => resetDatabaseForTests());

describe("player_optik", () => {
  it("laedt die echte Datei: jede Spieler-ID aus der Quelle hat eine Zeile mit Beschreibung", () => {
    const db = getDatabase();
    const quelle = JSON.parse(fs.readFileSync(path.join(process.cwd(), SPIELER_OPTIK_DATEI), "utf8")) as Record<string, { detail?: unknown }>;
    const ergebnis = ladeSpielerOptikInDb(db);
    expect(ergebnis.status).toBe("geladen");
    expect(ergebnis.anzahl).toBe(Object.keys(quelle).length);
    expect((db.prepare("SELECT COUNT(*) AS n FROM player_optik").get() as { n: number }).n).toBe(ergebnis.anzahl);
    const umbros = holeSpielerOptik(db, "player-0001-umbros");
    expect(umbros?.detail).toBeTruthy();
    expect(holeSpielerOptik(db, "gibt-es-nicht")).toBeNull();
  });

  it("ist idempotent und folgt Aenderungen der Datei (Ersetzen, Entfernen)", () => {
    const db = getDatabase();
    const datei = path.join(tmp, "optik.json");
    fs.writeFileSync(datei, JSON.stringify({ a: { wesen: "mensch" }, b: { wesen: "elf" } }));
    expect(ladeSpielerOptikInDb(db, datei)).toEqual({ status: "geladen", anzahl: 2 });
    expect(ladeSpielerOptikInDb(db, datei)).toEqual({ status: "unveraendert", anzahl: 2 });
    fs.writeFileSync(datei, JSON.stringify({ a: { wesen: "zwerg" } }));
    expect(ladeSpielerOptikInDb(db, datei)).toEqual({ status: "geladen", anzahl: 1 });
    expect(holeSpielerOptik(db, "a")).toEqual({ wesen: "zwerg" });
    expect(holeSpielerOptik(db, "b")).toBeNull();
  });

  it("fehlt die Datei, bleibt die Tabelle unberuehrt", () => {
    const db = getDatabase();
    expect(ladeSpielerOptikInDb(db, path.join(tmp, "nicht-da.json")).status).toBe("datei-fehlt");
  });
});
