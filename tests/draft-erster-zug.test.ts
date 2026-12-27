/**
 * DER MENSCH BEKOMMT JEDEN EIGENEN ZUG (Haiku-Lauf 23.12.: „der erste eigene Zug R1-P2 wurde übergangen“).
 *
 * Ursache war keine verlorene Runde: „R1-P2“ ist der Stand des Drafts (P1 = Nula), der Mensch zog als reichstes Team zuletzt
 * (schwächstes Team zuerst, bei leeren Kadern entscheidet die Kasse). Gepinnt wird: die Sicht nennt den EIGENEN ersten Pick, und
 * über den ganzen Draft bekommt der Mensch in jeder Runde genau einen Zug, auch bei doppelten Klicks.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ersterEigenerPickText, rundePick } from "@/app/foundation/draft-modern/draft-format";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-erster-zug-${process.pid}-${Date.now()}.sqlite`);
const RUNDEN = 3;

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Mensch mit der meisten Kasse zieht zuletzt, aber jede Runde", () => {
  it("die Sicht nennt den eigenen Pick, und jede Runde endet beim Menschen genau einmal", () => {
    const frisch = persistence.createFreshSeasonOneSave({ name: "draft-erster-zug" });
    const saveId = frisch.saveId;
    const menschTeamId = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
    const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
    settings[menschTeamId] = { ...settings[menschTeamId]!, controlMode: "manual", ownerId: "user_local" };
    persistence.saveSingleplayerState(saveId, { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } });

    const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;
    const sicht = () => ansicht.baueLigaDraftAnsicht({ gameState: lade(), saveId, betrachterTeamId: menschTeamId, vorschau: 0, verlaufLimit: 0 })!;
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [menschTeamId], regeln: { maxRunden: RUNDEN, maxPicksJeTeam: RUNDEN }, wahlOffen: true });
    dienst.setzeMenschStartWahl({ persistence, saveId, teamId: menschTeamId, wahl: "spielen" });

    // Vor dem ersten Pick: der Draft steht bei Platz 1, der eigene Zug ist der letzte der Runde.
    const start = sicht();
    const teams = start.teams.length;
    expect(start.naechste[0]!.platz).toBe(1);
    expect(start.mein!.naechsterZug).toEqual({ runde: 1, platz: teams });
    expect(start.mein!.picksBisZug).toBe(teams - 1);
    const eigen = rundePick(start.mein!.naechsterZug!, start.anzeigeVersatz);
    const stelle = start.mein!.naechsterZug!.platz + start.anzeigeVersatz;
    expect(eigen).toBe(`R1-P${stelle}`);
    expect(ersterEigenerPickText(start)).toBe(`Dein erster Pick ist Pick ${stelle} in Runde 1`);

    const runden: number[] = [];
    for (let schutz = 0; schutz <= RUNDEN; schutz += 1) {
      // „Vor zu meinem Pick“, zweimal hintereinander: der zweite Klick rechnet nichts und überspringt nichts.
      const lauf = dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 });
      if (lauf.halt === "draft_vorbei") break;
      expect(lauf.halt).toBe("mensch_am_zug");
      const nochmal = dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 });
      expect(nochmal.eintraege).toHaveLength(0);
      expect(nochmal.halt).toBe("mensch_am_zug");

      const dran = sicht();
      expect(dran.mein!.amZug).toBe(true);
      expect(dran.mein!.picksBisZug).toBe(0);
      expect(ersterEigenerPickText(dran)).toContain("Du ziehst als Erstes");
      const pick = () => dienst.bucheMenschPick({ persistence, saveId, teamId: menschTeamId, playerId: dran.mein!.vorschlag[0]!, erwarteteNr: dran.stand });
      pick();
      // Doppelklick mit demselben Stand: abgelehnt, nichts doppelt gebucht.
      expect(pick).toThrow("draft_stand_veraltet");
      runden.push(dran.runde);
    }

    expect(runden).toEqual(Array.from({ length: RUNDEN }, (_, i) => i + 1));
    expect(lade().rosters.filter((r) => r.teamId === menschTeamId)).toHaveLength(RUNDEN);
    expect(lade().seasonState.ligaDraft!.status).toBe("fertig");
  }, 600_000);
});

describe("Startwahl-Dialog", () => {
  it("nennt den eigenen ersten Pick statt des Draft-Stands", async () => {
    const { StartWahlDialog } = await import("@/app/foundation/draft-modern/DraftHinweis");
    const html = renderToStaticMarkup(
      createElement(StartWahlDialog, {
        nr: "R1-P2", teams: 41, maxRunden: 18, sonderPick: true, meinPick: "Dein erster Pick ist Pick 38 in Runde 1",
        busy: false, fehler: null, onWahl: () => undefined, onSpaeter: () => undefined,
      }),
    );
    expect(html).toContain("Dein erster Pick ist Pick 38 in Runde 1.");
    expect(html).toContain("Runde 1 hat 41 Picks, es gibt bis zu 18 Runden.");
    expect(html).toContain("Nula ist das Maskottchen von Project Suicide:");
    expect(html).not.toContain("R1-P2");
  });
});
