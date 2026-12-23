/**
 * ALLE SEITEN ZEIGEN DIESELBE SPANNE WIE DAS PROFIL (23.12., Folge zu PR #3134).
 *
 * Profil und Markt rechnen mit `scoutSichtFuer`. Seite „Spieler“, Team-Ansichten (Depth Chart, Überblick), Gegner-Aufstellung und
 * Arena (Vorstellung, Warum-Blatt, HUD) lesen über `scout-fremd.ts` dieselbe Funktion. Nicht gescoutete fremde Spieler stehen
 * überall mit derselben Spanne, nie mit dem wahren Wert; alte Spielstände und eigene Spieler bleiben wie bisher.
 */
import { describe, expect, it } from "vitest";

import { baueSpielerZeilen, gehaltImNebelFuer } from "@/app/foundation/spieler-modern/spieler-modell";
import type { Discipline, GameState, Player } from "@/lib/data/olyDataTypes";
import { erwartungImNebel } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { baueVorstellungsTafel } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { baueDepthChart } from "@/lib/foundation/team-seite-modell";
import { baueTeamUeberblick } from "@/lib/foundation/team-ueberblick-modell";
import { schaetzeGegnerAufstellung } from "@/lib/lineups/gegner-schaetzung";
import { scoutFremdSichtFuer, spannenText } from "@/lib/scouting/scout-fremd";
import { scoutSichtFuer } from "@/lib/scouting/scout-sicht";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const MD = "md-1";
const DISZIPLINEN = [{ id: "hockey", name: "Hockey", category: "power" }] as unknown as Discipline[];

const EIGEN = ["player-a0", "player-a1"];
const FREMD = ["player-b0", "player-b1"];
const WERTE: Record<string, number> = { "player-a0": 61, "player-a1": 47, "player-b0": 73, "player-b1": 34 };

