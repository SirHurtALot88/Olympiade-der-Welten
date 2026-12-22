/**
 * REITER ENTWICKLUNG, FREMDER SPIELER (22.12.): unter den Scouting-Spannen zeigt die Seite dieselben Spannen und „?“ wie der Überblick,
 * nie einen ungescouteten Wert, und die Alterskurve ist in der Zukunft nur ungefähr.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AttributTabelle } from "@/app/foundation/spielerprofil/entwicklung/AttributTabelle";
import { baueEntwicklungsModell, type EntwicklungsModell } from "@/app/foundation/spielerprofil/entwicklung/entwicklung-modell";
import { AlterTafel, PotenzialTafel } from "@/app/foundation/spielerprofil/entwicklung/RechteSpalte";
import type { SpielerprofilModell } from "@/app/foundation/spielerprofil/use-spielerprofil-modell";
import { ergaenzeLebenslaeufe } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";

const DB = path.join(os.tmpdir(), `oly-profil-entwicklung-fremd-${process.pid}-${Date.now()}.sqlite`);
let gameState: GameState;
let data: PlayerDetailDrawerData;
let ew: EntwicklungsModell;
let wahr: number[] = [];

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { buildPlayerDrawerDataFromGameState } = await import("@/lib/foundation/player-detail-drawer");
  const { freieSpieler } = await import("@/lib/draft/liga-draft-ki");
  const frisch = createPersistenceService().createFreshSeasonOneSave({ name: "profil-entwicklung-fremd" }).gameState;
  gameState = {
    ...frisch,
    seasonState: { ...frisch.seasonState, scoutSpannen: { seasonId: frisch.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } },
  } as GameState;
  const spieler = freieSpieler(gameState)[3]!;
  wahr = Object.values((spieler.attributeSheetStats ?? {}) as unknown as Record<string, number>);
  data = buildPlayerDrawerDataFromGameState({ gameState, playerId: spieler.id, source: "sqlite", manageableTeamIds: [gameState.teams[0]!.teamId], fogErzwingen: true })!;
  ew = baueEntwicklungsModell({ gameState, data, eigen: false });
}, 120_000);

afterAll(() => {
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

const profil = () =>
  ({
    gameState,
    alter: 24,
    alterWorte: { verlauf: null },
    nebel: true,
    spannen: data.scoutSpannen,
    staerkePotenzial: { staerke: null, potenzial: null, potenzialBis: null },
    potenzialReiter: { staerke: null, potenzial: null, luecke: null },
    staerkeRelativ: (roh: number) => roh,
  }) as unknown as SpielerprofilModell;

describe("Reiter Entwicklung: fremder, ungescouteter Spieler", () => {
  it("kennt im Modell keinen verdeckten Wert und rechnet keine Zukunft", () => {
    expect(data.scoutSpannen).toBeTruthy();
    expect(wahr.length).toBeGreaterThan(0);
    for (const a of ew.attribute) {
      expect([a.start, a.jetzt, a.delta, a.decke, a.luft, a.bremse, a.ende, a.training, a.leistung]).toEqual(Array(9).fill(null));
    }
    expect([ew.staerkeStart, ew.staerkeJetzt, ew.staerkeEnde, ew.rechnung, ew.alt]).toEqual(Array(5).fill(null));
    expect([ew.verlauf, ew.wasWaere, ew.disziplinen]).toEqual([[], [], []]);
  });

  it("zeigt in der Tabelle „?“ bzw. die Spannen aus dem Scouting, keine genauen Werte", () => {
    const html = renderToStaticMarkup(<AttributTabelle modell={ew} data={data} />);
    const text = html.replace(/<[^>]+>/g, " ");
    // Einzige Zahlen dürfen Spannen sein (Balken und Farben stehen in Attributen, nicht im Text).
    const ohneSpannen = text.replace(/\d+\s*[–-]\s*\d+/g, " ").replace(/Schnitt der 12/g, " ");
    expect(ohneSpannen).not.toMatch(/\d/);
    expect(text).toContain("?");
    // Bereichs-Spannen wie im Überblick auf der Skala der Stärke.
    const pow = data.scoutSpannen!.attributAchsen.pow;
    if (pow) expect(text).toContain(`${Math.round(ew.relativ(pow.von))}–${Math.round(ew.relativ(pow.bis))}`);
  });

  it("zeigt beim Potenzial dieselben Spannen wie der Überblick", () => {
    const html = renderToStaticMarkup(<PotenzialTafel modell={profil()} ew={ew} data={data} />);
    const text = html.replace(/<[^>]+>/g, " ");
    const s = data.scoutSpannen!.staerke;
    if (s && s.von !== s.bis) expect(text).toContain(`${s.von}–${s.bis}`);
    const ohneSpannen = text.replace(/\d+\s*[–-]\s*\d+/g, " ");
    expect(ohneSpannen).not.toMatch(/\d/);
  });

  it("zeigt die Alterskurve in der Zukunft nur als Band", () => {
    // Alter-Regel an und ein Lebenslauf für den Spieler.
    const mitAlter = ergaenzeLebenslaeufe("test", {
      ...gameState,
      seasonState: { ...gameState.seasonState, alterRegel: { seasonId: gameState.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } },
    } as GameState);
    const html = renderToStaticMarkup(<AlterTafel modell={{ ...profil(), gameState: mitAlter }} ew={{ ...ew, formel: true }} data={data} />);
    // Alter 24: die Jahre 25 bis 36 sind Zukunft.
    expect((html.match(/ew-band/g) ?? []).length).toBe(12);
  });
});
