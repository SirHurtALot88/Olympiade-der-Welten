import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SAVE_TABELLEN } from "@/lib/pc-abgleich/stand";
import { fuehreZusammen, LAUFENDE_ARTEN, leseSaisonChronik, mitChronikNachtrag, OEFFENTLICHE_ARTEN, WURZEL } from "@/lib/persistence/saison-chronik";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";

const vorherigerPfad = process.env.OLY_APP_SQLITE_PATH;
let ordner: string;

beforeEach(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "chronik-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "oly-app.sqlite");
  resetDatabaseForTests();
});

afterEach(() => {
  delete process.env.OLY_SAISON_CHRONIK;
  resetDatabaseForTests();
  process.env.OLY_APP_SQLITE_PATH = vorherigerPfad;
  fs.rmSync(ordner, { recursive: true, force: true });
});

const auftritt = (id: string, seasonId: string) => ({
  id,
  seasonId,
  playerId: "p1",
  teamId: "A-A",
  disciplineId: "tdm",
  scoreContribution: 4,
  finalPlayerScore: 55,
});

/** Stand mit zwei Auftritten in Saison 1; danach Saisonwechsel, bei dem die Liste leer ist. */
function spieleSaisonUndWechsle() {
  const repo = createPersistenceService();
  const speicher = createSaveRepository();
  const save = repo.createSave("Chronik");
  const erste = save.gameState.season.id;
  const mitSaison = speicher.saveGameState({
    saveId: save.saveId,
    name: save.name,
    status: save.status,
    gameState: {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        playerDisciplinePerformances: [auftritt("a1", erste), auftritt("a2", erste)] as never,
      },
    },
  });
  speicher.saveGameState({
    saveId: save.saveId,
    name: save.name,
    status: save.status,
    gameState: {
      ...mitSaison.gameState,
      season: { ...mitSaison.gameState.season, id: "season-2" },
      seasonState: { ...mitSaison.gameState.seasonState, seasonId: "season-2", playerDisciplinePerformances: [] },
    },
  });
  return { repo, saveId: save.saveId, erste };
}

const zeilenVon = (saveId: string, art: string) => leseSaisonChronik(getDatabase(), saveId, { art }).saisons.flatMap((s) => s.zeilen);

