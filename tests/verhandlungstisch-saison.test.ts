/**
 * VERHANDLUNGSTISCH IN DER SAISON (24.12.): am echten neuen Spiel. Gezeigt = gebucht, ein Gespräch je Unterschrift, „Alles auf eine Karte“
 * ersetzt das Saisonziel, nie zwei Rangziele, und „ohne Änderung akzeptieren“ kostet nichts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { frischeVerschobenesZielAuf, getTeamObjectives, istZielTauschbar, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { ersetzendeKarte } from "@/lib/finance/vereinbartes-ziel";
import {
  bereinigeSaisonWahl,
  lasseSaisonGespraech,
  rechneSaisonTisch,
  saisonTischLage,
  saisonWasBrauchstDu,
  saisonZielNach,
  unterschreibeSaisonTisch,
  wendeSaisonTisch,
  type SaisonLage,
  type SaisonWahl,
} from "@/lib/finance/verhandlungstisch-saison";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { zielTauschAngebote } from "@/lib/board/ziel-tausch-angebote";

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

/**
 * „Alles auf eine Karte“ am gebuchten Stand (Prüfbefund zu #3270). Mit gehobenem Vertrauen, damit der Vorstand die Karte zulässt: die Tests
 * steigen nie still aus. Gebucht wird direkt über `wendeSaisonTisch`, danach wie beim Unterschreiben aufgefrischt.
 */
describe("„Alles auf eine Karte“ ist das Saisonziel", () => {
  const mitVertrauen = (): GameState => ({
    ...gs,
    seasonState: { ...gs.seasonState, boardConfidence: { ...gs.seasonState.boardConfidence, "S-C": { ...gs.seasonState.boardConfidence!["S-C"]!, value: 9 } } },
  });
  const buche = (zustand: GameState, wahl: SaisonWahl): GameState => {
    const r = wendeSaisonTisch(zustand, "S-C", saisonTischLage(zustand, "S-C"), wahl);
    expect(r, r.meldung).toMatchObject({ ok: true });
    return frischeVerschobenesZielAuf(zustand, r.gameState, "S-C");
  };
  const karte = (zustand: GameState): GameState => {
    const alles = saisonTischLage(zustand, "S-C").angebot.nimm.find((p) => p.id === "alles")!;
    expect(alles.zu).toBeNull();
    return buche(zustand, { alles: 0 });
  };
  const rangZiel = (zustand: GameState) => {
    const ziele = (zustand.seasonState.teamSeasonObjectives ?? []).filter((o) => o.teamId === "S-C" && o.seasonId === zustand.season.id);
    expect(ziele.some((o) => o.objectiveId === "vorstand-alles-auf-eine-karte")).toBe(false);
    const rang = ziele.filter((o) => o.objectiveId === "expectation-rank");
    expect(rang).toHaveLength(1);
    return rang[0]!;
  };
  const erwarteKarte = (zustand: GameState) => {
    const marke = ersetzendeKarte(zustand, "S-C")!.zielRang;
    const o = rangZiel(zustand);
    expect(o.label).toBe(`Alles auf eine Karte: Top ${marke}`);
    expect(o.targetValue).toBe(`Top ${marke}`);
    expect(o.rewardCash ?? 3).toBe(3);
    // Die Wertung nennt dieselben Werte wie die Karte, auch nach dem nächsten Auffrischen.
    const frisch = getTeamObjectives(zustand, "S-C").find((x) => x.objectiveId === "expectation-rank")!;
    expect(frisch.label).toBe(o.label);
    expect([0, 0.75, -1]).toContain(frisch.boardConfidenceDelta);
    expect(saisonZielNach(zustand, zustand, "S-C")).toBe(marke);
  };

  it("Fall 1: Name und Marke des gespeicherten Ziels sind die der Karte", () => {
    erwarteKarte(karte(mitVertrauen()));
  });

  it("Fall 2: das Kartenziel ist nicht tauschbar, mit Grund", () => {
    const danach = karte(mitVertrauen());
    expect(istZielTauschbar(rangZiel(danach))).toBe(false);
    expect(zielTauschAngebote(danach, "S-C", "expectation-rank", "antreiber")).toHaveLength(0);
    const lage = saisonTischLage(danach, "S-C");
    const punkt = lage.angebot.nimm.find((p) => p.id === "ziel:expectation-rank")!;
    expect(punkt.zu).toContain("Alles auf eine Karte");
    expect(bereinigeSaisonWahl(lage, { "ziel:expectation-rank": 0 })).toEqual({});
  });

  it("Fall 3: erst leichter getauscht, dann die Karte: Name, Lohn und Strafe der Karte", () => {
    const start = mitVertrauen();
    const punkt = saisonTischLage(start, "S-C").angebot.nimm.find((p) => p.id === "ziel:expectation-rank")!;
    const leichter = punkt.stufen.findIndex((x) => x.text === "leichter");
    expect(leichter).toBeGreaterThanOrEqual(0);
    const getauscht = buche(start, { "ziel:expectation-rank": leichter });
    expect(rangZiel(getauscht).lattenTausch).toBeTruthy();
    erwarteKarte(karte(getauscht));
  });
});
