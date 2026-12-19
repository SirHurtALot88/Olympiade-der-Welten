/**
 * DRAFT 19.12. (Chris): „wie viel Gehalt noch frei ist“ und der Regler Transfer ↔ Gehalt. Die Sicht (`mein.budget`) liest den
 * Vorstands-Stand, der Regler schreibt über `setzeUmschichtung` (Schreibweg `POST /api/finance/vorstand`): die Summe beider
 * Töpfe bleibt gleich, die Grenzen kommen vom Vorstand.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-regler-${process.pid}-${Date.now()}.sqlite`);

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");
let aktionen: typeof import("@/lib/finance/vorstand-budget-aktionen");
let finanz: typeof import("@/lib/finance/vorstand-budgetfreigabe");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  aktionen = await import("@/lib/finance/vorstand-budget-aktionen");
  finanz = await import("@/lib/finance/vorstand-budgetfreigabe");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

function mitDeckel(gs: GameState, stempel: "neu" | null): GameState {
  const seasonId = gs.seasonState?.seasonId ?? gs.season.id;
  const alt = (gs.seasonState as { wirtschaftsRegeln?: object } | undefined)?.wirtschaftsRegeln ?? {};
  const regeln = stempel ? { ...alt, seasonId, toepfeS1: stempel } : { ...alt, seasonId, toepfeS1: undefined };
  return { ...gs, seasonState: { ...gs.seasonState, wirtschaftsRegeln: regeln } as GameState["seasonState"] };
}

function startDraft(name: string) {
  const frisch = persistence.createFreshSeasonOneSave({ name });
  dienst.starteLigaDraft({ persistence, saveId: frisch.saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 }, wahlOffen: false });
  const gs = persistence.getSaveById(frisch.saveId)!.gameState;
  const teamId = gs.teams.find((t) => gs.seasonState?.ligaDraft?.teams?.[t.teamId])!.teamId;
  return { saveId: frisch.saveId, gs, teamId };
}

describe("Draft: Budget-Regler", () => {
  it("mit Vorstandsdeckel zeigt die Sicht beide Töpfe samt Reglergrenzen", () => {
    const { saveId, gs, teamId } = startDraft("draft-regler-1");
    const mein = ansicht.baueLigaDraftAnsicht({ gameState: mitDeckel(gs, "neu"), saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!;
    expect(mein.budget).not.toBeNull();
    const b = mein.budget!;
    expect(b.gehalt.gesamt).toBeGreaterThan(0);
    expect(b.umschichtung.bis).toBeGreaterThan(0);
    expect(b.umschichtung.von).toBeLessThanOrEqual(0);
    expect(b.umschichtung.aktuell).toBe(0);
  });

  it("ohne Deckel (Saison 1 ohne Stempel) gibt es keinen Regler", () => {
    const { saveId, gs, teamId } = startDraft("draft-regler-2");
    const mein = ansicht.baueLigaDraftAnsicht({ gameState: mitDeckel(gs, null), saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!;
    expect(mein.budget).toBeNull();
  });

  it("Verschieben erhält die Summe: +x Gehalt = −x Transfer, in beide Richtungen, und bleibt in den Grenzen", () => {
    const { saveId, gs, teamId } = startDraft("draft-regler-3");
    const basis = mitDeckel(gs, "neu");
    const vor = ansicht.baueLigaDraftAnsicht({ gameState: basis, saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!.budget!;
    const summeVor = vor.transfer.gesamt + vor.gehalt.gesamt;

    const hin = Math.min(1, vor.umschichtung.bis);
    const r1 = aktionen.setzeUmschichtung(basis, teamId, hin);
    expect(r1.ok).toBe(true);
    const nach = ansicht.baueLigaDraftAnsicht({ gameState: r1.gameState, saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!.budget!;
    expect(nach.gehalt.gesamt).toBeCloseTo(vor.gehalt.gesamt + hin, 1);
    expect(nach.transfer.gesamt).toBeCloseTo(vor.transfer.gesamt - hin, 1);
    expect(nach.transfer.gesamt + nach.gehalt.gesamt).toBeCloseTo(summeVor, 1);
    expect(nach.umschichtung.aktuell).toBeCloseTo(hin, 2);

    // Zurück in den Transfer: im Draft-Aufbau ist das Fenster offen.
    const zurueck = Math.max(-1, vor.umschichtung.von);
    const r2 = aktionen.setzeUmschichtung(basis, teamId, zurueck);
    expect(r2.ok).toBe(true);
    const nach2 = ansicht.baueLigaDraftAnsicht({ gameState: r2.gameState, saveId, vorschau: 0, betrachterTeamId: teamId })!.mein!.budget!;
    expect(nach2.transfer.gesamt + nach2.gehalt.gesamt).toBeCloseTo(summeVor, 1);

    // Über der Vorstandsgrenze: abgelehnt.
    const zuViel = aktionen.setzeUmschichtung(basis, teamId, vor.umschichtung.bis + 5);
    expect(zuViel.ok).toBe(false);
    expect(zuViel.reason).toBe("ueber_der_grenze");
  });

  it("Der Regler wirkt auf beide Deckel des Kaufwegs: die Grenze für den nächsten Kauf sinkt auf der gebenden Seite", () => {
    const { gs, teamId } = startDraft("draft-regler-4");
    const belegt = new Set(gs.rosters.map((r) => r.playerId));
    const pflicht = finanz.kaufRahmen(mitDeckel(gs, "neu"), teamId).pflichtKader;
    // Kader über dem Pflichtkader: dort greift der Vorstand (unter dem Pflichtkader sperrt er nie).
    const extra = gs.players.filter((p) => !belegt.has(p.id)).slice(0, Math.max(0, pflicht + 1 - gs.rosters.filter((r) => r.teamId === teamId).length));
    const kader = [...gs.rosters, ...extra.map((p, i) => ({ id: `rg-${i}`, teamId, playerId: p.id, contractLength: 1, contractStatus: "active", salary: 1, upkeep: 0, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id }) as GameState["rosters"][number])];
    const basis = mitDeckel({ ...gs, rosters: kader }, "neu");
    const n = kader.filter((r) => r.teamId === teamId).length;
    const vor = finanz.kaufRahmen(basis, teamId);
    const feeVor = Math.max(vor.abloeseFrei, vor.grenzeFuer(n, 0, 0).fee);
    const salVor = Math.max(vor.gehaltFrei, vor.grenzeFuer(n, 0, 0).salary);

    const x = Math.min(2, vor.stand.umschichten.moeglichBis);
    const r = aktionen.setzeUmschichtung(basis, teamId, x);
    expect(r.ok).toBe(true);
    const nach = finanz.kaufRahmen(r.gameState, teamId);
    const feeNach = Math.max(nach.abloeseFrei, nach.grenzeFuer(n, 0, 0).fee);
    const salNach = Math.max(nach.gehaltFrei, nach.grenzeFuer(n, 0, 0).salary);
    // Gebende Seite (Transfer) verliert, nehmende (Gehalt) gewinnt, jeweils um die Verschiebung; die Summe bleibt.
    expect(feeNach).toBeCloseTo(feeVor - x, 1);
    expect(salNach).toBeCloseTo(salVor + x, 1);
  });
});
