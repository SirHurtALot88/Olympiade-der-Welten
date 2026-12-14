import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BLOB_MINDESTGROESSE,
  blobAblageModus,
  dekodiereJsonSpalte,
  istGepackteZeile,
  kodiereJsonSpalte,
  parseJsonSpalte,
} from "@/lib/persistence/blob-ablage";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";

describe("Blob-Ablage (O25): Codec", () => {
  const gross = JSON.stringify({ liste: Array.from({ length: 5000 }, (_, i) => ({ id: `eintrag-${i}`, wert: i })) });

  it("Standard (leer) und unbekannter Wert packen, nur `text` schreibt Text (Rueckweg)", () => {
    expect(blobAblageModus({})).toBe("gz");
    expect(blobAblageModus({ OLY_BLOB_ABLAGE: "" })).toBe("gz");
    expect(blobAblageModus({ OLY_BLOB_ABLAGE: "unsinn" })).toBe("gz");
    expect(blobAblageModus({ OLY_BLOB_ABLAGE: " GZ " })).toBe("gz");
    expect(blobAblageModus({ OLY_BLOB_ABLAGE: "text" })).toBe("text");
    expect(blobAblageModus({ OLY_BLOB_ABLAGE: " TEXT " })).toBe("text");
    expect(kodiereJsonSpalte(gross, "text")).toBe(gross);
  });

  it("gz packt grosse Zeilen und liest sie verlustfrei zurueck", () => {
    expect(gross.length).toBeGreaterThan(BLOB_MINDESTGROESSE);
    const gepackt = kodiereJsonSpalte(gross, "gz");
    expect(typeof gepackt).not.toBe("string");
    expect(istGepackteZeile(gepackt)).toBe(true);
    expect((gepackt as Buffer).length).toBeLessThan(gross.length / 4);
    expect(dekodiereJsonSpalte(gepackt)).toBe(gross);
    expect(parseJsonSpalte(gepackt)).toEqual(JSON.parse(gross));
  });

  it("kleine Zeilen bleiben Text, auch mit gz", () => {
    expect(kodiereJsonSpalte('{"a":1}', "gz")).toBe('{"a":1}');
  });

  it("Text und BLOB ohne gzip-Kopf werden als Text gelesen", () => {
    expect(dekodiereJsonSpalte(gross)).toBe(gross);
    expect(dekodiereJsonSpalte(Buffer.from('{"a":"ä"}', "utf8"))).toBe('{"a":"ä"}');
  });
});

describe("Blob-Ablage (O25): Speichern und Laden ueber das Repository", () => {
  const altAblage = process.env.OLY_BLOB_ABLAGE;

  beforeEach(() => {
    resetDatabaseForTests();
  });

  afterEach(() => {
    if (altAblage === undefined) delete process.env.OLY_BLOB_ABLAGE;
    else process.env.OLY_BLOB_ABLAGE = altAblage;
    resetDatabaseForTests();
  });

  function speichereGross(modus: "gz" | "text" | "standard") {
    if (modus === "standard") delete process.env.OLY_BLOB_ABLAGE;
    else process.env.OLY_BLOB_ABLAGE = modus;
    const persistence = createPersistenceService();
    const erster = persistence.bootstrapSingleplayerSave();
    const gameState = createSingleplayerGameState();
    // Polster, damit die Zeile sicher ueber der Mindestgroesse liegt (das echte Live-Abbild ist 9 bis 17 MB gross).
    (gameState.seasonState as unknown as Record<string, unknown>).blobAblageTestPolster = Array.from(
      { length: 4000 },
      (_, i) => ({ id: `polster-${i}`, text: "Wiederholung ".repeat(4) }),
    );
    persistence.saveSingleplayerState(erster.save.saveId, gameState);
    return { persistence, saveId: erster.save.saveId };
  }

  function rohZeile(saveId: string) {
    return getDatabase().prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId) as {
      payload_json: string | Buffer;
    };
  }

  it("mit gz liegt season_states gepackt in der Datenbank und kommt beim Laden unveraendert zurueck", () => {
    const { persistence, saveId } = speichereGross("gz");
    const roh = rohZeile(saveId).payload_json;
    expect(typeof roh).not.toBe("string");
    expect(istGepackteZeile(roh)).toBe(true);

    const geladen = persistence.getSaveById(saveId);
    const polster = (geladen?.gameState.seasonState as unknown as Record<string, unknown>).blobAblageTestPolster as unknown[];
    expect(polster).toHaveLength(4000);
    // die kleinen Tabellen bleiben Text (json_extract in Aufbewahrung und Ueberschreiben)
    const meta = getDatabase().prepare("SELECT payload_json FROM game_metadata WHERE save_id = ?").get(saveId) as { payload_json: unknown };
    expect(typeof meta.payload_json).toBe("string");
  });

  it("ohne Schalter (Standard seit 14.12.) liegt der Spielstand gepackt, alter Text bleibt ladbar", () => {
    const { persistence, saveId } = speichereGross("standard");
    expect(istGepackteZeile(rohZeile(saveId).payload_json)).toBe(true);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState).toBeTruthy();
  });

  it("mit `text` bleibt es Text; ein spaeterer Wechsel auf gz und zurueck verliert nichts", () => {
    const { persistence, saveId } = speichereGross("text");
    expect(typeof rohZeile(saveId).payload_json).toBe("string");

    process.env.OLY_BLOB_ABLAGE = "gz";
    const alsText = persistence.getSaveById(saveId)!;
    persistence.saveSingleplayerState(saveId, alsText.gameState);
    expect(istGepackteZeile(rohZeile(saveId).payload_json)).toBe(true);

    process.env.OLY_BLOB_ABLAGE = "text";
    const alsGz = persistence.getSaveById(saveId)!;
    expect(alsGz.gameState.seasonState).toEqual(alsText.gameState.seasonState);
    persistence.saveSingleplayerState(saveId, alsGz.gameState);
    expect(typeof rohZeile(saveId).payload_json).toBe("string");
    expect(persistence.getSaveById(saveId)!.gameState.seasonState).toEqual(alsText.gameState.seasonState);
  });
});
