/**
 * KARRIEREENDE DURCH SCHWERE VERLETZUNG (Teil `karriere-verletzung`): Wurf, Sperren, Brief, Saisonende, Nachfolger.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { bucheKarriereAus, karriereAusChance, neueKarriereAusFaelle } from "@/lib/alter/karriere-aus";
import { istSportinvalide, karriereVerletzungEintrag } from "@/lib/alter/karriere-aus-lesen";
import { kiInteresseAnSpieler } from "@/lib/ai/ki-merkliste-lesen";
import { meldeKarriereAus } from "@/lib/alter/karriere-aus-meldungen";
import { entscheideKarriereEnden, fuehreKarriereEndenAus, istLetzteSaison } from "@/lib/alter/karriere-ende";
import { gebeWiedergeburtenMitNeuberechnung } from "@/lib/alter/karriere-ende-saisonwechsel";
import type { GameState, InjuryEventRecord } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { istUnverkaeuflich, unverkaeuflichText } from "@/lib/market/unverkaeuflich";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { menschenTeilAktiv, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const SAVE = "karriere-verletzung";

const gemerkt = process.env.OLY_APP_SQLITE_PATH;
let ordner = "";
let basis: GameState;

beforeAll(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-karriere-aus-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "data", "oly-app.sqlite");
  resetDatabaseForTests();
  const repository = createSaveRepository();
  repository.saveGameState({ saveId: SAVE, gameState: { ...createSingleplayerGameState(), scenarioMeta: { gameMode: "battle" } } as GameState });
  invalidateSaveSessionCache(SAVE);
  const gs = repository.getSaveById(SAVE)!.gameState;
  const spieler = [...gs.players].sort((a, b) => b.rating - a.rating).slice(0, 120);
  basis = {
    ...gs,
    teams: gs.teams.map((t, i) => (i < 12 ? { ...t, humanControlled: true } : t)),
    // Zehn Spieler je Klub, damit es genug Einsaetze gibt.
    rosters: spieler.map((p, i) => ({ id: `r-${p.id}`, teamId: gs.teams[i % 12]!.teamId, playerId: p.id, salary: 1, contractLength: 3 })) as GameState["rosters"],
  };
});

afterAll(() => {
  resetDatabaseForTests();
  if (gemerkt === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = gemerkt;
  fs.rmSync(ordner, { recursive: true, force: true });
});

function frisch(): GameState {
  const gs = basis;
  return stempleMenschenRegelNeuesSpiel({
    ...gs,
    seasonState: {
      ...gs.seasonState,
      karriereEnde: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      alterRegel: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ereignisse: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      teamControlSettings: {},
      menschenRegel: undefined,
    },
  } as GameState);
}

/** So viele schwere Einsatzverletzungen, dass sicher eine davon die Karriere beendet; je Spieler eine. */
function mitVerletzungen(gs: GameState): GameState {
  const md = gs.season.matchdayIds[2]!;
  const events = gs.rosters.map(
    (r, i) =>
      ({
        eventId: `${SAVE}:${r.playerId}:${i}`,
        seasonId: gs.season.id,
        matchdayId: md,
        teamId: r.teamId,
        playerId: r.playerId,
        result: "injured",
        ursache: "einsatz",
        schwere: "sehr_schwer",
        diagnose: "Kreuzbandriss",
        disziplinId: "tdm",
        fatigueBefore: 40,
        riskPercent: 5,
        roll: 1,
        unavailableForMatchdays: 10,
        timestamp: "2026-12-29T00:00:00.000Z",
      }) as InjuryEventRecord,
  );
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      injuryEvents: events,
      playerAvailabilityState: gs.rosters.map((r) => ({ playerId: r.playerId, teamId: r.teamId, fatigue: 0, injuryStatus: "injured", injuredAtMatchdayId: md, injuredAtSeasonId: gs.season.id })),
    },
  } as GameState;
}

