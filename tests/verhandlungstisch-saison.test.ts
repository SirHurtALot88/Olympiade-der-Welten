/**
 * VERHANDLUNGSTISCH IN DER SAISON (24.12.): am echten neuen Spiel. Gezeigt = gebucht, ein Gespräch je Unterschrift, „Alles auf eine Karte“
 * ersetzt das Saisonziel, nie zwei Rangziele, und „ohne Änderung akzeptieren“ kostet nichts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamObjectives, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { ersetzendeKarte } from "@/lib/finance/vereinbartes-ziel";
import {
  bereinigeSaisonWahl,
  lasseSaisonGespraech,
  rechneSaisonTisch,
  saisonTischLage,
  saisonWasBrauchstDu,
  unterschreibeSaisonTisch,
  wendeSaisonTisch,
  type SaisonLage,
  type SaisonWahl,
} from "@/lib/finance/verhandlungstisch-saison";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

const DB = path.join(os.tmpdir(), `oly-tisch-saison-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

let gs: GameState;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  const dienst = await import("@/lib/game/new-game-setup-service");
  const persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-12-24T12:00:00.000Z" } as const;
  const { confirmToken } = dienst.previewNewGameSetup(eingabe);
  const { save } = dienst.applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
  // Die Saisonziele schreibt sonst der erste Speicherlauf; für das Gespräch in der Saison müssen sie stehen.
  gs = refreshTeamObjectiveState(persistence.getSaveById(save.saveId)!.gameState);
}, 180_000);

afterAll(() => {
  if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = vorher;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

/** Erste offene Bitte (rechts) samt Gegenleistungen, die der Vorstand annimmt. */
function zustimmbar(lage: SaisonLage, id: string): SaisonWahl | null {
  const zug = saisonWasBrauchstDu(lage, { [id]: 0 });
  return zug && zug.wahl[id] === 0 && rechneSaisonTisch(lage, zug.wahl).urteil === "zustimmung" ? zug.wahl : null;
}

function irgendeineZustimmung(zustand: GameState, teamId: string): { lage: SaisonLage; wahl: SaisonWahl; id: string } {
  const lage = saisonTischLage(zustand, teamId);
  for (const p of lage.angebot.nimm) {
    if (p.zu) continue;
    const wahl = zustimmbar(lage, p.id);
    if (wahl) return { lage, wahl, id: p.id };
  }
  throw new Error(`keine annehmbare Bitte für ${teamId}`);
}