function spielstand(spannen: boolean): GameState {
  const ids = [...EIGEN, ...FREMD];
  const players = ids.map((id) => ({
    id,
    name: id,
    className: "Berserker",
    race: "Human",
    disciplineRatings: { hockey: WERTE[id] },
    coreStats: { pow: WERTE[id], spe: 40, men: 40, soc: 40 },
    attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, WERTE[id]])),
    fatigue: 0,
  }));
  const teamVon = (id: string) => (EIGEN.includes(id) ? "a" : "b");
  return {
    teams: ["a", "b"].map((teamId) => ({ teamId, name: `Team ${teamId}`, shortCode: teamId.toUpperCase(), cash: 10, budget: 10 })),
    players,
    rosters: ids.map((id) => ({ id: `r-${id}`, teamId: teamVon(id), playerId: id, contractLength: 2 })),
    disciplines: DISZIPLINEN,
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: [MD], currentMatchday: 1 },
    transferHistory: [],
    // Etwas Wissen über die Fremden, damit die Gegner-Aufstellung Namen und Spannen zeigt.
    playerPotential: FREMD.map((playerId) => ({ playerId, confidence: 30 })),
    seasonState: {
      seasonId: "s1",
      standings: {},
      matchdayResults: [],
      disciplineResults: [],
      teamControlSettings: {},
      lineupDrafts: ["a", "b"].map((teamId) => ({
        lineupId: `l-${teamId}`,
        saveId: "save",
        seasonId: "s1",
        matchdayId: MD,
        teamId,
        status: "locked",
        entries: (teamId === "a" ? EIGEN : FREMD).map((playerId, slotIndex) => ({
          disciplineId: "hockey",
          disciplineSide: "d1",
          slotIndex,
          playerId,
          activePlayerId: `r-${playerId}`,
        })),
        createdAt: "",
        updatedAt: "",
      })),
      ...(spannen ? { scoutSpannen: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
  } as unknown as GameState;
}

/** Die Spanne, die das Profil für diesen Spieler aus Sicht von Team „a“ zeigt. */
function profil(gs: GameState, playerId: string) {
  const player = gs.players.find((p) => p.id === playerId) as Player;
  return scoutSichtFuer(gs, "a", player).disziplinen.hockey!;
}

const rowsVon = (gs: GameState) =>
  gs.players.map((player) => ({
    player,
    roster: gs.rosters.find((r) => r.playerId === player.id) ?? null,
    team: gs.teams.find((t) => t.teamId === gs.rosters.find((r) => r.playerId === player.id)?.teamId) ?? null,
    playerOvr: WERTE[player.id],
    playerPps: 0,
    appearances: 0,
    disciplinePps: {},
    disciplinePpsByAxis: [],
  })) as never;

describe("Spannen-Spiel: alle Seiten zeigen für Fremde die Spanne des Profils", () => {
  const gs = spielstand(true);

  it("die Spanne ist wirklich eine (nicht der wahre Wert)", () => {
    for (const id of FREMD) {
      const s = profil(gs, id);
      expect(s.bis - s.von).toBeGreaterThan(0);
    }
  });

  it("Seite Spieler", () => {
    const zeilen = baueSpielerZeilen(rowsVon(gs), { gameState: gs, viewerTeamId: "a", disziplinen: DISZIPLINEN, zeitraum: "saison" } as never);
    for (const id of FREMD) {
      const z = zeilen.find((x) => x.id === id)!;
      const s = profil(gs, id);
      expect(z.spannen!.d[0]).toEqual(s);
      expect(z.d[0]).toBe((s.von + s.bis) / 2);
    }
    for (const id of EIGEN) {
      const z = zeilen.find((x) => x.id === id)!;
      expect(z.spannen).toBeNull();
      expect(z.d[0]).toBe(WERTE[id]);
    }
  });

  it("Team-Ansicht Depth Chart", () => {
    const modell = baueDepthChart({
      gameState: gs,
      teamId: "b",
      plaetze: new Map([["hockey", 2]]),
      schwellen: new Map(),
      rangLiga: new Map(),
      rangAlle: new Map(),
      stufeVon: () => 0,
      spanneVon: (playerId, disziplinId) => scoutFremdSichtFuer(gs, "a", gs.players.find((p) => p.id === playerId) as Player)?.disziplinen[disziplinId] ?? null,
    });
    const zellen = modell.tafeln.flatMap((t) => t.reihen)[0]!.zellen.filter((z) => z != null);
    for (const z of zellen) {
      expect(z.text).toBe(spannenText(profil(gs, z.playerId)));
      expect(z.exakt).toBe(false);
      expect(z.ligaRang).toBeNull();
    }
    expect(zellen).toHaveLength(2);
  });

  it("Team-Ansicht Überblick: Disziplinen, Stärke statt OVR, Reihenfolge ohne wahren Wert", () => {
    const modell = baueTeamUeberblick({
      gameState: gs,
      data: {
        teamId: "b",
        teamName: "Team b",
        players: FREMD.map((id) => ({ playerId: id, activePlayerId: `r-${id}`, name: id, ovr: WERTE[id], pps: 0, mvs: 0, marketValue: 1, salary: 1, contractLength: 2, topDisciplines: [] })),
      } as never,
      standRows: [],
      meinTeamId: "a",
      viewerOwnerId: null,
      ovrSicht: { liga: new Map(), absFeld: [], ligaFeld: [], ligaName: null } as never,
      rangLiga: new Map(),
      disziplinen: DISZIPLINEN,
    });
    expect(modell.verdeckt).toBe(true);
    for (const z of modell.kader) {
      expect(z.staerkste!.text).toBe(spannenText(profil(gs, z.playerId)));
      expect(z.ovrText).not.toBeNull();
      expect(z.ovr).not.toBe(WERTE[z.playerId]);
      expect(z.ovrLiga).toBeNull();
    }
  });

  it("Gegner-Aufstellung", () => {
    const g = schaetzeGegnerAufstellung({
      gameState: gs,
      eigenesTeamId: "a",
      seasonId: "s1",
      matchdayId: MD,
      seiten: [{ seite: "d1", disciplineId: "hockey", slotCount: 2 }],
      gegnerTeamId: "b",
    });
    if (g.status !== "geschaetzt") throw new Error(g.grund);
    expect(g.spannen).toBe(true);
    const slots = g.seiten.d1!.slots;
    expect(slots).toHaveLength(2);
    for (const slot of slots) {
      const s = profil(gs, slot.spielerId!);
      expect(slot.spanne).toEqual({ min: s.von, max: s.bis });
    }
  });

  it("Arena-Vorstellung: Gegner nur als Spanne, ohne Slot-Wert", () => {
    const tafel = baueVorstellungsTafel({ gameState: gs, teamIds: ["a", "b"], ownTeamId: "a", disciplineId: "hockey", matchdayId: MD, art: "duell" });
    for (const zelle of tafel.teams[1]!.zellen.filter(Boolean)) {
      const s = profil(gs, zelle!.playerId);
      expect(zelle!.eignungSpanne).toEqual({ von: s.von, bis: s.bis });
      expect(zelle!.eignung).toBeNull();
      expect(zelle!.roh).toBeNull();
      expect(zelle!.gegnerAufschluesselung).toBeNull();
    }
    for (const zelle of tafel.teams[0]!.zellen.filter(Boolean)) expect(zelle!.eignung).not.toBeNull();
  });

  it("Arena-HUD: Erwartung hängt an der Spanne, nicht am wahren Wert", () => {
    const erwartungFuer = (e: number | null) => ({ pp: (e ?? 0) / 10, wert: e ?? 0 }) as never;
    const s = profil(gs, FREMD[0]!);
    const a = erwartungImNebel(WERTE[FREMD[0]!]!, 0, erwartungFuer, s);
    const b = erwartungImNebel(WERTE[FREMD[0]!]! - 9, 0, erwartungFuer, s);
    expect(a.nebel).toMatchObject({ von: s.von, bis: s.bis, exakt: false, ausScouting: true });
    expect(b).toEqual(a);
  });
});

/** Wie ausgeliefert: eigene Marktwerte genau, fremde als Spanne; dazu Gehälter in den Kaderzeilen. */
function mitGeld(gs: GameState): GameState {
  return {
    ...gs,
    players: gs.players.map((p) => ({ ...p, marktwertAnzeige: EIGEN.includes(p.id) ? { von: 12, bis: 12, exakt: true } : { von: 10, bis: 30, exakt: false } })),
    rosters: gs.rosters.map((r) => ({ ...r, salary: 14 })),
  } as GameState;
}

function ueberblick(gs: GameState) {
  return baueTeamUeberblick({
    gameState: gs,
    data: {
      teamId: "b",
      teamName: "Team b",
      players: FREMD.map((id) => ({ playerId: id, activePlayerId: `r-${id}`, name: id, ovr: WERTE[id], pps: 0, mvs: 0, marketValue: 10, salary: 14, contractLength: 2, topDisciplines: [] })),
      marketValueTotal: 43.7,
    } as never,
    standRows: [],
    meinTeamId: "a",
    viewerOwnerId: null,
    ovrSicht: { liga: new Map(), absFeld: [], ligaFeld: [], ligaName: null } as never,
    rangLiga: new Map(),
    disziplinen: DISZIPLINEN,
  });
}

describe("Marktwert und Gehalt fremder Spieler: überall dieselbe Spanne", () => {
  const gs = mitGeld(spielstand(true));

  it("Ø Marktwert rechnet mit der Spannenmitte, nie mit einem Einzelrand", () => {
    const zeilen = baueSpielerZeilen(rowsVon(gs), { gameState: gs, viewerTeamId: "a", disziplinen: DISZIPLINEN, zeitraum: "saison" } as never);
    for (const id of FREMD) {
      const z = zeilen.find((x) => x.id === id)!;
      expect(z.mwSpanne).toBe("10 bis 30");
      expect(z.mwSchnittWert).toBe(20);
    }
  });

  it("fremdes Teamprofil: Marktwert je Spieler wie in der Liste, Kaderwert als Summe der Spannen", () => {
    const modell = ueberblick(gs);
    for (const z of modell.kader) expect(z.marktwertText).toBe("10 bis 30");
    expect(modell.kaderwertText).toBe("20 bis 60");
    expect(modell.kaderwert).toBe(40);
  });

  it("alter Spielstand: Teamprofil unverändert", () => {
    const modell = ueberblick(mitGeld(spielstand(false)));
    expect(modell.kaderwertText).toBeNull();
    expect(modell.kaderwert).toBe(43.7);
    for (const z of modell.kader) expect(z.marktwertText).toBeNull();
  });

  it("Profil-Gehalt: dieselbe grobe Stufe wie die Liste, alte Stände wie bisher", () => {
    expect(gehaltImNebelFuer(gs, "a", FREMD[0]!, "b")).toEqual({ text: "12–16", jeSpieltag: "0,6–0,8" });
    expect(gehaltImNebelFuer(mitGeld(spielstand(false)), "a", FREMD[0]!, "b")).toBeNull();
  });
});

describe("Spielstand ohne Spannen-Regel bleibt unverändert", () => {
  const alt = spielstand(false);

  it("keine Spanne aus der Brücke, Seiten zeigen die bisherigen Stufen", () => {
    for (const player of alt.players) expect(scoutFremdSichtFuer(alt, "a", player)).toBeNull();
    const zeilen = baueSpielerZeilen(rowsVon(alt), { gameState: alt, viewerTeamId: "a", disziplinen: DISZIPLINEN, zeitraum: "saison" } as never);
    expect(zeilen.every((z) => z.spannen === null)).toBe(true);
    const tafel = baueVorstellungsTafel({ gameState: alt, teamIds: ["a", "b"], ownTeamId: "a", disciplineId: "hockey", matchdayId: MD, art: "duell" });
    for (const zelle of tafel.teams[1]!.zellen.filter(Boolean)) expect(zelle!.eignung).not.toBeNull();
  });
});
