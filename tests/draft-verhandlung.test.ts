/**
 * VERHANDLUNG BEIM DRAFT-PICK (Stempel `draftVerhandlung`, `docs/regeln/draft-verhandlung.md`): Vorschau und Buchung gegen einen echten
 * Wegwerf-Spielstand, Absage und Sperre bis zum nächsten eigenen Zug.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { draftAbgesagteSpieler, merkeDraftAbsage } from "@/lib/draft/draft-verhandlung";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-verhandlung-${process.pid}-${Date.now()}.sqlite`);

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let markt: typeof import("@/lib/market/transfermarkt-local-service");
let saveId = "";
let teamId = "";
const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  markt = await import("@/lib/market/transfermarkt-local-service");
  persistence = createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ name: "draft-verhandlung" });
  saveId = frisch.saveId;
  teamId = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[teamId] = { ...settings[teamId]!, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, {
    ...frisch.gameState,
    seasonState: {
      ...frisch.gameState.seasonState,
      teamControlSettings: settings,
      draftLaufzeit: { seasonId: frisch.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never,
      handgeldRegel: { seasonId: frisch.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never,
      handgeldAufschlag: { seasonId: frisch.gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never,
      // Wie ein laufender Spielstand vor der Regel: noch ohne eigenen Stempel.
      draftVerhandlung: undefined,
    },
  });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [teamId], regeln: { maxRunden: 2, maxPicksJeTeam: 2 } });
  dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 });
}, 180_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Verhandlung beim Draft-Pick", () => {
  it("Vorschau: Draft-Preis ohne Handgeld, Forderung = Draft-Gehalt mal Länge, Lowball wird abgelehnt und blockiert", () => {
    const gs = lade();
    const lage = dienst.draftVerhandlungsLage(gs, teamId, "x");
    expect(lage?.darfPicken).toBe(true);
    const playerId = gs.seasonState.ligaDraft!.teams[teamId] ? vorschlag(gs) : "";
    const fest = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, draftLaufzeitPreis: true });
    // Ausgeglichene Vertragsform: eine vorne oder hinten lastige ändert die Forderung um wenige Prozent.
    const tisch = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, draftVerhandlung: true, contractShape: "balanced" });
    expect(tisch.purchasePrice).toBe(fest.purchasePrice);
    expect(tisch.handgeld ?? null).toBeNull();
    expect(tisch.expectedSalary!).toBeCloseTo(fest.offeredSalary!, 1);
    const lowball = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, draftVerhandlung: true, offeredSalary: tisch.expectedSalary! * 0.4 });
    expect(lowball.verdict).toBe("reject_lowball");
    expect(lowball.canBuy).toBe(false);
  }, 120_000);

  it("Absage: zweimal zu niedrig sperrt bis zum nächsten eigenen Zug, die Buchung lehnt ihn ab", () => {
    const gs = lade();
    const playerId = vorschlag(gs);
    const einmal = merkeDraftAbsage(gs.seasonState.ligaDraft!, teamId, playerId, "reject_lowball");
    expect(draftAbgesagteSpieler(einmal, teamId).has(playerId)).toBe(false);
    const zweimal = merkeDraftAbsage(einmal, teamId, playerId, "reject_lowball");
    expect(draftAbgesagteSpieler(zweimal, teamId).has(playerId)).toBe(true);
    persistence.saveSingleplayerState(saveId, { ...gs, seasonState: { ...gs.seasonState, ligaDraft: zweimal } });
    expect(dienst.draftVerhandlungsLage(lade(), teamId, playerId)!.sperren).toContain("spieler_abgesagt");
    expect(() => dienst.bucheMenschPick({ persistence, saveId, teamId, playerId, verhandelt: {} })).toThrow("spieler_abgesagt");
  }, 120_000);

  it("Nachkauf ohne Ausweg: haben alle Spieler abgesagt, gilt nichts als leistbar", () => {
    const gs = lade();
    expect(dienst.nichtsLeistbar(gs, teamId)).toBe(false);
    expect(dienst.nichtsLeistbar(gs, teamId, new Set(gs.players.map((p) => p.id)))).toBe(true);
  }, 120_000);

  it("Extra-Handgeld: nur das Extra wird fällig, zählt für die Zusage und wird gebucht; der Steckbrief liegt bei", () => {
    const gs = lade();
    const playerId = vorschlag(gs, draftAbgesagteSpieler(gs.seasonState.ligaDraft!, teamId));
    const ohne = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, draftVerhandlung: true });
    const mit = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, draftVerhandlung: true, handgeldAufschlag: 0.5 });
    expect(mit.handgeldAufschlagMoeglich).toBe(true);
    expect(mit.handgeld?.betrag).toBe(0.5);
    expect(mit.handgeld?.anteil).toBe(0);
    expect(mit.handgeldBonus!).toBeGreaterThan(0);
    expect(mit.cashAfter).toBeCloseTo(ohne.cashAfter! - 0.5, 2);
    expect(mit.draftSteckbrief?.staerke).not.toBeNull();
    // Ohne den Verhandlungstisch (Festkonditionen) bleibt ein Draft-Pick ohne Handgeld.
    expect(markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 2, handgeldAufschlag: 0.5 }).handgeld ?? null).toBeNull();
  }, 120_000);

  it("Einigung: gebucht wird genau das verhandelte Gehalt und die Länge; danach ist die Sperre weg", () => {
    const gs = lade();
    const abgesagt = draftAbgesagteSpieler(gs.seasonState.ligaDraft!, teamId);
    const playerId = vorschlag(gs, abgesagt);
    const forderung = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 3, draftVerhandlung: true }).expectedSalary!;
    const angebot = Math.round(forderung * 1.3 * 100) / 100;
    const vorschau = markt.previewLocalTransfermarktBuy({ ...basis(gs, playerId), contractLength: 3, draftVerhandlung: true, offeredSalary: angebot });
    expect(vorschau.canBuy).toBe(true);
    const pick = dienst.bucheMenschPick({ persistence, saveId, teamId, playerId, contractLength: 3, verhandelt: { offeredSalary: angebot, handgeldAufschlag: 0.5 } });
    const eintrag = lade().rosters.find((r) => r.playerId === playerId && r.teamId === teamId)!;
    expect(eintrag.contractLength).toBe(3);
    expect(eintrag.handgeld?.betrag).toBe(0.5);
    expect(pick.gehalt).toBe(vorschau.offeredSalary);
    expect(draftAbgesagteSpieler(lade().seasonState.ligaDraft!, teamId).size).toBe(0);
  }, 120_000);
});

/** Parameter der Kauf-Route für den Draft-Tisch. */
function basis(gs: GameState, playerId: string) {
  return { saveId, seasonId: gs.season.id, teamId, playerId, draftFestkonditionen: true, transferSource: "manual_transfermarkt_buy" };
}

/** Ein bezahlbarer Spieler aus der Mitte des Felds (kein Star, damit die Kasse reicht). */
function vorschlag(gs: GameState, ohne: ReadonlySet<string> = new Set()): string {
  const vergeben = new Set(gs.rosters.map((r) => r.playerId));
  const frei = gs.players.filter((p) => !vergeben.has(p.id) && !ohne.has(p.id) && (p.marketValue ?? 0) > 0).sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0));
  return frei[Math.floor(frei.length / 4)]!.id;
}
