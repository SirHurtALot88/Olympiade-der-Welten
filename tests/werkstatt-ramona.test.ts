import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import loreQuelle from "@/data/source/spieler-lore.json";
import ramonaQuelle from "@/data/werkstatt/ramona-bestand.json";
import { loadImportedPlayerStats } from "@/lib/data/playerStatsAdapter";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { PERSOENLICHKEITS_WERTE, persoenlichkeitVon, type PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { aendereBestand, ladeBestandEintrag, listeBestand, zaehleOffene } from "@/lib/werkstatt/bestand";
import { mitGeaendertenSpielern } from "@/lib/werkstatt/freigabe-spiel";
import { werkstattListen } from "@/lib/werkstatt/listen";
import { mitRamonaPersoenlichkeit, ramonaOriginal, speichereRamonaOriginale, type RamonaEintrag } from "@/lib/werkstatt/ramona-bestand";
import { WERKSTATT_ATTRIBUTE } from "@/lib/werkstatt/typen";

// Prüft die Werkstatt selbst: ohne die gleichmäßige Verteilung neuer Spiele (die hat tests/attribut-verteilung.test.ts).
process.env.OLY_ATTRIBUT_VERTEILUNG = "alt";

// Ramonas Figuren im Bestand (27.12.). Alle Texte hier sind erfunden, nie echte Originale.
const vorher = { pfad: process.env.OLY_APP_SQLITE_PATH, stand: process.env.OLY_WERKSTATT_STAND };
let ordner = "";

beforeAll(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-werkstatt-ramona-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "data", "oly-app.sqlite");
  delete process.env.OLY_WERKSTATT_STAND;
  resetDatabaseForTests();
});

afterAll(() => {
  resetDatabaseForTests();
  process.env.OLY_APP_SQLITE_PATH = vorher.pfad;
  if (vorher.stand !== undefined) process.env.OLY_WERKSTATT_STAND = vorher.stand;
  fs.rmSync(ordner, { recursive: true, force: true });
});

const ramona = (ramonaQuelle as unknown as { spieler: Record<string, RamonaEintrag> }).spieler;
const liste = loadImportedPlayerStats();
const nachId = new Map(liste.map((p) => [p.id, p]));

const listen = werkstattListen();

describe("Ramonas Daten", () => {
  it("passen zur Spielerliste, liegen im Rahmen und haben ihren Kurztext", () => {
    const lore = (loreQuelle as { spieler: Record<string, { quelle?: string; text?: string }> }).spieler;
    for (const [id, e] of Object.entries(ramona)) {
      const p = nachId.get(id)!;
      expect(p?.name, id).toBe(e.name);
      expect(lore[id]!.quelle, e.name).toBe("ramona");
      for (const [achse, wert] of Object.entries(e.persoenlichkeit ?? {})) {
        expect(PERSOENLICHKEITS_WERTE as readonly string[], e.name).toContain(achse);
        expect(wert >= 1 && wert <= 99, `${e.name} ${achse}`).toBe(true);
      }
      for (const v of e.pruefen ?? []) {
        // Öffentliches Repo: nur Sätze aus unserem Kurztext oder eigene Worte, nie ein Auszug aus dem Original.
        expect(Boolean(v.zitat) !== Boolean(v.grund), e.name).toBe(true);
        if (v.zitat) expect(lore[id]!.text, e.name).toContain(v.zitat);
        const attribute = p.attributeSheetStats as unknown as Record<string, number>;
        if (v.feld === "gender") {
          expect([v.heute, ["m", "f", "n"].includes(String(v.vorschlag))], e.name).toEqual([p.gender, true]);
        } else if (v.feld === "traitsPositive" || v.feld === "traitsNegative") {
          expect(p[v.feld], e.name).toContain(v.heute);
          expect(p[v.feld], e.name).not.toContain(v.vorschlag);
          if (v.vorschlag) expect(Object.keys(v.feld === "traitsPositive" ? listen.guteTraits : listen.schlechteTraits), e.name).toContain(v.vorschlag);
        } else {
          expect(WERKSTATT_ATTRIBUTE as readonly string[], e.name).toContain(v.feld);
          expect(v.heute, `${e.name} ${v.feld}`).toBe(attribute[v.feld]);
          expect(Number(v.vorschlag) >= 1 && Number(v.vorschlag) <= 99, e.name).toBe(true);
        }
      }
    }
  });

  it("zeigt bei gekippten Charakteren den echten Wert von vorher, den neuen und einen Satz aus dem Kurztext", () => {
    const lore = (loreQuelle as { spieler: Record<string, { text?: string }> }).spieler;
    const mit = Object.entries(ramona).filter(([, e]) => e.charakter);
    expect(mit.length).toBeGreaterThan(40);
    for (const [id, e] of mit) {
      const vorherWerte = persoenlichkeitVon(nachId.get(id)!).werte;
      for (const v of e.charakter!) {
        const achse = v.feld as PersoenlichkeitsWert;
        expect([v.heute, v.vorschlag], `${e.name} ${achse}`).toEqual([vorherWerte[achse], e.persoenlichkeit![achse]]);
        expect(lore[id]!.text, e.name).toContain(v.zitat);
      }
    }
  });

  it("setzt nur eine fehlende Persönlichkeit", () => {
    const [id] = Object.entries(ramona).find(([, e]) => e.persoenlichkeit)!;
    const p = nachId.get(id)!;
    expect(mitRamonaPersoenlichkeit(p).persoenlichkeit).toEqual(ramona[id]!.persoenlichkeit);
    const eigen = { ...p, persoenlichkeit: { FUE: 10 } };
    expect(mitRamonaPersoenlichkeit(eigen)).toBe(eigen);
    const andere = liste.find((x) => !ramona[x.id])!;
    expect(mitRamonaPersoenlichkeit(andere)).toBe(andere);
  });
});

