import { gunzipSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadSeedData } from "@/lib/data/dataAdapter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kasseStufenwert } from "@/lib/foundation/team-seiten-ansichten";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { foundationBrowserGepackteAntwort, foundationBrowserStateCacheStats } from "@/lib/persistence/foundation-browser-state-cache";
import {
  loadFoundationInitialPersistenceState,
  loadFoundationInitialPersistenceStateJson,
} from "@/lib/persistence/foundation-state-read";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";

/**
 * Zwischenspeicher fuer den Browser-Stand (Tempo-Check 16.12.): gleiche Aufrufe werden ohne Neuberechnung bedient, jeder
 * Schreibvorgang macht ihn ungueltig, und der Nebel (fremde Kassen nur als Stufe) gilt je Betrachter.
 */
describe("Zwischenspeicher Browser-Stand", () => {
  beforeEach(() => resetDatabaseForTests());
  afterEach(() => resetDatabaseForTests());

  function legeSpielstandAn(saveId: string) {
    const repository = createSaveRepository();
    const save = repository.createSaveFromSeed({ saveId, name: saveId, status: "archived", seedData: loadSeedData() });
    repository.setActiveSave(saveId, DEFAULT_ACTIVE_OWNER_ID);
    // Zwei Teams bekommen bekannte Kassen und je einen Besitzer (Chris, Franky).
    const [eigenesTeam, fremdesTeam] = save.gameState.teams;
    const ctrl = (teamId: string, ownerId: string) => ({ ...save.gameState.seasonState.teamControlSettings![teamId]!, teamId, controlMode: "manual" as const, ownerId, ownerSlot: ownerId });
    const gameState: GameState = {
      ...save.gameState,
      teams: save.gameState.teams.map((team) =>
        team.teamId === eigenesTeam!.teamId ? { ...team, cash: 45.67 } : team.teamId === fremdesTeam!.teamId ? { ...team, cash: 67.89 } : team,
      ),
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: {
          ...save.gameState.seasonState.teamControlSettings,
          [eigenesTeam!.teamId]: ctrl(eigenesTeam!.teamId, DEFAULT_ACTIVE_OWNER_ID),
          [fremdesTeam!.teamId]: ctrl(fremdesTeam!.teamId, FRANKY_OWNER_ID),
        },
      },
    };
    createPersistenceService().saveSingleplayerState(saveId, gameState);
    return { eigen: eigenesTeam!.teamId, fremd: fremdesTeam!.teamId, seasonId: save.gameState.season.id };
  }

  const kasse = (state: { save: { gameState: GameState } } | null, teamId: string) =>
    state!.save.gameState.teams.find((team) => team.teamId === teamId)!.cash;

  it(
    "gleicher Aufruf kommt aus dem Zwischenspeicher (dasselbe Objekt, derselbe Text), Objekt und Text sind gleich",
    () => {
      legeSpielstandAn("cache-treffer");
      loadFoundationInitialPersistenceState();
      const vorher = foundationBrowserStateCacheStats();

      const a = loadFoundationInitialPersistenceState();
      const b = loadFoundationInitialPersistenceState();
      expect(b!.save.gameState).toBe(a!.save.gameState);
      const nach = foundationBrowserStateCacheStats();
      expect(nach.fehlgriffe).toBe(vorher.fehlgriffe);
      expect(nach.treffer).toBe(vorher.treffer + 2);

      const text = loadFoundationInitialPersistenceStateJson()!;
      const gelesen = JSON.parse(text) as ReturnType<typeof loadFoundationInitialPersistenceState>;
      expect(foundationBrowserStateCacheStats().fehlgriffe).toBe(vorher.fehlgriffe);
      expect(gelesen!.save).toEqual(JSON.parse(JSON.stringify(a!.save)));
      expect(gelesen!.saves).toEqual(JSON.parse(JSON.stringify(a!.saves)));
      expect(gelesen!._meta.saveMode).toBe(a!._meta.saveMode);
      expect(loadFoundationInitialPersistenceStateJson()!.length).toBe(text.length);
    },
    60_000,
  );

  it(
    "jede Aenderung am Spielstand macht den Zwischenspeicher ungueltig",
    () => {
      const { eigen } = legeSpielstandAn("cache-aenderung");
      const davor = loadFoundationInitialPersistenceState();
      expect(kasse(davor, eigen)).toBe(45.67);
      expect(JSON.parse(loadFoundationInitialPersistenceStateJson()!).save.gameState.teams.find((t: { teamId: string }) => t.teamId === eigen).cash).toBe(45.67);

      const persistence = createPersistenceService();
      const aktuell = persistence.getSaveById("cache-aenderung")!.gameState;
      persistence.saveSingleplayerState("cache-aenderung", {
        ...aktuell,
        teams: aktuell.teams.map((team) => (team.teamId === eigen ? { ...team, cash: 88.12 } : team)),
      });

      const danach = loadFoundationInitialPersistenceState();
      expect(danach!.save.gameState).not.toBe(davor!.save.gameState);
      expect(kasse(danach, eigen)).toBe(88.12);
      const text = JSON.parse(loadFoundationInitialPersistenceStateJson()!);
      expect(text.save.gameState.teams.find((t: { teamId: string }) => t.teamId === eigen).cash).toBe(88.12);
    },
    60_000,
  );

  it(
    "Nebel bleibt je Betrachter: fremde Kasse nur als Stufe, eigene exakt, auch bei abwechselnden Aufrufen und im Text",
    () => {
      const { eigen, fremd, seasonId } = legeSpielstandAn("cache-nebel");
      const alsChris = () => loadFoundationInitialPersistenceState({ ownerId: DEFAULT_ACTIVE_OWNER_ID });
      const alsFranky = () => loadFoundationInitialPersistenceState({ ownerId: FRANKY_OWNER_ID });

      for (let runde = 0; runde < 2; runde += 1) {
        const chris = alsChris();
        const franky = alsFranky();
        expect(kasse(chris, eigen)).toBe(45.67);
        expect(kasse(chris, fremd)).toBe(kasseStufenwert(67.89, fremd, seasonId));
        expect(kasse(franky, fremd)).toBe(67.89);
        expect(kasse(franky, eigen)).toBe(kasseStufenwert(45.67, eigen, seasonId));
      }

      const textChris = loadFoundationInitialPersistenceStateJson({ ownerId: DEFAULT_ACTIVE_OWNER_ID })!;
      const textFranky = loadFoundationInitialPersistenceStateJson({ ownerId: FRANKY_OWNER_ID })!;
      expect(textChris).not.toContain('"cash":67.89');
      expect(textFranky).not.toContain('"cash":45.67');
      expect(textChris).toContain('"cash":45.67');
      expect(textFranky).toContain('"cash":67.89');
      // Wieder Chris: kein Rest vom Franky-Aufruf im Zwischenspeicher.
      // (`_meta.generatedAt` ist je Aufruf frisch, der Spielstand-Teil bleibt gleich.)
      expect(JSON.parse(loadFoundationInitialPersistenceStateJson({ ownerId: DEFAULT_ACTIVE_OWNER_ID })!).save).toEqual(JSON.parse(textChris).save);
    },
    60_000,
  );

  it("die gepackte Antwort wird je Stand, Betrachter und Rahmen einmal gepackt, nie fuer einen anderen wiederverwendet", async () => {
    const input = (ownerId: string, stand: GameState) => ({ quelle: stand, saveId: "gz", name: "gz", ownerId, erstellerId: null, zusatz: "gz-test" });
    legeSpielstandAn("cache-gepackt");
    const echt = createPersistenceService().getSaveById("cache-gepackt")!.gameState;
    const chris = input(DEFAULT_ACTIVE_OWNER_ID, echt);
    const erste = foundationBrowserGepackteAntwort(chris, "rahmen-a", () => ["eins"]);
    expect(foundationBrowserGepackteAntwort(chris, "rahmen-a", () => ["nie gebaut"])).toBe(erste);
    expect(gunzipSync(await erste).toString()).toBe("eins");
    // Anderer Rahmen (z. B. neue Spielstandliste), anderer Betrachter, neuer Stand: jeweils neu.
    expect(gunzipSync(await foundationBrowserGepackteAntwort(chris, "rahmen-b", () => ["zwei"])).toString()).toBe("zwei");
    expect(gunzipSync(await foundationBrowserGepackteAntwort(input(FRANKY_OWNER_ID, echt), "rahmen-b", () => ["drei"])).toString()).toBe("drei");
    expect(gunzipSync(await foundationBrowserGepackteAntwort(input(DEFAULT_ACTIVE_OWNER_ID, { ...echt }), "rahmen-b", () => ["vier"])).toString()).toBe("vier");
    // Grosse Texte gehen in Scheiben durch; ein Emoji auf der Schnittkante bleibt heil.
    const gross = "a".repeat((1 << 18) - 1) + "😀„x“".repeat(100_000);
    expect(gunzipSync(await foundationBrowserGepackteAntwort(chris, "rahmen-gross", () => ["{", gross, "}"])).toString()).toBe(`{${gross}}`);
  }, 60_000);
});
