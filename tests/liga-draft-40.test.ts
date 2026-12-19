/**
 * LIGA-DRAFT MIT 40 TEAMS — neues Spiel im Format 40 (OLY_LIGA_FORMAT=40), Draft fuer ALLE 40 Teams.
 * Kleine Regeln (2 Runden, 2 Picks), damit der Lauf in Sekunden bleibt. Gepinnt: 40 Sitze, Reihenfolge deckt alle 40
 * Teams ab, ein Durchlauf der ersten Runde gibt jedem Team genau einen Pick.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB = path.join(os.tmpdir(), `oly-liga-draft-40-${process.pid}-${Date.now()}.sqlite`);

describe("Liga-Draft mit 40 Teams", () => {
  let persistence: import("@/lib/persistence/types").PersistenceService;
  let dienst: typeof import("@/lib/draft/liga-draft-dienst");
  let saveId = "";

  beforeAll(async () => {
    process.env.OLY_APP_SQLITE_PATH = DB;
    process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
    process.env.OLY_LIGA_FORMAT = "40";
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    dienst = await import("@/lib/draft/liga-draft-dienst");
    persistence = createPersistenceService();
    saveId = persistence.createFreshSeasonOneSave({ name: "liga-draft-40" }).saveId;
  }, 120_000);

  afterAll(() => {
    delete process.env.OLY_LIGA_DRAFT_MODUS;
    delete process.env.OLY_LIGA_FORMAT;
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  it("der Draft hat 40 Sitze, die Reihenfolge deckt alle 40 Teams ab, die erste Runde gibt jedem einen Pick", () => {
    const gs = persistence.getSaveById(saveId)!.gameState;
    expect(gs.teams).toHaveLength(40);
    const draft = dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 } });
    expect(Object.keys(draft.teams)).toHaveLength(40);
    expect(new Set(draft.reihenfolge).size).toBe(40);
    const ergebnis = dienst.laufeKiZuege({ persistence, saveId, maxPicks: 40 });
    expect(ergebnis.eintraege).toHaveLength(40);
    const teamIds = ergebnis.eintraege.map((e) => (e as { teamId: string }).teamId);
    expect(new Set(teamIds).size).toBe(40);
  }, 300_000);
});