describe("Karriereende durch schwere Verletzung", () => {
  it("ist in einem frischen Spiel an", () => {
    expect(menschenTeilAktiv(frisch(), "karriere-verletzung")).toBe(true);
  });

  it("nur schwere Verletzungen, Aeltere etwas eher", () => {
    expect(karriereAusChance("leicht", 35)).toBe(0);
    expect(karriereAusChance("mittel", 35)).toBe(0);
    expect(karriereAusChance("schwer", 22)).toBeGreaterThan(0);
    expect(karriereAusChance("sehr_schwer", 22)).toBeGreaterThan(karriereAusChance("schwer", 22));
    expect(karriereAusChance("schwer", 36)).toBeGreaterThan(karriereAusChance("schwer", 22));
  });

  it("ohne den Teil passiert nichts", () => {
    const gs = mitVerletzungen(frisch());
    const ohne = { ...gs, seasonState: { ...gs.seasonState, menschenRegel: undefined } } as GameState;
    expect(bucheKarriereAus(SAVE, ohne)).toBe(ohne);
  });

  it("bucht, sperrt, meldet, endet ohne Zahlung und bringt den Nachfolger", () => {
    const start = mitVerletzungen(frisch());
    const faelle = neueKarriereAusFaelle(SAVE, start).filter((f) => f.teamId);
    expect(faelle.length).toBeGreaterThan(0);
    const gebucht = meldeKarriereAus(bucheKarriereAus(SAVE, start));
    const fall = faelle[0]!;
    const id = fall.playerId;
    expect(istSportinvalide(gebucht, id)).toBe(true);
    // Die Nachricht schreibt der Teamarzt; hoechstens ein Kabinen-Brief (nur bei Freunden).
    expect((gebucht.seasonState.ereignisBuch?.eintraege ?? []).filter((e) => e.id.endsWith(`karriere-aus:${id}`)).length).toBeLessThanOrEqual(1);
    // Kein Interesse mehr, das Vorstandsziel kostet nichts.
    expect(kiInteresseAnSpieler(gebucht, id)).toEqual([]);
    expect(karriereVerletzungEintrag(gebucht, id)).not.toBeNull();
    expect(istLetzteSaison(gebucht, id)).toBe(true);
    expect(istUnverkaeuflich(gebucht, id)).toBe(true);
    expect(unverkaeuflichText(gebucht, id)).toContain("Verletzung");
    expect(gebucht.seasonState.karriereBuch?.vorDerMitte).toBe(true);
    expect(gebucht.seasonState.playerAvailabilityState?.find((v) => v.playerId === id)?.injuryUntilMatchday).toBe(gebucht.season.matchdayIds.at(-1));
    expect(gebucht.seasonState.injuryEvents?.find((e) => e.playerId === id)?.karriereAus).toBe(true);
    // Zweimal buchen oder melden aendert nichts.
    expect(meldeKarriereAus(gebucht)).toBe(gebucht);
    expect(bucheKarriereAus(SAVE, gebucht)).toBe(gebucht);

    // Die Entscheidung zur Saisonmitte kommt trotzdem, ohne den Verletzten neu zu ziehen.
    const mitte = entscheideKarriereEnden(SAVE, gebucht, { erzwingen: true });
    expect(mitte.seasonState.karriereBuch?.vorDerMitte).toBeUndefined();
    expect(mitte.seasonState.karriereBuch?.entscheidungen.filter((e) => e.playerId === id)).toHaveLength(1);

    const ende = fuehreKarriereEndenAus(SAVE, mitte);
    expect(ende.rosters.some((r) => r.playerId === id)).toBe(false);
    const ereignis = ende.seasonState.contractEvents?.find((c) => c.playerId === id && c.decisionReason === "karriere_ende");
    expect(ereignis?.exitValue).toBe(0);

    const naechste = {
      ...ende,
      season: { ...ende.season, id: "season-2", name: "Season 2" },
      seasonState: { ...ende.seasonState, seasonId: "season-2" },
    } as GameState;
    const nach = gebeWiedergeburtenMitNeuberechnung(SAVE, naechste);
    expect(nach.seasonState.ehemalige?.[id]?.nachfolgerId).toBeTruthy();
    expect(nach.players.some((p) => p.id === id)).toBe(false);
  });
});