describe("Verhandlungstisch in der Saison", () => {
  it("hat alle Bitten und Gegenleistungen von heute auf dem Tisch, gesperrte mit Grund", () => {
    const lage = saisonTischLage(gs, "S-C");
    const rechts = lage.angebot.nimm.map((p) => p.id);
    expect(rechts).toEqual(expect.arrayContaining(["stufe", "sonder", "anzapf", "alles", "liebling"]));
    expect(rechts.some((id) => id.startsWith("ziel:"))).toBe(true);
    expect(lage.angebot.gib.length).toBeGreaterThan(3);
    for (const p of [...lage.angebot.nimm, ...lage.angebot.gib]) if (p.zu) expect(p.zu.length).toBeGreaterThan(5);
  });

  it("bucht, was die Vorschau zeigt, und verbraucht genau ein Gespräch", () => {
    const { lage, wahl } = irgendeineZustimmung(gs, "S-C");
    const vorschau = wendeSaisonTisch(gs, "S-C", lage, wahl);
    const gebucht = unterschreibeSaisonTisch(gs, "S-C", wahl);
    expect(gebucht, gebucht.meldung).toMatchObject({ ok: true });
    // Ohne die Zeitstempel der Protokollzeilen: Töpfe und Anteil sind dieselben.
    const toepfe = (z: GameState) => {
      const x = berechneVorstandBudgetStand(z, "S-C");
      return { anteil: x.wirksamerAnteil, investition: x.investition, gehalt: x.gehalt, vertrauen: x.vertrauen };
    };
    expect(toepfe(gebucht.gameState)).toEqual(toepfe(vorschau.gameState));
    expect(lesVorstandGespraech(gebucht.gameState, "S-C").genutzt).toBe(lesVorstandGespraech(gs, "S-C").genutzt + 1);
    expect(lesVorstandGespraech(gebucht.gameState, "S-C").protokoll.at(-1)?.bitten).toEqual(vorschau.bitten);
  });

  it("ohne Zustimmung oder ohne Bitte wird nichts gebucht", () => {
    expect(unterschreibeSaisonTisch(gs, "S-C", {})).toMatchObject({ ok: false, reason: "ohne_bitte" });
    const lage = saisonTischLage(gs, "S-C");
    const teuer = lage.angebot.nimm.find((p) => !p.zu && rechneSaisonTisch(lage, { [p.id]: p.stufen.length - 1 }).urteil !== "zustimmung");
    if (teuer) {
      const r = unterschreibeSaisonTisch(gs, "S-C", { [teuer.id]: teuer.stufen.length - 1 });
      expect(r).toMatchObject({ ok: false, reason: "vorstand_stimmt_nicht_zu" });
      expect(r.gameState).toBe(gs);
    }
  });

  it("„Alles auf eine Karte“ ersetzt das Saisonziel: nie zwei", () => {
    // Ein Team, dem der Vorstand die Karte gerade erlaubt (Vertrauen hoch genug), notfalls mit gehobenem Vertrauen.
    let zustand = gs;
    let lage = saisonTischLage(zustand, "S-C");
    if (lage.angebot.nimm.find((p) => p.id === "alles")?.zu) {
      zustand = { ...gs, seasonState: { ...gs.seasonState, teamSeasonObjectives: (gs.seasonState.teamSeasonObjectives ?? []).map((o) => (o.teamId === "S-C" ? { ...o } : o)), boardConfidence: { ...(gs.seasonState.boardConfidence ?? {}), "S-C": { ...(gs.seasonState.boardConfidence?.["S-C"] ?? {}), confidence: 9 } } } } as GameState;
      lage = saisonTischLage(zustand, "S-C");
    }
    const alles = lage.angebot.nimm.find((p) => p.id === "alles")!;
    if (alles.zu) return; // Die Sperre des Vorstands bleibt: dann gibt es hier nichts zu prüfen.
    const wahl = zustimmbar(lage, "alles");
    if (!wahl) return; // Keine Gegenleistung reicht für die Karte.
    const gebucht = unterschreibeSaisonTisch(zustand, "S-C", wahl);
    expect(gebucht, gebucht.meldung).toMatchObject({ ok: true });
    expect(ersetzendeKarte(gebucht.gameState, "S-C")).not.toBeNull();
    const ziele = getTeamObjectives(gebucht.gameState, "S-C");
    expect(ziele.filter((o) => o.objectiveId === "vorstand-alles-auf-eine-karte")).toHaveLength(0);
    const rang = ziele.filter((o) => o.objectiveId === "expectation-rank");
    expect(rang).toHaveLength(1);
    expect(rang[0]!.label).toContain("Alles auf eine Karte");
  });

  it("ein Zieltausch und eine zweite Karte schließen sich aus", () => {
    const lage = saisonTischLage(gs, "S-C");
    const ziele = lage.angebot.nimm.filter((p) => p.id.startsWith("ziel:") && !p.zu);
    if (ziele.length >= 2) expect(Object.keys(bereinigeSaisonWahl(lage, { [ziele[0]!.id]: 0, [ziele[1]!.id]: 0 }))).toHaveLength(1);
  });

  it("„ohne Änderung akzeptieren“ kostet weder Gespräch noch Vertrauen", () => {
    const offen = { bitte: "stufe" as const, zusagen: [], vorschlag: ["vertrauen" as const], runde: 1 };
    const g = lesVorstandGespraech(gs, "S-C");
    const zustand = { ...gs, seasonState: { ...gs.seasonState, vorstandGespraeche: { "S-C": { ...g, offen } } } } as unknown as GameState;
    const r = lasseSaisonGespraech(zustand, "S-C");
    expect(r.ok).toBe(true);
    const danach = lesVorstandGespraech(r.gameState, "S-C");
    expect(danach.offen).toBeNull();
    expect(danach.genutzt).toBe(g.genutzt);
    expect(berechneVorstandBudgetStand(r.gameState, "S-C").vertrauen).toBe(berechneVorstandBudgetStand(zustand, "S-C").vertrauen);
  });
});
