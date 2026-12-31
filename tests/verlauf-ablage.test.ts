import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { entpackeVerlauf, packeVerlauf, verlaufAblageModus, verlaufFuerAblage } from "@/lib/persistence/verlauf-ablage";

const ratings = (basis: number) => Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`disziplin-${i}`, basis + i / 10]));

function eintrag(spieler: number, saison: number) {
  const vorher = {
    attributes: { power: 20 + saison, speed: 30.5, will: null },
    disciplineRatings: ratings(50 + saison),
    ovr: 48.28,
    mvs: 2,
    marketValue: saison === 1 ? 0 : 10 + saison - 1,
    salary: 1.41,
    bracket: "C",
  };
  return {
    eventId: `ev-${spieler}-${saison}`,
    seasonId: `season-${saison}`,
    teamId: "A-A",
    playerId: `player-${spieler}`,
    upgrades: saison === 2 ? [{ attribute: "power", steps: 1 }] : [],
    xpSpent: 0,
    lifetimeXPBefore: null,
    progressionSnapshotBefore: vorher,
    progressionSnapshotAfter: {
      ...vorher,
      attributes: { ...vorher.attributes, power: 21 + saison },
      disciplineRatings: ratings(51 + saison),
      marketValue: 10 + saison,
      marketValuePreview: 10 + saison,
      salaryPreview: null,
      bracketPreview: "B",
    },
    economyWarnings: ["contract_salary_locked", "renewal_salary_preview_only"],
    timestamp: "2026-12-31T03:29:37.160Z",
    source: "organic_season_progression",
    organicMeta: { trainingClass: "Tank", secondaryTrainingClass: null, netSetpoints: 0 },
  };
}

// Neue Eintraege stehen vorn, wie im Spiel.
const verlauf = () => [3, 2, 1].flatMap((saison) => Array.from({ length: 30 }, (_, spieler) => eintrag(spieler, saison)));

describe("Verlauf-Ablage: Codec", () => {
  it("gibt Zeichen fuer Zeichen dieselbe Liste zurueck und ist deutlich kleiner", () => {
    const voll = verlauf();
    const gepackt = JSON.stringify(packeVerlauf(voll));
    expect(JSON.stringify(entpackeVerlauf(JSON.parse(gepackt)))).toBe(JSON.stringify(voll));
    expect(gepackt.length).toBeLessThan(JSON.stringify(voll).length / 2);
  });

  it("vertraegt aeltere Eintraege ohne Abzuege, andere Schluesselreihenfolge und Sonderwerte", () => {
    const voll: unknown[] = [
      { eventId: "a", playerId: "p", progressionSnapshotAfter: { ovr: 1, bracket: "B" } },
      { playerId: "p", eventId: "b", progressionSnapshotBefore: { bracket: "B", ovr: 1 }, upgrades: [], x: undefined, y: NaN },
      { eventId: "c", progressionSnapshotBefore: {}, progressionSnapshotAfter: null },
    ];
    const zurueck = entpackeVerlauf(JSON.parse(JSON.stringify(packeVerlauf(voll))));
    expect(JSON.stringify(zurueck)).toBe(JSON.stringify(voll));
  });

  it("Eintraege teilen sich nach dem Entpacken keine Objekte", () => {
    const [neu] = entpackeVerlauf<ReturnType<typeof eintrag>>(packeVerlauf([eintrag(1, 1)]));
    expect(neu!.progressionSnapshotAfter.attributes).not.toBe(neu!.progressionSnapshotBefore.attributes);
    expect(neu!.economyWarnings).not.toBe(entpackeVerlauf<ReturnType<typeof eintrag>>(packeVerlauf([eintrag(1, 1)]))[0]!.economyWarnings);
  });

  it("Schalter `voll` schreibt die volle Liste, sonst kompakt", () => {
    expect(verlaufAblageModus({})).toBe("kompakt");
    expect(verlaufAblageModus({ OLY_VERLAUF_ABLAGE: " VOLL " })).toBe("voll");
    const voll = verlauf();
    expect(verlaufFuerAblage(voll, "voll")).toBe(voll);
    expect(verlaufFuerAblage(undefined, "kompakt")).toBeUndefined();
  });
});

describe("Verlauf-Ablage: Speichern und Laden ueber das Repository", () => {
  const alt = process.env.OLY_VERLAUF_ABLAGE;

  beforeEach(() => resetDatabaseForTests());

  afterEach(() => {
    if (alt === undefined) delete process.env.OLY_VERLAUF_ABLAGE;
    else process.env.OLY_VERLAUF_ABLAGE = alt;
    resetDatabaseForTests();
  });

  it("alter voller Stand wird gelesen, kompakt umgeschrieben und wieder zurueckgestellt, Feld fuer Feld gleich", () => {
    const persistence = createPersistenceService();
    const saveId = persistence.bootstrapSingleplayerSave().save.saveId;
    const abgelegt = () => {
      const zeile = getDatabase().prepare("SELECT payload_json FROM game_metadata WHERE save_id = ?").get(saveId) as { payload_json: string };
      return JSON.parse(zeile.payload_json).playerProgressionEvents;
    };
    const geladen = () => persistence.getSaveById(saveId)!.gameState;

    process.env.OLY_VERLAUF_ABLAGE = "voll";
    const gameState = createSingleplayerGameState();
    gameState.playerProgressionEvents = verlauf() as unknown as typeof gameState.playerProgressionEvents;
    persistence.saveSingleplayerState(saveId, gameState);
    expect(Array.isArray(abgelegt())).toBe(true);
    const soll = JSON.stringify(geladen().playerProgressionEvents);
    expect(soll).toBe(JSON.stringify(verlauf()));

    delete process.env.OLY_VERLAUF_ABLAGE;
    persistence.saveSingleplayerState(saveId, geladen());
    expect(abgelegt().kompakt).toBe(1);
    expect(JSON.stringify(geladen().playerProgressionEvents)).toBe(soll);

    process.env.OLY_VERLAUF_ABLAGE = "voll";
    persistence.saveSingleplayerState(saveId, geladen());
    expect(Array.isArray(abgelegt())).toBe(true);
    expect(JSON.stringify(geladen().playerProgressionEvents)).toBe(soll);
  });
});
