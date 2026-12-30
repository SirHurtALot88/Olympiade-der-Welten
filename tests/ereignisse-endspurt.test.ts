import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { endspurtKandidaten, endspurtLage } from "@/lib/ereignisse/katalog-endspurt";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import { ereignisseNachSpieltag } from "@/lib/ereignisse/takt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const L1 = Array.from({ length: 20 }, (_, i) => `A${i + 1}`);
const L2 = Array.from({ length: 20 }, (_, i) => `B${i + 1}`);

/** Zwei Ligen: A1 bis A20 mit 100, 99, ... Punkten, B1 bis B20 ebenso. `punkte` überschreibt. */
function stand(input: { spieltag: number; punkte?: Record<string, number>; teil?: boolean; mensch?: string } = { spieltag: 15 }): GameState {
  const teams = [...L1, ...L2];
  const punkte = Object.fromEntries(teams.map((id) => [id, 100 - 4 * (Number(id.slice(1)) - 1)]));
  Object.assign(punkte, input.punkte);
  return {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: TAGE, currentMatchday: input.spieltag },
    matchdayState: { matchdayId: TAGE[input.spieltag - 1] },
    teams: teams.map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId === input.mensch })),
    teamIdentities: [],
    players: teams.map((id) => ({ id: `${id}-p1`, name: `${id} Spieler`, rating: 50, marketValue: 10, traitsPositive: [], traitsNegative: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 } })),
    rosters: teams.map((id) => ({ teamId: id, playerId: `${id}-p1`, contractLength: 3 })),
    disciplines: [],
    transferHistory: [],
    playerMoraleState: teams.map((id) => ({ playerId: `${id}-p1`, teamId: id, morale: 60 })),
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: input.teil === false ? [] : ["endspurt"] },
      leagueByTeamId: Object.fromEntries(teams.map((id) => [id, id.startsWith("A") ? "liga1" : "liga2"])),
      teamControlSettings: Object.fromEntries(teams.map((id) => [id, { controlMode: id === input.mensch ? "manual" : "ai", ...(id === input.mensch ? { ownerId: "user_local" } : {}) }])),
      standings: Object.fromEntries(teams.map((id) => [id, { points: punkte[id]!, rank: Number(id.slice(1)) }])),
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState, teamId: string, spieltag: number) => ({ gameState, teamId, saveId: "s", seasonId: "season-1", spieltag, halbserie: 2 as const });

describe("Endspurt", () => {
  it("ist für neue Spiele gebaut und nachrüstbar", () => {
    for (const teil of ["endspurt", "ansprache-takt"]) {
      expect(MENSCHEN_TEILE).toContain(teil);
      expect(MENSCHEN_NACHRUESTBAR).toContain(teil);
    }
  });

  it("kommt nur vor den Spieltagen 15 bis 19 und nur mit Teil", () => {
    expect(endspurtKandidaten(ctx(stand({ spieltag: 14 }), "A1", 14))).toEqual([]);
    expect(endspurtKandidaten(ctx(stand({ spieltag: 15 }), "A1", 15)).length).toBeGreaterThan(0);
    expect(endspurtKandidaten(ctx(stand({ spieltag: 15, teil: false }), "A1", 15))).toEqual([]);
  });

  it("kennt Titel, Aufstieg, Abstieg und lässt das Mittelfeld in Ruhe", () => {
    const gs = stand({ spieltag: 15 });
    expect(endspurtLage(gs, "A2", 15)?.art).toBe("titel");
    expect(endspurtLage(gs, "A19", 15)?.art).toBe("abstieg");
    expect(endspurtLage(gs, "B3", 15)?.art).toBe("aufstieg");
    expect(endspurtLage(gs, "A9", 15)).toBeNull();
    expect(endspurtLage(gs, "B12", 15)).toBeNull();
  });

  it("stellt dem Menschen genau einen Brief mit Entscheidung zu, ohne Punkte zu ändern", () => {
    const gs = stand({ spieltag: 15, mensch: "A2" });
    const nach = ereignisseNachSpieltag(gs, { saveId: "s", gewertet: 14, naechster: 15 });
    const eigene = ereignisEintraege(nach).filter((e) => e.teamId === "A2" && e.platz === "endspurt");
    expect(eigene).toHaveLength(1);
    expect(eigene[0]!.katalogNr).toBe("E01");
    expect(eigene[0]!.antwort).toBeFalsy();
    expect(eigene[0]!.optionen!.length).toBeGreaterThan(1);
    expect(nach.seasonState.standings).toEqual(gs.seasonState.standings);
    expect(ereignisEintraege(nach).some((e) => e.teamId === "A9" && e.platz === "endspurt")).toBe(false);
  });

  it("Werbetopf steht nicht im Postfach, die Quittung hängt am ursprünglichen Brief", () => {
    const eintrag = (id: string, katalogNr: string, extra: Partial<EreignisEintrag> = {}) =>
      ({ id, katalogNr, ebene: "liga", absender: "kabine", art: "bericht", pflicht: false, teamId: "A2", seasonId: "season-1", spieltag: 1, matchdayId: TAGE[0], platz: "nachtrag", titel: id, standardOptionId: null, fristSpieltage: null, ...extra }) as EreignisEintrag;
    const gs = mitEreignisBuch(stand({ spieltag: 15, mensch: "A2" }), [
      eintrag("brief", "E05"),
      eintrag("brief:ende", "ZE1", { spieltag: 15, titel: "Wort gehalten" }),
      eintrag("topf", "MA-topf"),
    ]);
    const meldungen = buildEreignisMeldungen({ saveId: "s", gameState: gs, teamId: "A2", createdAt: "x" });
    expect(meldungen.map((m) => [m.itemId, m.title, m.status, m.targetParams.eintragId])).toEqual([["ereignis:brief:ende", "Wort gehalten", "open", "brief"]]);
  });
});
