/**
 * MARKTWERT IM DRAFT (M9, Chris 21.12.: der Draft zahlt nach dem EINEN Marktwert). Integration gegen einen echten Wegwerf-Spielstand:
 * ein neues Spiel mit Stempel `marktwertModell` = `neu` bucht Mensch- und KI-Picks zum Marktwert (nicht zum Leistungswert); die Ansicht zeigt dieselbe Zahl
 * (gezeigt = gebucht). Das Gehalt bleibt am Leistungswert (Grundgehalt mal Gehaltskurve). Der alte Stempel rechnet unveraendert mit dem Leistungswert.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const DB = path.join(os.tmpdir(), `oly-marktwert-draft-${process.pid}-${Date.now()}.sqlite`);
const REGELN = { maxRunden: 2, maxPicksJeTeam: 2 };

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");

function frischerSave(name: string, neu: boolean) {
  const frisch = persistence.createFreshSeasonOneSave({ name });
  const reichstes = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!;
  const menschTeamId = reichstes.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[menschTeamId] = { ...settings[menschTeamId]!, controlMode: "manual", ownerId: "user_local" };
  const basis: GameState = { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } };
  // Das Wegwerf-Saatspiel hat weder Alter noch Lebenslauf; wie im echten neuen Spiel (Kampfmodus) bekommen die Spieler ein Alter, sonst waere Marktwert = Leistungswert.
  const lebenslauf = basis.players.map((p, i) => ({ playerId: p.id, alterBasis: 19 + (i % 19), basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 }));
  const mitAlter = {
    ...basis,
    scenarioMeta: { ...(basis.scenarioMeta ?? {}), gameMode: "battle" },
    seasonState: { ...basis.seasonState, alterRegel: { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }] } },
    playerLifecycle: lebenslauf,
  } as never as GameState;
  // Das Saatspiel wurde beim Anlegen schon mit `alt` gestempelt (Lade-Stempel); ein echtes neues Spiel stempelt vorher. Also den Stempel entfernen und neu setzen.
  const { marktwertModell: _weg, ...restState } = mitAlter.seasonState as GameState["seasonState"] & { marktwertModell?: unknown };
  const ohneStempel = { ...mitAlter, seasonState: restState } as never as GameState;
  persistence.saveSingleplayerState(frisch.saveId, neu ? stempleMarktwertModellNeuesSpiel(ohneStempel) : mitAlter);
  return { saveId: frisch.saveId, menschTeamId, lade: (): GameState => persistence.getSaveById(frisch.saveId)!.gameState };
}

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  delete process.env.OLY_MARKTWERT;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

function mensch1(s: ReturnType<typeof frischerSave>) {
  dienst.starteLigaDraft({ persistence, saveId: s.saveId, selbstPickendeTeamIds: [s.menschTeamId], regeln: REGELN, wahlOffen: true });
  dienst.setzeMenschStartWahl({ persistence, saveId: s.saveId, teamId: s.menschTeamId, wahl: "spielen" });
  dienst.laufeKiZuege({ persistence, saveId: s.saveId, maxPicks: 500 });
  const gs = s.lade();
  const sicht = ansicht.baueLigaDraftAnsicht({ gameState: gs, saveId: s.saveId, betrachterTeamId: s.menschTeamId, vorschau: 0 })!;
  // Der erste Vorschlag, bei dem Marktwert und Leistungswert auseinanderliegen (sonst waere der Test blind); im alten Stempel gibt es keinen, dann der erste.
  const playerId =
    sicht.mein!.vorschlag.find((id) => Math.abs(sicht.spieler[id]!.marktwert - gs.players.find((p) => p.id === id)!.marketValue) > 0.01) ??
    sicht.mein!.vorschlag[0]!;
  const karte = sicht.spieler[playerId]!;
  const ergebnis = dienst.bucheMenschPick({ persistence, saveId: s.saveId, teamId: s.menschTeamId, playerId, erwarteteNr: sicht.stand });
  return { gs, playerId, karte, ergebnis };
}

describe("Draft zahlt den Marktwert (M9)", () => {
  it("neues Spiel: Ansicht und Buchung nennen den Marktwert, nicht den Leistungswert", () => {
    const s = frischerSave("mw-draft-neu", true);
    expect((s.lade().seasonState as { marktwertModell?: { ursprung?: string } }).marktwertModell?.ursprung).toBe("neu");
    const { gs, playerId, karte, ergebnis } = mensch1(s);
    const spieler = gs.players.find((p) => p.id === playerId)!;
    const mw = marktwertFuer(gs, spieler);
    expect(karte.marktwert).toBeCloseTo(mw, 6);
    expect(ergebnis.abloese).toBeCloseTo(karte.marktwert, 1);
    // der Marktwert weicht vom Leistungswert ab (Alter oder Potenzial zaehlen), sonst waere der Test blind
    expect(Math.abs(mw - spieler.marketValue)).toBeGreaterThan(0.01);
    // Gehalt unveraendert: die angezeigte Zahl wird gebucht
    expect(ergebnis.gehalt).toBeCloseTo(karte.gehalt, 2);
  }, 300_000);

  it("altes Spiel: Ablöse bleibt der Leistungswert", () => {
    const s = frischerSave("mw-draft-alt", false);
    const { gs, playerId, karte, ergebnis } = mensch1(s);
    const spieler = gs.players.find((p) => p.id === playerId)!;
    expect(karte.marktwert).toBeCloseTo(spieler.marketValue, 6);
    expect(ergebnis.abloese).toBeCloseTo(spieler.marketValue, 1);
  }, 300_000);
});