describe("Ramonas Figuren in der Werkstatt", () => {
  it("ein neues Spiel hat die Persönlichkeit, aber unveränderte Werte und Geschlecht", () => {
    const eingabe = { presetId: "solo_chris", gameMode: "battle", chrisTeamIds: ["M-M"], frankyTeamIds: [] } as unknown as NewGameSetupInput;
    const vorschau = previewNewGameSetup(eingabe);
    const { save } = applyNewGameSetup({ ...eingabe, confirmToken: vorschau.confirmToken }, createPersistenceService());
    invalidateSaveSessionCache(save.saveId);
    const spieler = new Map(createSaveRepository().getSaveById(save.saveId)!.gameState.players.map((p) => [p.id, p]));
    for (const [id, e] of Object.entries(ramona)) {
      const s = spieler.get(id)!;
      const alt = nachId.get(id)!;
      if (e.persoenlichkeit) expect(s.persoenlichkeit, e.name).toEqual(e.persoenlichkeit);
      expect(s.gender, e.name).toBe(alt.gender);
      for (const a of WERKSTATT_ATTRIBUTE) expect(s.attributeSheetStats![a], `${e.name} ${a}`).toBe(alt.attributeSheetStats![a]);
    }
  }, 300_000);

  it("Passt, So lassen wie bisher und Original: Entscheidung schaltet frei und leert die Prüfliste", () => {
    const wertId = Object.keys(ramona).find((id) => ramona[id]!.pruefen?.some((v) => v.feld !== "gender") && !ramona[id]!.charakter)!;
    const charId = Object.keys(ramona).find((id) => ramona[id]!.charakter && !ramona[id]!.pruefen)!;
    const zeile = (id: string) => listeBestand().find((s) => s.id === id)!;
    const offen = zaehleOffene();
    expect(offen).toBe(Object.values(ramona).filter((e) => e.pruefen || e.charakter).length);

    const eintrag = ladeBestandEintrag(wertId)!;
    expect(eintrag.von).toBe("Ramona");
    expect(eintrag.pruefen).toEqual(ramona[wertId]!.pruefen);
    const werte = structuredClone(eintrag.werte);
    for (const v of ramona[wertId]!.pruefen!) {
      if (v.feld === "traitsPositive" || v.feld === "traitsNegative") werte[v.feld] = werte[v.feld].flatMap((x) => (x !== v.heute ? [x] : v.vorschlag ? [String(v.vorschlag)] : []));
      else if (v.feld === "gender") werte.gender = String(v.vorschlag);
      else werte.attributes[v.feld as keyof typeof werte.attributes] = Number(v.vorschlag);
    }
    // Ein Entwurf allein lässt den Spieler auf der Liste.
    aendereBestand(wertId, "speichern", werte, "chris");
    expect([zeile(wertId).pruefen, zeile(wertId).stand]).toEqual([ramona[wertId]!.pruefen!.length, "geaendert"]);
    aendereBestand(wertId, "passt", werte, "chris");
    expect([zeile(wertId).pruefen, zeile(wertId).stand]).toEqual([0, "freigeschaltet"]);

    // Charakter bestätigen: nichts weicht ab, also gibt es auch nichts freizuschalten.
    const vorschlag = ladeBestandEintrag(charId)!.werte;
    aendereBestand(charId, "passt", vorschlag, "chris");
    expect([zeile(charId).pruefen, zeile(charId).stand]).toEqual([0, ""]);
    expect(zaehleOffene()).toBe(offen - 2);
    aendereBestand(charId, "original", undefined, "chris");

    // So lassen wie bisher: ohne die Achse rechnet das Spiel wieder den Wert von vorher.
    const bisher = structuredClone(vorschlag);
    for (const v of ramona[charId]!.charakter!) delete bisher.persoenlichkeit[v.feld as PersoenlichkeitsWert];
    aendereBestand(charId, "passt", bisher, "chris");
    expect(zeile(charId).stand).toBe("freigeschaltet");
    const imSpiel = persoenlichkeitVon(mitGeaendertenSpielern(liste).find((p) => p.id === charId)!).werte;
    for (const v of ramona[charId]!.charakter!) expect(imSpiel[v.feld as PersoenlichkeitsWert]).toBe(v.heute);

    aendereBestand(charId, "original", undefined, "chris");
    aendereBestand(wertId, "original", undefined, "chris");
    expect(zaehleOffene()).toBe(offen);
  }, 120_000);

  it("Originale: speichern, lesen, Falsches ablehnen", () => {
    const [id, zweite] = Object.keys(ramona);
    const ziel = path.join(ordner, "data", "werkstatt", "ramona-originale.json");
    expect(ramonaOriginal(id!)).toBe("");
    for (const falsch of [null, [], {}, { spieler: [] }, { spieler: {} }, { spieler: { "player-gibt-es-nicht": "x" } }, { spieler: { [id!]: 5 } }, { spieler: { [id!]: "x".repeat(20_001) } }]) {
      expect(speichereRamonaOriginale(falsch).ok).toBe(false);
    }
    expect(fs.existsSync(ziel)).toBe(false);
    expect(speichereRamonaOriginale({ spieler: { [id!]: "Erfundener Probetext." } })).toEqual({ ok: true, anzahl: 1 });
    expect(ramonaOriginal(id!)).toBe("Erfundener Probetext.");
    expect(ladeBestandEintrag(id!)!.originalText).toBe("Erfundener Probetext.");
    speichereRamonaOriginale({ spieler: { [zweite!]: "Noch ein erfundener Text." } });
    expect([ramonaOriginal(id!), ramonaOriginal(zweite!)]).toEqual(["", "Noch ein erfundener Text."]);
  });
});
