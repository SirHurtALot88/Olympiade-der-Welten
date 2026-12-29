import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loreGruendeFuer } from "@/lib/beziehungen/lore-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { SPIELER_AUSGABE_AKTUELL, spielerAusgabeFuer } from "@/lib/players/spieler-ausgabe";
import { aendereEintrag } from "@/lib/werkstatt/ablage";
import { listeBestand } from "@/lib/werkstatt/bestand";
import { aendereEigene, legeNeueAn, loescheEigene } from "@/lib/werkstatt/eigene";
import { schalteFrei } from "@/lib/werkstatt/freigabe";
import { leseFreigaben, werkstattGruendeFuer, zuruecknehmen } from "@/lib/werkstatt/freigabe-ablage";
import { rechneVorschlag } from "@/lib/werkstatt/rechnung";

// Werkstatt Schritt 5 (26.12.): freigeschaltete Figuren kommen in NEUE Spiele, laufende bleiben unveraendert.
const vorher = { pfad: process.env.OLY_APP_SQLITE_PATH, stand: process.env.OLY_WERKSTATT_STAND };
let ordner = "";

beforeAll(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-werkstatt-frei-"));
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

function neuesSpiel(): { saveId: string; gameState: GameState } {
  const eingabe = { presetId: "solo_chris" as const, gameMode: "battle" as const, chrisTeamIds: ["M-M"], frankyTeamIds: [] };
  const vorschau = previewNewGameSetup(eingabe);
  const { save } = applyNewGameSetup({ ...eingabe, confirmToken: vorschau.confirmToken }, createPersistenceService());
  invalidateSaveSessionCache(save.saveId);
  return { saveId: save.saveId, gameState: createSaveRepository().getSaveById(save.saveId)!.gameState };
}
function lade(saveId: string) {
  invalidateSaveSessionCache(saveId);
  return createSaveRepository().getSaveById(saveId)!.gameState;
}
const abbild = (g: GameState) =>
  JSON.stringify({ spieler: g.players, baselines: (g.playerBaselines ?? []).map((b) => [b.playerId, b.checksum]), ausgabe: spielerAusgabeFuer(g), bez: g.seasonState.spielerBeziehungen });

const WERTE = {
  race: "Construct",
  alignment: "N-G",
  gender: "m",
  height: 2,
  subclasses: ["Scout", "Trickster"],
  traitsPositive: ["Fair"],
  traitsNegative: [],
  attributes: { power: 20, health: 25, stamina: 30, speed: 60, dexterity: 55, intelligence: 70, awareness: 50, determination: 45, will: 40, charisma: 35, spirit: 65, torment: 10 },
  kurztext: "Testfigur aus der Werkstatt, neugierig und flink.",
  kurzzeile: "Neu und flink",
  persoenlichkeit: { FUE: 91, AGG: 7 },
  start: { alter: 19, potenzial: "sehr hoch" as const, entwicklung: "blitz" as const },
};

describe("Werkstatt-Figuren freischalten", () => {
  it("neues Spiel hat Figur, Bild, Persoenlichkeit, Start und Beziehung; das alte Spiel bleibt gleich", async () => {
    const alt = neuesSpiel();
    const altAbbild = abbild(lade(alt.saveId));
    expect(spielerAusgabeFuer(alt.gameState)).toBe(SPIELER_AUSGABE_AKTUELL);

    // Eigene Figur: erst geprueft, dann freischaltbar.
    const eigen = legeNeueAn("chris");
    expect(aendereEigene(eigen.id, "speichern", { name: "Testfigur Zwirbel", werte: WERTE }, "chris").ok).toBe(true);
    expect(schalteFrei(eigen.id, "chris").ok).toBe(false);
    expect(aendereEigene(eigen.id, "geprueft", {}, "chris").ok).toBe(true);
    // Ralle, Rosi (Paar); PJ bleibt draussen, seine Beziehung wartet.
    expect(aendereEintrag("ralle", "geprueft", undefined, "chris").ok).toBe(true);
    expect(aendereEintrag("rosi", "geprueft", undefined, "chris").ok).toBe(true);
    for (const id of [eigen.id, "ralle", "rosi"]) expect(schalteFrei(id, "chris")).toMatchObject({ ok: true });

    const freigaben = leseFreigaben();
    const ralleId = freigaben.figuren.ralle!.playerId;
    const rosiId = freigaben.figuren.rosi!.playerId;
    const zwirbelId = freigaben.figuren[eigen.id]!.playerId;

    const neu = neuesSpiel();
    const geladen = lade(neu.saveId);
    expect(spielerAusgabeFuer(geladen)).toBe(SPIELER_AUSGABE_AKTUELL + freigaben.stand);
    expect(geladen.players).toHaveLength(alt.gameState.players.length + 3);
    // „Alle Spieler“ in der Werkstatt zählt genau die Spieler eines neuen Spiels, die neuen mit.
    const liste = listeBestand();
    expect(liste).toHaveLength(geladen.players.length);
    expect(liste.filter((s) => s.stand === "neu").map((s) => s.id).sort()).toEqual([eigen.id, "ralle", "rosi"].sort());
    expect(liste.find((s) => s.id === eigen.id)).toMatchObject({ name: "Testfigur Zwirbel", rasse: "Construct", groesse: 2 });

    const zwirbel = geladen.players.find((p) => p.id === zwirbelId)!;
    expect(zwirbel.name).toBe("Testfigur Zwirbel");
    expect(zwirbel.flavorDe).toBe(WERTE.kurztext);
    const werte = berechnePersoenlichkeitsWerte(zwirbel);
    expect([werte.FUE, werte.AGG]).toEqual([91, 7]);
    // Zahlen wie in der Werkstatt angezeigt.
    const rechnung = rechneVorschlag(WERTE);
    console.log("MW/Gehalt Werkstatt", rechnung.marktwert, rechnung.gehalt, "Spiel", zwirbel.marketValue, zwirbel.salaryDemand, "rating", zwirbel.rating);
    const lauf = geladen.playerLifecycle!.find((l) => l.playerId === zwirbelId)!;
    expect([lauf.alterBasis, lauf.entwicklung]).toEqual([19, "blitz"]);
    const talent = geladen.playerPotential!.find((p) => p.playerId === zwirbelId)!;
    console.log("Potenzial", talent.hiddenPotentialScore, talent.potentialBand);
    expect(talent.hiddenPotentialScore!).toBeGreaterThan(70);

    const ralle = geladen.players.find((p) => p.id === ralleId)!;
    expect(ralle.portraitUrl).toContain("/werkstatt-bilder/ralle.jpg");
    const netz = geladen.seasonState.spielerBeziehungen!.von;
    expect(netz[ralleId]![rosiId]).toBeTruthy();
    expect(netz[rosiId]![ralleId]).toBeTruthy();
    expect(Object.keys(netz[ralleId]!)).toEqual([rosiId]);
    expect(werkstattGruendeFuer(ralleId)[rosiId]).toContain("Paar");
    expect(loreGruendeFuer(ralleId)).toEqual({});
    console.log("Beziehung", netz[ralleId]![rosiId]);

    // Das alte Spiel ist exakt wie vorher, auch nach erneutem Speichern.
    createSaveRepository().saveGameState({ saveId: alt.saveId, gameState: lade(alt.saveId) });
    expect(abbild(lade(alt.saveId))).toBe(altAbbild);

    // Zuruecknehmen und Loeschen: das naechste Spiel ist wieder ohne, das vorige behaelt seine Figuren.
    zuruecknehmen("ralle");
    zuruecknehmen("rosi");
    loescheEigene(eigen.id);
    const danach = neuesSpiel();
    expect(danach.gameState.players).toHaveLength(alt.gameState.players.length);
    expect(lade(neu.saveId).players.some((p) => p.id === zwirbelId)).toBe(true);
  }, 600_000);

  it("ein vergebener Name laesst sich nicht freischalten", () => {
    const eigen = legeNeueAn("chris");
    aendereEigene(eigen.id, "speichern", { name: "Swiftfoot", werte: WERTE }, "chris");
    expect(schalteFrei(eigen.id, "chris").ok).toBe(false);
  }, 60_000);
});

describe("Größe in der Arena", () => {
  it("das Größen-Blatt gilt für alte Spieler, auch ohne Wert; nur unbekannte Namen nehmen die Größe am Spieler", async () => {
    const { getPlayerGroesse, stehtImGroessenBlatt } = await import("@/lib/data/playerSizeData");
    expect([stehtImGroessenBlatt("Rask"), getPlayerGroesse("Rask")]).toEqual([true, null]);
    expect(stehtImGroessenBlatt("Gibt Es Nicht 4711")).toBe(false);
  });
});
