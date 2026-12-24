/**
 * Die Begründung des Scouts liefert nichts aus, was der Scout nicht weiß: Charakter erst ab 40 %, Beiwort und Gesinnung erst bei 100 %.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";

const DB = path.join(os.tmpdir(), `oly-scout-begruendung-${process.pid}-${Date.now()}.sqlite`);
let basis: GameState;
let team = "";
let fremde: Player[] = [];
let module: {
  ansicht: typeof import("@/lib/scouting/scout-plan-ansicht").baueScoutPlanAnsicht;
  schreibe: typeof import("@/lib/scouting/scout-kraft").schreibeScoutEintraege;
  tag: typeof import("@/lib/scouting/scout-kraft").scoutTag;
  wissen: typeof import("@/lib/scouting/scout-sicht").scoutWissenProzentFuer;
};

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  module = {
    ansicht: (await import("@/lib/scouting/scout-plan-ansicht")).baueScoutPlanAnsicht,
    schreibe: (await import("@/lib/scouting/scout-kraft")).schreibeScoutEintraege,
    tag: (await import("@/lib/scouting/scout-kraft")).scoutTag,
    wissen: (await import("@/lib/scouting/scout-sicht")).scoutWissenProzentFuer,
  };
  const frisch = createPersistenceService().createFreshSeasonOneSave({ name: "scout-begruendung" }).gameState;
  const stempel = { seasonId: frisch.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never;
  basis = { ...frisch, seasonState: { ...frisch.seasonState, scoutKraft: stempel, scoutSpannen: stempel } };
  team = basis.teams[0]!.teamId;
  const eigene = new Set(basis.rosters.filter((r) => r.teamId === team).map((r) => r.playerId));
  fremde = basis.players.filter((p) => !eigene.has(p.id)).slice(0, 12);
}, 120_000);

afterAll(() => {
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

const mitWissen = (gameState: GameState, player: Player, prozent: number) =>
  module.schreibe(gameState, new Map([[team, new Map([[player.id, { prozent, tag: module.tag(gameState) }]])]]) as never);
const bericht = (gameState: GameState, id: string) => module.ansicht(gameState, team, { profile: [], mappe: false, bericht: id }).bericht!;
/** Derselbe Spieler mit ganz anderem Charakter: andere Attribute würden auch die Spannen ändern, deshalb nur die Wesenszüge und die Gesinnung. */
const anders = (gameState: GameState, id: string, x: Partial<Player>): GameState => ({ ...gameState, players: gameState.players.map((p) => (p.id === id ? { ...p, ...x } : p)) });

describe("Scout-Begründung: Wissens-Schutz und Inhalt", () => {
  it("liefert Meinung, Belege, Kader und Passung ohne „undefined“", () => {
    for (const player of fremde) {
      const stand = mitWissen(basis, player, 100);
      expect(module.wissen(stand, team, player.id)).toBe(100);
      const b = bericht(stand, player.id);
      expect(b.spieler.meinung.absaetze.length).toBeGreaterThan(0);
      expect(b.begruendung.kader).toHaveLength(3);
      for (const d of b.begruendung.kader) expect(d.reihe.filter((x) => x.er)).toHaveLength(1);
      expect(b.begruendung.verstaerkung).toHaveLength(basis.disciplines.length);
      expect(b.begruendung.passt.zeilen.map((z) => z.art)).toContain("gesinnung");
      expect(JSON.stringify(b)).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it("unter 100 % Wissen steht keine Gesinnung in der Antwort, unter 20 % keine Note", () => {
    for (const player of fremde.slice(0, 6)) {
      const halb = bericht(mitWissen(basis, player, 70), player.id);
      expect(halb.begruendung.passt.zeilen.map((z) => z.art)).not.toContain("gesinnung");
      expect(halb.begruendung.passt.zeilen.every((z) => z.punkte == null)).toBe(true);
      const kaum = bericht(mitWissen(basis, player, 10), player.id);
      expect(kaum.spieler.note).toBeNull();
      expect(kaum.begruendung.dafuer).toEqual([]);
      expect(kaum.spieler.meinung.absaetze).toHaveLength(1);
    }
  });

  it("unter 40 % steht kein Charakter-Begriff in der Antwort, unter 100 % kein Beiwort-Satz", async () => {
    const { persoenlichkeitVon } = await import("@/lib/persoenlichkeit/persoenlichkeit-kern");
    const { BEIWORT } = await import("@/lib/scouting/scout-meinung");
    let geprueft = 0;
    for (const player of fremde) {
      const { begriff, beiwort } = persoenlichkeitVon(player);
      const texte = (prozent: number) => {
        const b = bericht(mitWissen(basis, player, prozent), player.id);
        return JSON.stringify([b.spieler.meinung, b.spieler.note, b.begruendung.dafuer, b.begruendung.dagegen, b.begruendung.unklar]);
      };
      if (begriff !== "Unauffällig") {
        expect(texte(30), begriff).not.toContain(begriff);
        expect(texte(30)).not.toContain("Schwieriger Charakter");
        geprueft++;
      }
      const satz = beiwort ? BEIWORT[beiwort]?.[1].replace(/ \{\w+\}.*$/, "") : undefined;
      if (satz && satz.length > 8) expect(texte(70), beiwort!).not.toContain(satz);
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("die Zeile der Mappe trägt Meinung und Punkte mit", () => {
    let stand = basis;
    for (const player of fremde.slice(0, 4)) stand = mitWissen(stand, player, 70);
    const mappe = module.ansicht(stand, team, { profile: [], mappe: true }).mappe!;
    // Neben den vier gescouteten kennt jedes Team auch die Weltstars.
    expect(mappe.length).toBeGreaterThanOrEqual(4);
    for (const zeile of mappe) {
      expect(zeile.meinung.kurz.length).toBeGreaterThan(0);
      if (!zeile.note) continue;
      const z = zeile.note.zerlegung;
      expect(50 + z.teile.reduce((a, t) => a + t.punkte, 0)).toBe(z.summe);
    }
  });

  it("eigene Spieler haben keinen Bericht", () => {
    const eigener = basis.rosters.find((r) => r.teamId === team);
    if (eigener) expect(module.ansicht(basis, team, { profile: [], mappe: false, bericht: eigener.playerId }).bericht).toBeNull();
  });
});
