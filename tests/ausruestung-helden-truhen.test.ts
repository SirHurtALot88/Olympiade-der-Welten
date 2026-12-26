/**
 * TRUHEN FUER HELDENTATEN (26.12., P11): Sensation = Eisentruhe, Derbysieg = Holztruhe, Anlass auf der Truhe, nur Spiele mit
 * Saisonkalender, je Spieltag genau einmal, KI-Klubs gleich.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheHeldenTruhen, bucheVersprechenTruhen, heldentatenAm } from "@/lib/ausruestung/ausruestung-helden";
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { baueRuhmSicht } from "@/lib/ausruestung/ausruestung-ruhm-sicht";
import { bucheAusruestungNachSpieltag } from "@/lib/ausruestung/ausruestung-spieltag";
import { oeffneKiste } from "@/lib/ausruestung/ausruestung-truhen";
import { kontrolle, team, REGEL_BESITZ } from "./ausruestung-hilfe";

const MATCHDAYS = ["md-1", "md-2", "md-3", "md-4"];

/**
 * B-B (Mensch) gegen T-G (KI) ist ein Derby, A-A gegen B-P keines. In „climbing“ startet ein Feld von 40: der Aussenseiter von A-A
 * (schwaechster Wert) wird Erster.
 */
function spielstand(opts: { kalender?: boolean; punkte?: Record<string, number> } = {}): GameState {
  const punkte = opts.punkte ?? { "B-B": 4, "T-G": 0, "A-A": 2, "B-P": 2 };
  const teams = [team("B-B", true), team("T-G", false), team("A-A", false), team("B-P", false)];
  const feld = 40;
  return {
    scenarioMeta: { gameMode: "battle", scenarioType: "x", label: "x" },
    season: { id: "season-1", matchdayIds: MATCHDAYS },
    matchdayState: { matchdayId: "md-1" },
    teams,
    teamIdentities: [],
    players: [{ id: "held", name: "Bittersweet" }],
    rosters: [],
    seasonState: {
      seasonId: "season-1",
      ...(opts.kalender === false ? {} : { saisonKalender: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } }),
      ruhmRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      ausruestungRegel: { seasonId: "season-1", wechsel: [{ ab: null, besitz: true, wirkung: "keine", schmiede: 0, effekte: "aus" }] },
      teamControlSettings: {
        "B-B": kontrolle("B-B", "manual", "user_local"),
        "T-G": kontrolle("T-G", "ai", "ai"),
        "A-A": kontrolle("A-A", "ai", "ai"),
        "B-P": kontrolle("B-P", "ai", "ai"),
      },
      schedule: [
        { id: "f1", matchdayId: "md-1", homeTeamId: "B-B", awayTeamId: "T-G", status: "resolved" },
        { id: "f2", matchdayId: "md-1", homeTeamId: "A-A", awayTeamId: "B-P", status: "resolved" },
      ],
      matchdayResults: [{ id: "r1", saveId: "sv", seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: teams.flatMap((t) =>
        (["d1", "d2"] as const).map((seite) => ({
          matchdayResultId: "r1",
          teamId: t.teamId,
          disciplineId: seite === "d1" ? "climbing" : "hockey",
          disciplineSide: seite,
          rank: 2,
          teamPoints: seite === "d1" ? (punkte[t.teamId] ?? 0) : 0,
        })),
      ),
      playerDisciplinePerformances: Array.from({ length: feld }, (_, i) => ({
        matchdayResultId: "r1",
        disciplineId: "climbing",
        playerId: i === 0 ? "held" : `p${i}`,
        teamId: i === 0 ? "A-A" : "B-P",
        baseValue: i === 0 ? 1 : 100 - i,
        rankInDiscipline: i + 1,
      })),
    },
    logs: [],
  } as unknown as GameState;
}

describe("Truhen fuer Heldentaten (P11)", () => {
  it("Sensation und Derbysieg bringen je einen Gutschein mit Anlass, die Verlierer nichts", () => {
    const gs = bucheHeldenTruhen(spielstand(), "r1");
    expect(leseTeam(gs, "A-A").gutscheine).toEqual({ holz: 0, eisen: 1, gold: 0 });
    expect(leseTeam(gs, "A-A").anlaesse).toEqual([{ art: "eisen", text: "Sensation: Bittersweet, Platz 1 in Climbing" }]);
    expect(leseTeam(gs, "B-B").gutscheine).toEqual({ holz: 1, eisen: 0, gold: 0 });
    expect(leseTeam(gs, "B-B").anlaesse).toEqual([{ art: "holz", text: "Derbysieg gegen T-G" }]);
    expect(leseTeam(gs, "B-B").verlauf.at(-1)?.text).toBe("Derbysieg gegen T-G: Holztruhe");
    expect(gs.ausruestung!.teams["T-G"]).toBeUndefined();
    expect(gs.ausruestung!.teams["B-P"]).toBeUndefined();
  });

  it("je Spieltag genau einmal", () => {
    const einmal = bucheHeldenTruhen(spielstand(), "r1");
    expect(bucheHeldenTruhen(einmal, "r1")).toBe(einmal);
  });

  it("ohne Saisonkalender (laufende Spiele) bleibt alles wie bisher", () => {
    const gs = spielstand({ kalender: false });
    expect(bucheHeldenTruhen(gs, "r1")).toBe(gs);
  });

  it("Remis im Derby bringt nichts", () => {
    expect(heldentatenAm(spielstand({ punkte: { "B-B": 2, "T-G": 2 } }), "md-1").filter((t) => t.anlass.startsWith("Derby"))).toEqual([]);
  });

  it("der Anlass steht auf der Truhenkarte und wandert beim Oeffnen auf die offene Truhe", () => {
    const gs = bucheHeldenTruhen(spielstand(), "r1");
    expect(baueRuhmSicht(gs, "B-B", REGEL_BESITZ, {}).karten.find((k) => k.art === "holz")!.anlass).toBe("Derbysieg gegen T-G");
    const r = oeffneKiste(gs, "B-B", "holz", REGEL_BESITZ);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(leseTeam(r.gameState, "B-B").offeneKiste!.anlass).toBe("Derbysieg gegen T-G");
    expect(leseTeam(r.gameState, "B-B").anlaesse).toEqual([]);
    expect(baueRuhmSicht(r.gameState, "B-B", REGEL_BESITZ, {}).karten.find((k) => k.art === "holz")!.anlass).toBeNull();
  });

  it("nach dem Spieltag: die KI oeffnet ihren Gutschein selbst, der Mensch behaelt ihn", () => {
    const gs = bucheAusruestungNachSpieltag(spielstand(), "r1", {});
    expect(leseTeam(gs, "A-A").gutscheine.eisen).toBe(0);
    expect(leseTeam(gs, "A-A").kisten).toBeGreaterThan(0);
    expect(leseTeam(gs, "A-A").anlaesse).toEqual([]);
    expect(leseTeam(gs, "B-B").anlaesse?.some((a) => a.text === "Derbysieg gegen T-G")).toBe(true);
  });

  it("gehaltenes Versprechen: Holztruhe nach der Abrechnung, je Spieler einmal; das Vertragsgespraech zaehlt nicht", () => {
    const zusage = (id: string, art: string, geschlossenSpieltag: number, status = "gehalten") => ({
      id,
      katalogNr: "V1",
      seasonId: "season-1",
      teamId: "B-B",
      zusage: { art, spielerId: "held", status, geschlossenSpieltag },
    });
    const mit = (...eintraege: unknown[]) => {
      const gs = spielstand();
      return { ...gs, seasonState: { ...gs.seasonState, ereignisBuch: { version: 1, eintraege } } } as unknown as GameState;
    };
    // md-1 gewertet: die Abrechnung schreibt geschlossenSpieltag 2.
    const einmal = bucheVersprechenTruhen(mit(zusage("a", "einsaetze", 2)), "md-1");
    expect(leseTeam(einmal, "B-B").anlaesse).toEqual([{ art: "holz", text: "Versprechen an Bittersweet gehalten" }]);
    expect(bucheVersprechenTruhen(einmal, "md-1")).toBe(einmal);
    for (const gs of [
      mit(zusage("a", "vertrag", 2)),
      mit(zusage("a", "einsaetze", 2, "gebrochen")),
      mit(zusage("a", "einsaetze", 2), zusage("b", "rolle", 3)),
    ]) {
      expect(bucheVersprechenTruhen(gs, gs.seasonState.ereignisBuch!.eintraege.length > 1 ? "md-2" : "md-1")).toBe(gs);
    }
  });
});
