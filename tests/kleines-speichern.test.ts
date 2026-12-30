import { readFileSync, statSync, writeFileSync } from "node:fs";

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import { istKleineAenderung, speichereKleineAenderung } from "@/lib/persistence/kleines-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { readSaveSliceHeadProjection } from "@/lib/persistence/save-projection-read";
import { schreibeKleineAenderung } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { seasonDerivationsSidecarPath, writeSeasonDerivationsSidecar } from "@/lib/persistence/season-derivations-sidecar";
import { getDatabase } from "@/lib/persistence/sqlite";

/** Kleines Speichern (`lib/persistence/kleines-speichern.ts`): nur Gelesen-Marken, Tisch-Runden und Merkliste, alles andere geht den vollen Weg. */
const persistence = createPersistenceService();
let saveId = "";

const zeile = (tabelle: string) =>
  (getDatabase().prepare(`SELECT payload_json AS p FROM ${tabelle} WHERE save_id = ?`).get(saveId) as { p: string | Buffer }).p;
const kopf = () =>
  getDatabase().prepare("SELECT updated_at, save_version, content_signature FROM saves WHERE save_id = ?").get(saveId) as Record<string, unknown>;
const metadaten = () => JSON.parse(zeile("game_metadata") as string) as Record<string, unknown>;
const stand = () => persistence.getSaveById(saveId)!.gameState;
/** Wie nach einem Neustart: alles aus der Datenbank. */
const frisch = () => {
  invalidateSaveSessionCache();
  return stand();
};
const lies = (id: string, gameState: GameState = stand()) => setzeInboxGelesen(gameState, "besitzer", [id], true);

beforeAll(() => {
  saveId = persistence.createSave("kleines-speichern").saveId;
  // Zweimal voll speichern: danach ist alles angeglichen, was erst beim Schreiben dazukommt.
  persistence.saveSingleplayerState(saveId, stand());
}, 120_000);

afterEach(() => {
  delete process.env.OLY_KLEINES_SPEICHERN;
  getDatabase().exec("DROP TRIGGER IF EXISTS absturz");
});

