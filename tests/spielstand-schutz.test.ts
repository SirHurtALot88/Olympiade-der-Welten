/**
 * SPIELSTAND-SCHUTZ (24.12., `lib/persistence/spielstand-schutz.ts`): zwei Schreiber allein, Speichern eines anderen Prozesses
 * zwischen Prüfen und Schreiben, Abbruch mitten im gebündelten Abschluss. Der Raum-Riegel steht in `koop-gleichzeitiges-schreiben.test.ts`.
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Das Protokoll liegt neben der Datenbank. Test-Datenbanken liegen alle direkt in /tmp, parallel laufende Dateien schrieben
// sonst in dasselbe Protokoll: deshalb ein eigenes Verzeichnis.
const eigenesVerzeichnis = mkdtempSync(path.join(os.tmpdir(), "oly-spielstand-schutz-"));
process.env.OLY_APP_SQLITE_PATH = path.join(eigenesVerzeichnis, "oly-schutz.sqlite");
afterAll(() => rmSync(eigenesVerzeichnis, { recursive: true, force: true }));

const geldAbgleich = vi.hoisted(() => ({ bricht: false }));
vi.mock("@/lib/market/transfer-geld-sofort", async (original) => {
  const echt = await original<typeof import("@/lib/market/transfer-geld-sofort")>();
  return {
    ...echt,
    gleicheTransferGeldAbUndSpeichere: (...args: Parameters<typeof echt.gleicheTransferGeldAbUndSpeichere>) => {
      if (geldAbgleich.bricht) throw new Error("abbruch_mitten_im_abschluss");
      return echt.gleicheTransferGeldAbUndSpeichere(...args);
    },
  };
});

const { gesammeltSpeichern } = await import("@/lib/persistence/gesammelt-speichern");
const { istKoopSchreibkonflikt } = await import("@/lib/persistence/koop-schreibkonflikt");
const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
const { createSaveRepository } = await import("@/lib/persistence/save-repository");
const { leseSpielstandSchutzMeldungen, spielstandSchutzProtokollPfad, spielstandSchutzStand } = await import("@/lib/persistence/spielstand-schutz");
const { getDatabasePath } = await import("@/lib/persistence/sqlite");
const { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } = await import("@/lib/season/matchday-progress-service");

const persistence = createPersistenceService();
let saveId = "";

const stand = () => persistence.getSaveById(saveId)!.gameState;
const aufDerPlatte = () => createSaveRepository().getSaveById(saveId)!.gameState;
type Stand = ReturnType<typeof stand>;
const mitKasse = (basis: Stand, index: number, cash: number): Stand => ({
  ...basis,
  teams: basis.teams.map((team, i) => (i === index ? { ...team, cash } : team)),
});

beforeAll(() => {
  const save = persistence.createFreshSeasonOneSave({ name: "Spielstand-Schutz" });
  persistence.saveSingleplayerState(save.saveId, save.gameState);
  saveId = save.saveId;
}, 120_000);

beforeEach(() => {
  rmSync(spielstandSchutzProtokollPfad(), { force: true });
  geldAbgleich.bricht = false;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Zwei Fenster lesen denselben Stand und speichern nacheinander. */
function zweiSchreiber(zweiteKasse = 222) {
  const erstes = stand();
  const zweites = stand();
  persistence.saveSingleplayerState(saveId, mitKasse(erstes, 0, 111));
  return () => persistence.saveSingleplayerState(saveId, mitKasse(zweites, 1, zweiteKasse));
}

describe("zwei Schreiber, allein", () => {
  it("beobachten (Standard): schreibt wie bisher und vermerkt den Fall", () => {
    zweiSchreiber()();
    expect(aufDerPlatte().teams[1]!.cash).toBe(222);
    expect(aufDerPlatte().teams[0]!.cash).not.toBe(111);
    expect(leseSpielstandSchutzMeldungen().map((m) => m.art)).toEqual(["veraltet"]);
    expect(spielstandSchutzStand()).toMatchObject({ stufe: "beobachten", meldungen: 1 });
  });

  it("scharf: der zweite wird abgewiesen, der erste bleibt stehen", () => {
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "scharf");
    const vorher = aufDerPlatte().teams[1]!.cash;
    const zweiter = zweiSchreiber(vorher + 1);
    let fehler: unknown = null;
    try {
      zweiter();
    } catch (error) {
      fehler = error;
    }
    expect(istKoopSchreibkonflikt(fehler)).toBe(true);
    expect(aufDerPlatte().teams[0]!.cash).toBe(111);
    expect(aufDerPlatte().teams[1]!.cash).toBe(vorher);
  });

  it("aus: wie vorher, ohne Vermerk", () => {
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "aus");
    zweiSchreiber()();
    expect(leseSpielstandSchutzMeldungen()).toEqual([]);
  });

  it("nacheinander gelesen und geschrieben: kein Vermerk", () => {
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "scharf");
    persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 1));
    persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 2));
    gesammeltSpeichern(saveId, () => {
      persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 3));
      persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 4));
    });
    expect(aufDerPlatte().teams[0]!.cash).toBe(4);
    expect(leseSpielstandSchutzMeldungen()).toEqual([]);
  });
});

