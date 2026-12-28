/**
 * MARKTRUNDEN IM VORRAT (`lib/season/markt-vorrat.ts`): übernommen wird nur, was auf genau dem heutigen Stand gerechnet ist, und das
 * Ergebnis ist dasselbe wie ohne Vorrat. Läuft auf einer echten SQLite in einem Wegwerf-Ordner, samt Kindprozess.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

const ordner = mkdtempSync(path.join(tmpdir(), "oly-markt-vorrat-"));
process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "oly.sqlite");
process.env.OLY_MARKT_VORRAT = "an";

/** Ohne Zeitstempel, Zufallskennungen und Version. */
/** Stempel gelten von Anfang an, wie in einem neuen Spiel (sonst erst ab dem nächsten Spieltag). */
const vonAnfangAn = (g: GameState): GameState => {
  for (const feld of Object.values(g.seasonState as unknown as Record<string, { wechsel?: Array<{ ab: string | null }> }>)) {
    if (feld?.wechsel?.length) feld.wechsel = [{ ...feld.wechsel.at(-1)!, ab: null }];
  }
  return g;
};

const ohneZufall = (g: GameState) =>
  JSON.parse(
    JSON.stringify(g)
      .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "T")
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "U")
      .replace(/(?<=[-_:])1[78]\d{11}(?!\d)/g, "Z")
      .replace(/"(dauerMs|saveVersion)":\d+/g, '"$1":0'),
  ) as GameState;

describe("Marktrunden im Vorrat", () => {
  let saveId = "";

  beforeAll(async () => {
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    const { neueSpielStempel, alsPreseason } = await import("@/scripts/miss-markt-vorbereitung");
    const { stempleVerhandlungRegel } = await import("@/lib/resolve/verhandlung-regel");
    const { stempleTransferWechsel } = await import("@/lib/resolve/transfer-wechsel");
    const { stempleTransferImmer } = await import("@/lib/resolve/transfer-immer");
    const { stempleAngebotVorgang } = await import("@/lib/resolve/angebot-vorgang");
    const { stempleVerhandlungGeduldNeuesSpiel } = await import("@/lib/resolve/verhandlung-geduld");
    const { stempleVerhandlungSpielraumNeuesSpiel } = await import("@/lib/resolve/verhandlung-spielraum");
    const { stempleKiAngeboteNeuesSpiel } = await import("@/lib/resolve/ki-angebote");
    const { stempleKiKaeuferNeuesSpiel } = await import("@/lib/resolve/ki-kaeufer");
    const { stempleKaeuferGebot } = await import("@/lib/resolve/kaeufer-gebot");
    const persistence = createPersistenceService();
    const save = persistence.bootstrapSingleplayerSave().save;
    saveId = save.saveId;
    const gs = JSON.parse(JSON.stringify(save.gameState).replace(/season-1(?!\d)/g, "season-2").replace(/Season 1(?!\d)/g, "Season 2")) as GameState;
    const teamId = gs.teams[0]!.teamId;
    const mitMensch = {
      ...gs,
      scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"],
      seasonState: { ...gs.seasonState, teamControlSettings: { ...gs.seasonState.teamControlSettings, [teamId]: { ...gs.seasonState.teamControlSettings?.[teamId], teamId, controlMode: "manual" as const } } } as GameState["seasonState"],
    };
    persistence.saveSingleplayerState(saveId, alsPreseason(vonAnfangAn(structuredClone(stempleKaeuferGebot(stempleKiKaeuferNeuesSpiel(stempleKiAngeboteNeuesSpiel(stempleVerhandlungSpielraumNeuesSpiel(stempleVerhandlungGeduldNeuesSpiel(stempleAngebotVorgang(stempleTransferImmer(stempleTransferWechsel(stempleVerhandlungRegel(neueSpielStempel(mitMensch)))))))))))), 1), { status: save.status });
  }, 120_000);

  afterAll(() => rmSync(ordner, { recursive: true, force: true }));

  it("der Stand „alle fertig“ ist der, den der letzte Klick selbst baut", async () => {
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    const { standWennAlleFertig, naechsterMarktSchritt } = await import("@/lib/season/markt-vorrat-rechnung");
    const { kalenderHaltStand, meldeKalenderFertig } = await import("@/lib/season/kalender-halt");
    const gs = createPersistenceService().getSaveById(saveId)!.gameState;
    expect(naechsterMarktSchritt(gs)).toBe("runde1");
    const halt = kalenderHaltStand(gs)!;
    const offen = halt.menschen.filter((m) => m.status === "offen");
    expect(offen).toHaveLength(1);
    const klick = meldeKalenderFertig(gs, { teamId: offen[0]!.teamIds[0]!, wocheNr: halt.woche.nr, runde: 1 });
    expect(klick).toMatchObject({ ok: true, neueRunde: 2 });
    expect(standWennAlleFertig(gs)).toEqual(klick.ok ? klick.gameState : null);
  });

  it(
    "vorgerechnet im Kindprozess = beim Klick gerechnet; nach einem Schreiben dazwischen gilt der Vorrat nicht",
    async () => {
      const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
      const vorrat = await import("@/lib/season/markt-vorrat");
      const { standWennAlleFertig } = await import("@/lib/season/markt-vorrat-rechnung");
      const { kiMarktRunde } = await import("@/lib/ai/ki-markt-runde");
      const persistence = createPersistenceService();
      const fertig = vi.spyOn(console, "info");
      const rechneVor = async () => {
        const vorher = fertig.mock.calls.filter((c) => String(c[0]).includes("liegt bereit")).length;
        vorrat.beobachteMarkt(saveId);
        await vi.waitFor(() => expect(fertig.mock.calls.filter((c) => String(c[0]).includes("liegt bereit")).length).toBeGreaterThan(vorher), { timeout: 45_000, interval: 200 });
      };

      // Ein Gebot (hier: irgendein Schreiben) zwischen Vorrechnen und Klick: der Vorrat fällt weg, nichts geht verloren.
      await rechneVor();
      const stand = persistence.getSaveById(saveId)!.gameState;
      persistence.saveSingleplayerState(saveId, { ...stand, seasonState: { ...stand.seasonState, teamShortlists: { geaendert: true } } as unknown as GameState["seasonState"] });
      expect(vorrat.nimmMarktVorrat(saveId, "runde1")).toBeNull();

      await rechneVor();
      const basis = persistence.getSaveById(saveId)!;
      // Anderer Schritt als gerechnet: nichts übernehmen.
      expect(vorrat.nimmMarktVorrat(saveId, "runde2")).toBeNull();
      await rechneVor();
      const uebernommen = vorrat.nimmMarktVorrat(saveId, "runde1")!;
      expect(uebernommen).not.toBeNull();

      persistence.saveSingleplayerState(saveId, standWennAlleFertig(basis.gameState));
      kiMarktRunde({ saveId, persistence, schritt: "runde1" });
      const normal = persistence.getSaveById(saveId)!.gameState;
      persistence.saveSingleplayerState(saveId, basis.gameState);
      persistence.saveSingleplayerState(saveId, { ...uebernommen, saveVersion: persistence.getSaveById(saveId)!.gameState.saveVersion });
      expect(ohneZufall(persistence.getSaveById(saveId)!.gameState)).toEqual(ohneZufall(normal));
      expect(normal.seasonState.kiMarktRunden?.erledigt).toContain("runde1");
    },
    240_000,
  );
});