describe("Saison-Chronik", () => {
  it("Zusammenfuehren nimmt nie eine Zeile oder ein Feld weg", () => {
    const ergebnis = fuehreZusammen([{ id: "a", punkte: 1, wetter: "Regen" }, { id: "b" }], [{ id: "a", punkte: 2 }, { id: "c" }], ["id"]);
    expect(ergebnis).toEqual([{ id: "a", punkte: 2, wetter: "Regen" }, { id: "b" }, { id: "c" }]);
    // Ohne Kennung zaehlen zwei gleiche Ereignisse als zwei.
    expect(fuehreZusammen([{ x: 1 }, { x: 1 }], [{ x: 1 }])).toHaveLength(2);
  });

  it("Saisonwechsel behaelt alle Zeilen der alten Saison, samt Summen", () => {
    const { saveId, erste } = spieleSaisonUndWechsle();
    expect(zeilenVon(saveId, "auftritte").map((z) => z.id)).toEqual(["a1", "a2"]);
    expect(zeilenVon(saveId, "summen")).toEqual([
      { playerId: "p1", teamId: "A-A", disciplineId: "tdm", einsaetze: 2, punkte: 8, bestwert: 55 },
    ]);
    expect(leseSaisonChronik(getDatabase(), saveId, { art: "auftritte", seasonId: erste, playerId: "niemand" }).saisons[0]!.zeilen).toEqual([]);
  });

  it("gesammeltes Speichern verliert nichts, was im selben Block wieder wegfaellt", () => {
    const repo = createPersistenceService();
    const save = repo.createSave("Block");
    const mitVerlauf = (stand: typeof save.gameState, eintrag: string) => ({
      ...stand,
      seasonState: { ...stand.seasonState, klubHandel: { verlauf: [{ id: eintrag }], anrufe: [] } as never },
    });
    gesammeltSpeichern(save.saveId, () => {
      const erst = repo.saveSingleplayerState(save.saveId, mitVerlauf(repo.getSaveById(save.saveId)!.gameState, "v1"));
      repo.saveSingleplayerState(save.saveId, mitVerlauf(erst.gameState, "v2"));
    });
    expect(zeilenVon(save.saveId, "klubverlauf").map((z) => z.id).sort()).toEqual(["v1", "v2"]);
    expect("chronikNachtrag" in createSaveRepository().getSaveById(save.saveId)!.gameState.seasonState).toBe(false);
  });

  it("eine zurueckgenommene Buchung im Block wird keine Geschichte", () => {
    const repo = createPersistenceService();
    const save = repo.createSave("Zurueck");
    gesammeltSpeichern(save.saveId, () => {
      const davor = repo.getSaveById(save.saveId)!.gameState;
      const gebucht = repo.saveSingleplayerState(save.saveId, {
        ...davor,
        seasonState: { ...davor.seasonState, frustBuch: [{ seasonId: davor.season.id, playerId: "geplatzt" }] as never },
      });
      repo.saveSingleplayerState(save.saveId, { ...davor, saveVersion: gebucht.gameState.saveVersion }, { restoresPreviousState: true });
    });
    expect(zeilenVon(save.saveId, "frust")).toEqual([]);
  });

  it("legt beim ersten Mal auch den gespeicherten Stand ab, bevor der neue ihn ersetzt", () => {
    process.env.OLY_SAISON_CHRONIK = "aus";
    const repo = createPersistenceService();
    const speicher = createSaveRepository();
    const save = repo.createSave("Alt");
    const lege = (stand: typeof save.gameState, verlauf: Array<{ id: string }>) =>
      speicher.saveGameState({
        saveId: save.saveId,
        gameState: { ...stand, seasonState: { ...stand.seasonState, klubHandel: { verlauf, anrufe: [] } as never } },
      });
    const vorher = lege(save.gameState, [{ id: "alt" }]);
    delete process.env.OLY_SAISON_CHRONIK;
    lege(vorher.gameState, []);
    expect(zeilenVon(save.saveId, "klubverlauf").map((z) => z.id)).toEqual(["alt"]);
  });

  it("jede laufende Art hat einen Ort fuer den schnellen Vergleich", () => {
    const stand = (v: string) => ({ season: { id: "season-1" }, seasonState: { klubHandel: { verlauf: [{ id: v }] } } });
    expect(mitChronikNachtrag(stand("a"), stand("b")).seasonState).toHaveProperty("chronikNachtrag");
    expect(Object.keys(WURZEL).sort()).toEqual(Object.keys(LAUFENDE_ARTEN).sort());
  });

  it("Kopie nimmt die Chronik mit, Loeschen nimmt sie weg", () => {
    const { repo, saveId } = spieleSaisonUndWechsle();
    const kopie = repo.cloneSave(saveId, "Kopie");
    expect(zeilenVon(kopie.saveId, "auftritte")).toHaveLength(2);
    repo.deleteSave(saveId);
    expect(zeilenVon(saveId, "auftritte")).toHaveLength(0);
    expect(zeilenVon(kopie.saveId, "auftritte")).toHaveLength(2);
  });

  it("Schalter `aus` legt nichts ab", () => {
    process.env.OLY_SAISON_CHRONIK = "aus";
    const { saveId } = spieleSaisonUndWechsle();
    expect(zeilenVon(saveId, "auftritte")).toHaveLength(0);
  });

  it("reist beim PC-Abgleich mit und liefert nur freigegebene Arten aus", () => {
    expect(JSON.stringify(SAVE_TABELLEN)).toContain("saison_chronik");
    for (const art of ["spieler", "training", "form", "frust", "bestechung", "managererinnerungen"]) {
      expect(OEFFENTLICHE_ARTEN.has(art)).toBe(false);
    }
  });
});
