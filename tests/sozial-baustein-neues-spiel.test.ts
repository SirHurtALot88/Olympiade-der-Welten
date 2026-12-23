/**
 * Sozial-Baustein (23.12.): ein ueber den normalen Weg angelegtes neues Spiel bekommt die Freund- und Rivalen-Wirkung wirklich, und sie
 * kommt auf allen Wegen am Motor an (Anzeige in der Arena, Buchung des Spieltags, nach dem Speichern und Laden).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { beziehungFuer } from "@/lib/beziehungen/spieler-beziehungen";
import { bahnPodFormatUmschlag } from "@/lib/battle/arena-headless-runner";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { sozialBausteinFuer } from "@/lib/resolve/sozial-baustein";
import { verletzungsMomentAktivFuer } from "@/lib/resolve/verletzungs-moment";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";

const DB = path.join(os.tmpdir(), `oly-sozial-neu-${process.pid}-${Date.now()}.sqlite`);
const ENV = ["OLY_APP_SQLITE_PATH", "OLY_SOZIAL_BAUSTEIN", "NEXT_PUBLIC_OLY_SOZIAL_BAUSTEIN", "OLY_SPIELER_BEZIEHUNGEN"] as const;
const vorher: Record<string, string | undefined> = {};

describe("Sozial-Baustein im neuen Spiel", () => {
  let dienst: typeof import("@/lib/game/new-game-setup-service");
  let persistence: import("@/lib/persistence/types").PersistenceService;

  beforeAll(async () => {
    for (const n of ENV) {
      vorher[n] = process.env[n];
      delete process.env[n];
    }
    process.env.OLY_APP_SQLITE_PATH = DB;
    dienst = await import("@/lib/game/new-game-setup-service");
    persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  }, 120_000);

  afterAll(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  it.each([
    ["Assistent Neues Spiel", () => {
      const eingabe = { presetId: "solo_1", gameMode: "battle" } as const;
      return dienst.applyNewGameSetup({ ...eingabe, confirmToken: dienst.previewNewGameSetup(eingabe).confirmToken }, persistence).save.saveId;
    }],
    ["Schnellstart im Cockpit", () => dienst.createSchnellstartSave({ name: "Sozial" }, persistence).saveId],
  ])("%s, gespeichert und neu geladen: Stempel, Beziehungen und Umschlag stehen auf allen Wegen", (_weg, anlegen) => {
    const gs = persistence.getSaveById(anlegen())!.gameState;
    const md = gs.matchdayState?.matchdayId ?? gs.season.matchdayIds[0]!;

    expect(sozialBausteinFuer(gs, md)).toBe("neu");
    // Ohne diese zweite Regel haette kein Spieler eine Beziehung im Motor, der Stempel liefe leer.
    expect(spielerBeziehungenRegelAktivFuer(gs)).toBe(true);
    for (const disziplin of ["time-trial", "takeshis-castle", "gewichtheben", "breaking", "mini-dm", "staffel", "alle"]) {
      expect(arenaFormatByDisciplineId(gs, md, disziplin)?.sozialBaustein, `Anzeige und Buchung: ${disziplin}`).toBe("neu");
    }
    expect(bahnPodFormatUmschlag(gs, "takeshis-castle", md), "Buchung in der Vierergruppe").toMatchObject({ sozialBaustein: "neu" });
    expect(bahnPodFormatUmschlag(gs, "staffel", md), "Buchung der Staffel").toMatchObject({ sozialBaustein: "neu" });
    // Verletzung als Moment: auch dieser Stempel steht in einem normal angelegten neuen Spiel.
    expect(verletzungsMomentAktivFuer(gs, md)).toBe(true);
    const stand = gs.seasonState.spielerBeziehungen;
    const paare = Object.entries(stand?.von ?? {}).flatMap(([a, q]) => Object.keys(q).filter((b) => Math.abs(beziehungFuer(stand, a, b)) >= 30));
    console.log(`Beziehungen ab Rivale/Freund beim Start (gerichtet): ${paare.length}`);
  }, 180_000);
});
