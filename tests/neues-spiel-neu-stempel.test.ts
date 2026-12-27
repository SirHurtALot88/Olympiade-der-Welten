/**
 * NEUES SPIEL STEMPELT `neu` (21.12.): ein ueber `applyNewGameSetup` angelegtes Battle-Spiel traegt nach dem Speichern und Laden die Stempel `ligageld`, `lohnKlassen` und
 * `marktwertModell` mit `ursprung: "neu"` (Laden und Saisonwechsel schalten nie von `alt` auf `neu`; ohne diesen Weg blieben die drei Regeln in jedem echten neuen Spiel aus).
 * Mit dem Rueckweg `OLY_MARKTWERT=alt` startet ein neues Spiel `alt` (kein `ursprung`).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB = path.join(os.tmpdir(), `oly-neues-spiel-neu-stempel-${process.pid}-${Date.now()}.sqlite`);

let neuesSpiel: typeof import("@/lib/game/new-game-setup-service");
let persistence: import("@/lib/persistence/types").PersistenceService;

function legeAn(name: string) {
  const input = { presetId: "solo_1", gameMode: "battle", now: "2026-06-13T10:00:00.000Z", saveName: name } as never;
  const vorschau = neuesSpiel.buildNewGameStateFromBaseline(input);
  const ergebnis = neuesSpiel.applyNewGameSetup({ ...(input as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  return persistence.getSaveById(ergebnis.save.saveId)!.gameState.seasonState as never as Record<string, { wechsel?: Array<{ format: string }>; ursprung?: string } | undefined>;
}

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  delete process.env.OLY_MARKTWERT;
  neuesSpiel = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_MARKTWERT;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Neues Spiel stempelt neu", () => {
  it("Ligageld, Lohnklassen, Marktwert-Modell und eigene Sponsoren stehen nach dem Anlegen auf der neuen Regel", () => {
    const ss = legeAn("neu-stempel");
    // Das Ligageld heisst im Standard `laufend` (Bundesliga mit laufender Saison), die anderen `neu`.
    const soll: Record<string, string> = { ligageld: "laufend", lohnKlassen: "neu", marktwertModell: "neu", eigeneSponsoren: "neu", sponsorOhneRang: "neu", sponsorTreue: "neu", sponsorScheinZiel: "neu", startplatzLiga: "neu", saisonKalender: "neu", angebotsTisch: "neu" };
    for (const [feld, wert] of Object.entries(soll)) {
      expect(ss[feld]?.wechsel?.[0]?.format, feld).toBe(wert);
      expect(ss[feld]?.ursprung, feld).toBe(wert);
    }
  }, 120_000);

  it("Rueckweg OLY_MARKTWERT=alt: das neue Spiel startet alt", () => {
    process.env.OLY_MARKTWERT = "alt";
    const ss = legeAn("neu-stempel-alt");
    expect(ss.marktwertModell?.wechsel?.[0]?.format).toBe("alt");
    expect(ss.marktwertModell?.ursprung).toBeUndefined();
  }, 120_000);
});