describe("kleines Speichern", () => {
  it("schreibt nur Marke und Speicher-Nummer und ueberlebt einen Neustart", () => {
    const hauptstand = zeile("season_states");
    const version = stand().saveVersion!;
    const gespeichert = speichereKleineAenderung(persistence, saveId, lies("nachricht-1"));

    expect(gespeichert.gameState.saveVersion).toBe(version + 1);
    expect(kopf().save_version).toBe(version + 1);
    expect(zeile("season_states")).toEqual(hauptstand);
    expect(metadaten().postfachNachtrag).toBeTruthy();
    const danach = frisch();
    expect(danach.saveVersion).toBe(version + 1);
    expect(JSON.stringify(danach.seasonState.inboxGelesen)).toContain("nachricht-1");
    expect(JSON.stringify(readSaveSliceHeadProjection(saveId)!.seasonState.inboxGelesen)).toContain("nachricht-1");
  });

  it("liest danach dasselbe wie nach einem vollen Speichern", () => {
    const inhalt = (g: GameState) => JSON.stringify({ ...g, saveVersion: 0, scenarioMeta: undefined });
    speichereKleineAenderung(persistence, saveId, lies("gleich"));
    const klein = inhalt(frisch());
    persistence.saveSingleplayerState(saveId, stand());
    expect(inhalt(frisch())).toBe(klein);
  });

  it("der naechste volle Schreibvorgang nimmt die Marke in den Hauptspielstand und raeumt den Nachtrag weg", () => {
    speichereKleineAenderung(persistence, saveId, lies("nachricht-2"));
    persistence.saveSingleplayerState(saveId, stand());
    expect(metadaten().postfachNachtrag).toBeUndefined();
    expect(JSON.stringify(frisch().seasonState.inboxGelesen)).toContain("nachricht-2");
  });

  it("speichert eine Runde am Spieler-Tisch klein; Neustart und voller Schreibvorgang behalten sie", () => {
    const hauptstand = zeile("season_states");
    const spielerTisch = { "C-C|spieler": { seasonId: "season-1", geduld: 3 } } as unknown as GameState["seasonState"]["spielerTisch"];
    const version = stand().saveVersion!;
    speichereKleineAenderung(persistence, saveId, { ...stand(), seasonState: { ...stand().seasonState, spielerTisch } });
    expect(zeile("season_states")).toEqual(hauptstand);
    expect(frisch().saveVersion).toBe(version + 1);
    expect(stand().seasonState.spielerTisch).toEqual(spielerTisch);
    expect(readSaveSliceHeadProjection(saveId)!.seasonState.spielerTisch).toEqual(spielerTisch);
    persistence.saveSingleplayerState(saveId, stand());
    expect(metadaten().spielerTischNachtrag).toBeUndefined();
    expect(frisch().seasonState.spielerTisch).toEqual(spielerTisch);
  });

  it("speichert auch die Merkliste klein", () => {
    const hauptstand = zeile("season_states");
    const merkliste = [{ id: "stern" }] as unknown as GameState["merkliste"];
    speichereKleineAenderung(persistence, saveId, { ...stand(), merkliste });
    expect(zeile("season_states")).toEqual(hauptstand);
    expect(frisch().merkliste).toEqual(merkliste);
  });

  it("bricht es mittendrin ab, bleibt der alte bestaetigte Stand unveraendert", () => {
    speichereKleineAenderung(persistence, saveId, lies("vor-dem-absturz"));
    const vorher = { metadaten: zeile("game_metadata"), kopf: kopf() };
    // Der zweite Schritt der Transaktion scheitert, nachdem die Metadaten schon geaendert waren.
    getDatabase().exec("CREATE TRIGGER absturz BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT, 'absturz'); END");
    expect(() => speichereKleineAenderung(persistence, saveId, lies("nach-dem-absturz"))).toThrow("absturz");
    expect(zeile("game_metadata")).toEqual(vorher.metadaten);
    expect(kopf()).toEqual(vorher.kopf);
    const danach = JSON.stringify(frisch().seasonState.inboxGelesen);
    expect(danach).toContain("vor-dem-absturz");
    expect(danach).not.toContain("nach-dem-absturz");
  });

  it("schreibt nicht klein, wenn inzwischen jemand anderes gespeichert hat", () => {
    const alt = persistence.getSaveById(saveId)!;
    persistence.saveSingleplayerState(saveId, lies("von-anderswo"));
    const vorher = zeile("game_metadata");
    expect(schreibeKleineAenderung(alt, lies("zu-spaet", alt.gameState))).toBeNull();
    expect(zeile("game_metadata")).toEqual(vorher);
  });

  it("jede andere Aenderung geht den vollen Weg", () => {
    const vorher = stand();
    expect(istKleineAenderung(vorher, lies("x"))).toBe(true);
    const geld = { ...vorher, teams: vorher.teams.map((team, i) => (i === 0 ? { ...team, cash: team.cash + 1 } : team)) };
    expect(istKleineAenderung(vorher, geld)).toBe(false);
    expect(istKleineAenderung(vorher, { ...vorher, seasonState: { ...vorher.seasonState, lineupDrafts: [] } })).toBe(false);
    const hauptstand = zeile("season_states");
    speichereKleineAenderung(persistence, saveId, { ...geld, seasonState: lies("mit-geld").seasonState });
    expect(zeile("season_states")).not.toEqual(hauptstand);
    expect(frisch().teams[0]!.cash).toBe(geld.teams[0]!.cash);
  });

  it("Rueckweg OLY_KLEINES_SPEICHERN=aus schreibt wieder alles", () => {
    process.env.OLY_KLEINES_SPEICHERN = "aus";
    const hauptstand = zeile("season_states");
    speichereKleineAenderung(persistence, saveId, lies("alter-weg"));
    expect(zeile("season_states")).not.toEqual(hauptstand);
    expect(metadaten().postfachNachtrag).toBeUndefined();
  });
});

describe("weniger Arbeit je vollem Speichern", () => {
  it("schreibt die Ableitungs-Datei nur neu, wenn sich der Datensatz oder die Datei geaendert hat", () => {
    const record = { seasonId: "s", contentSignature: "a" } as never;
    writeSeasonDerivationsSidecar("sidecar-test", record);
    const pfad = seasonDerivationsSidecarPath("sidecar-test");
    const erster = statSync(pfad).mtimeMs;
    const schreiben = vi.spyOn(JSON, "stringify");
    writeSeasonDerivationsSidecar("sidecar-test", record);
    expect(schreiben).not.toHaveBeenCalled();
    schreiben.mockRestore();
    expect(statSync(pfad).mtimeMs).toBe(erster);
    writeFileSync(pfad, "fremd");
    writeSeasonDerivationsSidecar("sidecar-test", record);
    expect(readFileSync(pfad, "utf8")).toContain('"contentSignature":"a"');
  });
});