describe("ein anderer Prozess speichert zwischen Pruefen und Schreiben", () => {
  /** Nur die Versionsspalte bewegen: der Sitzungs-Cache merkt davon nichts, erst die Pruefung in der Transaktion. */
  const andererProzess = () => {
    const zweite = new Database(getDatabasePath());
    zweite.prepare("UPDATE saves SET save_version = save_version + 1 WHERE save_id = ?").run(saveId);
    zweite.close();
  };

  it("scharf: nichts geschrieben", () => {
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "scharf");
    persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 10));
    const gelesen = stand();
    andererProzess();
    expect(() => persistence.saveSingleplayerState(saveId, mitKasse(gelesen, 0, 999))).toThrow(/stale_save_version/);
    const zweite = new Database(getDatabasePath(), { readonly: true });
    const zeile = zweite.prepare("SELECT save_version FROM saves WHERE save_id = ?").get(saveId) as { save_version: number };
    zweite.close();
    expect(zeile.save_version).toBe(gelesen.saveVersion! + 1);
    expect(leseSpielstandSchutzMeldungen().map((m) => m.art)).toEqual(["dazwischen"]);
    // Wieder gleichziehen fuer die folgenden Tests.
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "aus");
    persistence.saveSingleplayerState(saveId, stand());
  });

  it("beobachten: schreibt und vermerkt", () => {
    persistence.saveSingleplayerState(saveId, mitKasse(stand(), 0, 11));
    const gelesen = stand();
    andererProzess();
    persistence.saveSingleplayerState(saveId, mitKasse(gelesen, 0, 12));
    expect(aufDerPlatte().teams[0]!.cash).toBe(12);
    expect(leseSpielstandSchutzMeldungen().map((m) => m.art)).toEqual(["dazwischen"]);
  });
});

describe("Abbruch mitten im Abschluss", () => {
  /** Der laufende Spieltag ist gewertet, „Spieltag abschliessen“ ist also erlaubt. */
  function gewertet() {
    const gs = stand();
    const seasonId = gs.season.id;
    const matchdayId = gs.matchdayState.matchdayId;
    persistence.saveSingleplayerState(saveId, {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        matchdayResults: [{ id: `result-${matchdayId}`, seasonId, matchdayId } as never],
        disciplineResults: (["d1", "d2"] as const).map((disciplineSide) => ({ id: `${disciplineSide}-${matchdayId}`, matchdayResultId: `result-${matchdayId}`, disciplineSide }) as never),
        standingsApplyLogs: [
          {
            id: `audit-${matchdayId}`,
            saveId,
            seasonId,
            matchdayId,
            action: "apply",
            payload: { idempotencyKey: `standings-apply:${saveId}:${seasonId}:${matchdayId}`, totalTeams: 1, appliedTeams: 1, tieGroupsCount: 0, previewWarningsCount: 0 },
            createdAt: new Date().toISOString(),
          } as never,
        ],
      },
    });
    return { saveId, seasonId, matchdayId };
  }

  const abschliessen = (wahl: { saveId: string; seasonId: string; matchdayId: string }) =>
    executeMatchdayAdvance({ source: "sqlite", ...wahl, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN });

  it("scharf: nichts geschrieben, der Spieltag bleibt stehen", async () => {
    vi.stubEnv("OLY_SPIELSTAND_SCHUTZ", "scharf");
    const wahl = gewertet();
    const vorher = { version: aufDerPlatte().saveVersion, matchdayId: aufDerPlatte().matchdayState.matchdayId };
    geldAbgleich.bricht = true;
    await expect(abschliessen(wahl)).rejects.toThrow("abbruch_mitten_im_abschluss");
    expect({ version: aufDerPlatte().saveVersion, matchdayId: aufDerPlatte().matchdayState.matchdayId }).toEqual(vorher);
    expect(leseSpielstandSchutzMeldungen().map((m) => m.art)).toEqual(["abbruch"]);

    // Derselbe Klick noch einmal, ohne Stoerung: der Spieltag geht durch, ohne Fehlalarm.
    geldAbgleich.bricht = false;
    rmSync(spielstandSchutzProtokollPfad(), { force: true });
    const ergebnis = await abschliessen(wahl);
    expect(ergebnis.applied).toBe(true);
    expect(aufDerPlatte().matchdayState.matchdayId).not.toBe(vorher.matchdayId);
    expect(leseSpielstandSchutzMeldungen()).toEqual([]);
  }, 180_000);

  it("beobachten: wie bisher geschrieben, aber vermerkt", async () => {
    const wahl = gewertet();
    geldAbgleich.bricht = true;
    await expect(abschliessen(wahl)).rejects.toThrow("abbruch_mitten_im_abschluss");
    expect(aufDerPlatte().matchdayState.matchdayId).not.toBe(wahl.matchdayId);
    expect(leseSpielstandSchutzMeldungen().map((m) => m.art)).toEqual(["abbruch"]);
  }, 180_000);
});
