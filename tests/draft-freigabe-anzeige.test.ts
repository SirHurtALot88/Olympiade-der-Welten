/**
 * Draft zeigt die Vorstands-Freigabe, nicht die Kasse (07.12., Chris: „das angezeigte budget stimmt also nicht mit dem
 * vereinbarten ueberein und muss dringend gefixt werden!“). Die Sicht rechnet `freigabeAbloese`/`maxAbloese` mit derselben
 * Grenze wie die harte Sperre im Kaufweg (`kaufRahmen`): gezeigt = gebucht.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-freigabe-${process.pid}-${Date.now()}.sqlite`);

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");
let finanz: typeof import("@/lib/finance/vorstand-budgetfreigabe");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  finanz = await import("@/lib/finance/vorstand-budgetfreigabe");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

/** Gibt dem Team `n` freie Spieler in den Kader (nur im Speicher) und setzt die Kasse. */
function mitKader(gs: GameState, teamId: string, n: number, cash: number): GameState {
  const belegt = new Set(gs.rosters.map((r) => r.playerId));
  const frei = gs.players.filter((p) => !belegt.has(p.id)).slice(0, n);
  const neu = frei.map((p, i) => ({ id: `test-${teamId}-${i}`, teamId, playerId: p.id, contractLength: 1, contractStatus: "active", salary: 1, upkeep: 0, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id }) as GameState["rosters"][number]);
  // Toepfe ab Saison 1 (Stempel `wirtschaftsRegeln.toepfeS1 = neu`, wie im Live-Spielstand): der Vorstand deckelt.
  const seasonId = gs.seasonState?.seasonId ?? gs.season.id;
  const regeln = { ...((gs.seasonState as { wirtschaftsRegeln?: object } | undefined)?.wirtschaftsRegeln ?? {}), seasonId, toepfeS1: "neu" };
  return {
    ...gs,
    seasonState: { ...gs.seasonState, wirtschaftsRegeln: regeln } as GameState["seasonState"],
    rosters: [...gs.rosters, ...neu],
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, cash } : t)),
  };
}

describe("Draft-Anzeige = Vorstands-Freigabe", () => {
  it("ab dem Pflichtkader: frei = min(Kasse, Freigabe), maxAbloese nie ueber der Freigabe", () => {
    const frisch = persistence.createFreshSeasonOneSave({ name: "draft-freigabe" });
    const saveId = frisch.saveId;
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 }, wahlOffen: false });
    const basis = persistence.getSaveById(saveId)!.gameState;
    const teamId = basis.teams.find((t) => basis.seasonState?.ligaDraft?.teams?.[t.teamId])!.teamId;
    const pflicht = finanz.kaufRahmen(basis, teamId).pflichtKader;
    const gs = mitKader(basis, teamId, pflicht + 1, 5_000);

    const rahmen = finanz.kaufRahmen(gs, teamId);
    const kader = gs.rosters.filter((r) => r.teamId === teamId).length;
    const sicht = ansicht.baueLigaDraftAnsicht({ gameState: gs, saveId, vorschau: 0, betrachterTeamId: teamId })!;
    const mein = sicht.mein!;
    expect(rahmen.gedeckelt).toBe(true);
    const vorstand = Math.max(rahmen.abloeseFrei, rahmen.grenzeFuer(kader, 0, 0).fee);
    expect(mein.freigabeAbloese).toBeCloseTo(Math.max(0, Math.min(5_000, vorstand)), 1);
    expect(mein.freigabeAbloese).toBeLessThan(mein.kasse);
    expect(mein.maxAbloese).toBeLessThanOrEqual(vorstand + 0.01);
    // 22.12.: die Kachel oben im Draft zeigt dieselbe „Transfer“-Zahl wie die Kopfzeile, nicht die Kasse.
    expect(mein.transferFrei).toBeCloseTo(rahmen.abloeseFrei, 1);
    expect(mein.budget?.transfer.frei).toBe(mein.transferFrei);
  });

  it("unter dem Pflichtkader: frei = Kasse (der Vorstand sperrt dort nie)", () => {
    const frisch = persistence.createFreshSeasonOneSave({ name: "draft-freigabe-2" });
    const saveId = frisch.saveId;
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 }, wahlOffen: false });
    const gs = persistence.getSaveById(saveId)!.gameState;
    const teamId = gs.teams.find((t) => gs.seasonState?.ligaDraft?.teams?.[t.teamId] && !gs.rosters.some((r) => r.teamId === t.teamId))!.teamId;
    const mein = ansicht.baueLigaDraftAnsicht({ gameState: gs, saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!;
    expect(mein.freigabeAbloese).toBe(mein.kasse);
    // Unter dem Pflichtkader begrenzt die Kasse samt Reserve, nicht der Topf.
    expect(mein.abloeseGrenzeArt).toBe("kasse");
    expect(mein.pflichtKader).toBe(finanz.kaufRahmen(gs, teamId).pflichtKader);
  });
});

describe("Fertig gemeldet: KI rechnet den Rest", () => {
  it("die Route startet nach „fertig“ den Hintergrundlauf, wenn kein Mensch mehr mitspielt", () => {
    const quelle = fs.readFileSync(path.join(process.cwd(), "app/api/draft/route.ts"), "utf8");
    const fall = quelle.slice(quelle.indexOf('case "fertig"'), quelle.indexOf('case "ueberspringen"'));
    expect(fall).toMatch(/spieltNochEinMensch\(draft\)/);
    expect(fall).toMatch(/laufeKiImHintergrund\(/);
  });
});
