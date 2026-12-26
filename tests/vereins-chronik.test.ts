import { describe, expect, it } from "vitest";
import type { ChronikEintrag, GameState } from "@/lib/data/olyDataTypes";
import { CHRONIK_PRO_SAISON, chronikFortschreiben, chronikKandidaten } from "@/lib/chronik/vereins-chronik";
import { menschenChronik } from "@/lib/season/menschen/chronik";

const kontext = { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: 2 };

function spielstand(extra: { teile?: string[] | null; seasonState?: Record<string, unknown>; transferHistory?: unknown[]; rosters?: unknown[] } = {}) {
  const teile = extra.teile === undefined ? ["chronik"] : extra.teile;
  return {
    season: { id: "season-2" },
    teams: [{ teamId: "A" }, { teamId: "B" }],
    teamIdentities: [],
    rosters: extra.rosters ?? [],
    transferHistory: extra.transferHistory ?? [],
    seasonState: {
      seasonId: "season-2",
      ...(teile ? { menschenRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
      ...extra.seasonState,
    },
  } as unknown as GameState;
}

const abgang = (playerId: string, seasonId = "season-2", mehr: Record<string, unknown> = {}) => ({
  id: `t-${playerId}-${seasonId}`,
  playerId,
  seasonId,
  transferType: "sell",
  fromTeamId: "A",
  toTeamId: "B",
  marketValue: 10,
  ...mehr,
});

const eintrag = (nr: number, gewicht: number): ChronikEintrag => ({ seasonId: "season-2", matchdayId: `md-${nr}`, art: "sensation", ids: [`p${nr}`, "d"], gewicht });

describe("Vereinschronik (M13)", () => {
  it("ohne Teil chronik dieselbe Referenz", () => {
    for (const teile of [null, ["derby"]]) {
      const gs = spielstand({ teile, transferHistory: [abgang("p1")] });
      expect(menschenChronik(gs, kontext)).toBe(gs);
    }
  });

  it("sammelt Abschied, Titel, Aufstieg und Karriereende, ein zweiter Lauf aendert nichts", () => {
    const gs = spielstand({
      transferHistory: [abgang("p1"), abgang("alt", "season-0"), abgang("zurueck"), abgang("kauf", "season-2", { transferType: "buy", fromTeamId: null })],
      rosters: [{ teamId: "A", playerId: "zurueck" }],
      seasonState: {
        seasonSnapshots: [{ seasonId: "season-1", status: "completed", finalStandings: [{ teamId: "B", rank: 1, leagueTier: "liga2" }] }],
        leagueMovementLogs: [{ seasonId: "season-1", promotedTeamIds: ["B"], relegatedTeamIds: [] }],
        karriereBuch: { seasonId: "season-1", ausgefuehrt: true, entscheidungen: [{ playerId: "p9", teamId: "A", ende: true }, { playerId: "p8", teamId: "A", ende: false }] },
      },
    });
    const danach = menschenChronik(gs, kontext);
    const chronik = danach.seasonState.vereinsChronik!;
    expect(chronik.A.map((e) => [e.art, e.seasonId, e.ids[0]])).toEqual([
      ["karriereende", "season-1", "p9"],
      ["abschied", "season-2", "p1"],
    ]);
    expect(chronik.B.map((e) => [e.art, e.ids])).toEqual([
      ["titel", ["liga2"]],
      ["aufstieg", ["liga1"]],
    ]);
    expect(menschenChronik(danach, kontext)).toBe(danach);
  });

  it("ein noch nicht ausgefuehrtes Karriereende bleibt verdeckt", () => {
    const gs = spielstand({
      seasonState: { karriereBuch: { seasonId: "season-2", ausgefuehrt: false, entscheidungen: [{ playerId: "p9", teamId: "A", ende: true }] } },
    });
    expect(chronikKandidaten(gs, kontext)).toEqual([]);
  });

  it("Derby aus der Paarung des Spieltags, Ausgang fuer beide Seiten; ohne Rivalitaet nichts", () => {
    const seasonState = {
      schedule: [{ matchdayId: "md-1", homeTeamId: "A-A", awayTeamId: "D-L" }],
      matchdayResults: [{ id: "r", seasonId: "season-2", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: [
        { matchdayResultId: "r", teamId: "A-A", teamPoints: 2 },
        { matchdayResultId: "r", teamId: "D-L", teamPoints: 0 },
      ],
    };
    const gs = { ...spielstand({ seasonState }), teams: [{ teamId: "A-A" }, { teamId: "D-L" }] } as unknown as GameState;
    const rivalen = chronikKandidaten(gs, kontext);
    // Die Rivalitaet kommt aus der festen Tabelle der Klubs (dieselbe wie beim Heimspiel).
    expect(rivalen.map((k) => [k.teamId, k.eintrag.ids])).toEqual([
      ["A-A", ["D-L", "sieg"]],
      ["D-L", ["A-A", "niederlage"]],
    ]);
    const fremd = { ...spielstand({ seasonState: { ...seasonState, schedule: [{ matchdayId: "md-1", homeTeamId: "A", awayTeamId: "B" }] } }) } as GameState;
    expect(chronikKandidaten(fremd, kontext)).toEqual([]);
  });

  it("Bund aus dem Brief T33, je Paar und Saison einmal; Berichte und andere Nummern zaehlen nicht", () => {
    const brief = (mehr: Record<string, unknown> = {}) => ({
      katalogNr: "T33",
      platz: "kabine",
      art: "brief",
      teamId: "A",
      seasonId: "season-2",
      spieltag: 2,
      spielerId: "p1",
      partnerId: "p2",
      ...mehr,
    });
    const gs = spielstand({
      seasonState: {
        ereignisBuch: {
          eintraege: [brief(), brief({ spieltag: 3 }), brief({ art: "bericht", platz: "nachtrag", partnerId: "p3" }), brief({ katalogNr: "T32", partnerId: "p4" })],
        },
      },
    });
    (gs.season as { matchdayIds?: string[] }).matchdayIds = ["md-1", "md-2", "md-3"];
    const danach = chronikFortschreiben(gs, chronikKandidaten(gs, kontext));
    expect(danach.seasonState.vereinsChronik!.A).toEqual([
      { seasonId: "season-2", matchdayId: "md-1", art: "freundschaft_bund", ids: ["p1", "p2"], gewicht: 65 },
    ]);
  });

  it("bei Ueberlauf bleibt je Saison das Wichtigste, in der Reihenfolge des Eintragens", () => {
    const viele = Array.from({ length: CHRONIK_PRO_SAISON + 5 }, (_, i) => ({ teamId: "A", eintrag: eintrag(i, i === 0 ? 100 : i) }));
    const danach = chronikFortschreiben(spielstand(), viele);
    const liste = danach.seasonState.vereinsChronik!.A;
    expect(liste).toHaveLength(CHRONIK_PRO_SAISON);
    expect(liste[0]!.gewicht).toBe(100);
    expect(liste.slice(1).map((e) => e.gewicht)).toEqual(Array.from({ length: CHRONIK_PRO_SAISON - 1 }, (_, i) => i + 6));
    // Die verdraengten kommen beim naechsten Lauf nicht wieder herein.
    expect(chronikFortschreiben(danach, viele)).toBe(danach);
  });
});
