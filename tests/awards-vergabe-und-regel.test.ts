/**
 * AWARDS (29.11., docs/design/awards-historie-bau-29-11.md): Katalog, Regel-Stempel, Vergabe am Saisonende, Wirkung auf Moral und Werbewert.
 * Die Vergabe rechnet auf dem Leaders-Modell (dieselbe Quelle wie die Medaillen); hier mit einem kleinen, handgebauten Modell.
 */
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { AWARDS_DECKEL, SPIELER_AWARDS, TEAM_AWARDS, awardDef, awardEmblemSrc } from "@/lib/awards/awards-katalog";
import {
  awardsAktiv,
  awardsRegelFuerNeueSaison,
  awardsWirkungAktiv,
  stempleAwardsBeimAnlegen,
  stempleAwardsNachLaden,
} from "@/lib/awards/awards-regel";
import { awardsMoralZuschlag, awardsWerbewertFuer } from "@/lib/awards/awards-wirkung";
import { berechneAwards, bucheAwards, wirkungAusZeilen } from "@/lib/awards/awards-vergabe";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LeadersModell } from "@/lib/foundation/leaders-modern";

const ALT = { ...process.env };
afterEach(() => {
  process.env = { ...ALT };
});

const DISZ = [
  { id: "d-pow", name: "Kraft", achse: "pow", spielerJeTeam: 1, pod: false },
  { id: "d-spe", name: "Lauf", achse: "spe", spielerJeTeam: 1, pod: false },
  { id: "d-men", name: "Schach", achse: "men", spielerJeTeam: 1, pod: false },
  { id: "d-soc", name: "Show", achse: "soc", spielerJeTeam: 1, pod: false },
] as const;

function modell(buchungen: Array<{ spieltag: number; playerId: string; disziplinId: string; pp: number }>, spieler: Array<{ id: string; teamId: string }>): LeadersModell {
  return {
    gebuchteSpieltage: 4,
    spieltageGesamt: 20,
    gespielteSpieltage: [1, 2, 3, 4],
    tagesanker: {},
    ownTeamId: null,
    disziplinen: DISZ.map((d) => ({ ...d })),
    disziplinenJeSpieltag: {},
    teams: [],
    spieler: spieler.map((s) => ({ ...s, name: s.id, klasse: "Tank", klasseAchse: "pow", portraitSrc: null, initials: "X", verletzt: false })),
    buchungen: buchungen.map((b) => ({ ...b, platz: 1, mvp: false })),
    einsaetze: [],
  } as unknown as LeadersModell;
}

function spielstand(extra?: Partial<GameState["seasonState"]>): GameState {
  return {
    season: { id: "season-2", name: "Saison 2", matchdayIds: ["m1", "m2", "m3", "m4"] },
    seasonState: { seasonId: "season-2", seasonSnapshots: [], awardsRegel: awardsRegelFuerNeueSaison("season-2"), ...extra },
    rosters: [
      { playerId: "a", teamId: "T1", salary: 2 },
      { playerId: "b", teamId: "T1", salary: 10 },
      { playerId: "c", teamId: "T2", salary: 1 },
    ],
    players: [
      { id: "a", ovr: 68, rating: 68 },
      { id: "b", ovr: 61, rating: 61 },
      { id: "c", ovr: 70, rating: 70 },
    ],
    teams: [],
    disciplines: [],
  } as unknown as GameState;
}

const SPIELER = [
  { id: "a", teamId: "T1" },
  { id: "b", teamId: "T1" },
  { id: "c", teamId: "T2" },
];
const BUCHUNGEN = [
  { spieltag: 1, playerId: "a", disziplinId: "d-pow", pp: 5 },
  { spieltag: 1, playerId: "b", disziplinId: "d-pow", pp: 4 },
  { spieltag: 1, playerId: "c", disziplinId: "d-pow", pp: 3 },
  { spieltag: 2, playerId: "a", disziplinId: "d-spe", pp: 4 },
  { spieltag: 2, playerId: "b", disziplinId: "d-spe", pp: 5 },
  { spieltag: 2, playerId: "c", disziplinId: "d-spe", pp: 2 },
  { spieltag: 3, playerId: "a", disziplinId: "d-men", pp: 5 },
  { spieltag: 3, playerId: "b", disziplinId: "d-men", pp: 1 },
  { spieltag: 3, playerId: "c", disziplinId: "d-men", pp: 4 },
  { spieltag: 4, playerId: "a", disziplinId: "d-soc", pp: 3 },
  { spieltag: 4, playerId: "b", disziplinId: "d-soc", pp: 1 },
  { spieltag: 4, playerId: "c", disziplinId: "d-soc", pp: 5 },
];

describe("Awards-Katalog", () => {
  it("jedes Emblem liegt in allen drei Stufen unter public/sprites/awards", () => {
    for (const def of [...SPIELER_AWARDS, ...TEAM_AWARDS]) {
      for (const stufe of [1, 2, 3] as const) {
        expect(existsSync(join(process.cwd(), "public", awardEmblemSrc(def.emblem, stufe))), `${def.id} Stufe ${stufe}`).toBe(true);
      }
    }
  });

  it("16 Spieler-Awards und 3 Team-Auszeichnungen nach Konzept 11.3, der eine ohne Datenquelle ist als nicht vergeben markiert", () => {
    expect(SPIELER_AWARDS).toHaveLength(16);
    expect(TEAM_AWARDS.map((a) => a.id)).toEqual(["meister", "medaille", "sprung"]);
    expect(SPIELER_AWARDS.filter((a) => !a.vergeben).map((a) => a.id)).toEqual(["kapitaen"]);
    expect(awardDef("mvp")!.moral).toEqual([8, 5, 3]);
    expect(awardDef("fanliebling")!.werbewert).toEqual([0, 0, 0]);
  });
});

describe("Awards-Regel (Stempel)", () => {
  it("neues Spiel: Regel an, Wirkung an; bestehender Spielstand ohne Stempel: aus bis zum Saisonwechsel", () => {
    const neu = stempleAwardsBeimAnlegen({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" }, players: [{ id: "a", ovr: 50, rating: 50 }] } as unknown as GameState);
    expect(awardsAktiv(neu)).toBe(true);
    expect(awardsWirkungAktiv(neu)).toBe(true);
    expect(neu.seasonState.awardsRegel).toMatchObject({ regel: "an", wirkung: "an", katalog: "v1" });
    const alt = stempleAwardsNachLaden({ season: { id: "season-2" }, seasonState: { seasonId: "season-2" } } as unknown as GameState);
    expect(alt.seasonState.awardsRegel).toMatchObject({ regel: "aus", wirkung: "aus" });
    expect(awardsAktiv(alt)).toBe(false);
  });

  it("OLY_AWARDS=aus: neue Saisons ohne Regel; aus-sofort schaltet auch die laufende ab; OLY_AWARDS_WIRKUNG=aus laesst die Ehrung stehen", () => {
    process.env.OLY_AWARDS = "aus";
    expect(awardsRegelFuerNeueSaison("season-3").regel).toBe("aus");
    process.env = { ...ALT };
    const gs = spielstand();
    expect(awardsAktiv(gs)).toBe(true);
    process.env.OLY_AWARDS = "aus-sofort";
    expect(awardsAktiv(gs)).toBe(false);
    process.env = { ...ALT, OLY_AWARDS_WIRKUNG: "aus" };
    expect(awardsRegelFuerNeueSaison("season-3").wirkung).toBe("aus");
  });

  it("ein Stempel einer anderen Saison zaehlt nicht", () => {
    const gs = spielstand();
    gs.seasonState.seasonId = "season-3";
    gs.season.id = "season-3";
    expect(awardsAktiv(gs)).toBe(false);
  });
});

describe("Awards-Vergabe", () => {
  const m = modell(BUCHUNGEN, SPIELER);

  it("MVP nach PP-Summe, Gold Silber Bronze, nie nach OVR", () => {
    const { spieler } = berechneAwards({ gameState: spielstand(), modell: m });
    const mvp = spieler.filter((z) => z.awardId === "mvp").sort((x, y) => x.stufe - y.stufe);
    expect(mvp.map((z) => z.playerId)).toEqual(["a", "c", "b"]);
    expect(mvp[0]!.wert).toBe(17);
  });

  it("Farb-Awards zaehlen nur die PP der Disziplinen der Farbe", () => {
    const { spieler } = berechneAwards({ gameState: spielstand(), modell: m });
    expect(spieler.find((z) => z.awardId === "soc" && z.stufe === 1)!.playerId).toBe("c");
    expect(spieler.find((z) => z.awardId === "spe" && z.stufe === 1)!.playerId).toBe("b");
    expect(spieler.find((z) => z.awardId === "pow" && z.stufe === 1)!.playerId).toBe("a");
  });

  it("All-Star: jeder Spieler sitzt hoechstens einmal, in seiner staerksten Farbe", () => {
    const { spieler } = berechneAwards({ gameState: spielstand(), modell: m });
    const sterne = spieler.filter((z) => z.awardId === "allstar");
    expect(new Set(sterne.map((z) => z.playerId)).size).toBe(sterne.length);
    expect(sterne.length).toBeLessThanOrEqual(24);
  });

  it("Allrounder: PP-Summe in der schwaechsten Farbe; Spieler des Spieltags: Tagesbester zaehlt Gleiche mit", () => {
    const { spieler, tage } = berechneAwards({ gameState: spielstand(), modell: m });
    expect(spieler.find((z) => z.awardId === "allrounder" && z.stufe === 1)!.playerId).toBe("a");
    expect(tage.a).toEqual({ tag: 2, team: 3 });
    expect(tage.b).toEqual({ tag: 1, team: 1 });
    expect(tage.c).toEqual({ tag: 1, team: 4 });
    expect(spieler.find((z) => z.awardId === "spieltag" && z.stufe === 1)!.playerId).toBe("a");
  });

  it("Most Improved Player: Attributzuwachs seit Saisonbeginn, schon in der ersten Saison, ohne Bankspieler", () => {
    const stand = spielstand();
    const mitAttributen = (id: string, zuwachs: number) => ({
      ...stand.players.find((p) => p.id === id)!,
      attributeSheetStats: Object.fromEntries(playerGeneratorAttributeKeys.map((k, i) => [k, 50 + (i === 0 ? zuwachs : 0)])),
      seasonTrainingAccumulator: { seasonId: "season-2", startAttribute: Object.fromEntries(playerGeneratorAttributeKeys.map((k) => [k, 50])) },
    });
    const zwei = { ...stand, players: [mitAttributen("a", 3), mitAttributen("b", 8), mitAttributen("c", -2)] } as unknown as GameState;
    const mip = berechneAwards({ gameState: zwei, modell: m }).spieler.filter((z) => z.awardId === "mip");
    expect(mip.map((z) => z.playerId)).toEqual(["b", "a"]);
    expect(mip[0]!.wert).toBe(8);
    // Nur ein Einsatz an vier gespielten Spieltagen: trotz groesstem Zuwachs kein Preis.
    const bank = modell([...BUCHUNGEN.filter((b) => b.playerId !== "b"), { spieltag: 1, playerId: "b", disziplinId: "d-pow", pp: 4 }], SPIELER);
    const ohneB = berechneAwards({ gameState: zwei, modell: { ...bank, gespielteSpieltage: [1, 2, 3, 4] } }).spieler.filter((z) => z.awardId === "mip");
    expect(ohneB.map((z) => z.playerId)).toEqual(["a"]);
  });

  it("Schnaeppchen: PP je C Gehalt, mindestens die Haelfte der Spieltage im Einsatz", () => {
    const { spieler } = berechneAwards({ gameState: spielstand(), modell: m });
    expect(spieler.find((z) => z.awardId === "schnaeppchen" && z.stufe === 1)!.playerId).toBe("c");
  });

  it("Eisernes Herz: nur wer in der Saison keine Verletzung hatte", () => {
    const gs = spielstand();
    (gs.players as unknown as Array<Record<string, unknown>>)[0]!.injuryHistory = [{ seasonId: "season-2", matchdayId: "m2", matchdaysMissed: 1 }];
    const { spieler } = berechneAwards({ gameState: gs, modell: m });
    expect(spieler.filter((z) => z.awardId === "eisern").map((z) => z.playerId)).not.toContain("a");
  });

  it("Rookie und Neuzugang erst ab Saison 2 und nur mit Vorsaison-Archiv", () => {
    const eins = spielstand();
    eins.season.id = "season-1";
    eins.seasonState.seasonId = "season-1";
    eins.seasonState.awardsRegel = awardsRegelFuerNeueSaison("season-1");
    expect(berechneAwards({ gameState: eins, modell: m }).spieler.some((z) => z.awardId === "rookie" || z.awardId === "neuzugang")).toBe(false);
    const zwei = spielstand({
      seasonSnapshots: [
        {
          seasonId: "season-1",
          seasonName: "S1",
          archivedAt: "x",
          finalStandings: [{ teamId: "T1", teamCode: "T1", teamName: "T1", rank: 1 }],
          playerPerformances: [
            { playerId: "a", playerName: "a", teamId: "T9", appearances: 5, totalPoints: 10 },
            { playerId: "b", playerName: "b", teamId: "T1", appearances: 5, totalPoints: 10 },
          ],
        },
      ] as never,
    });
    const { spieler } = berechneAwards({ gameState: zwei, modell: m });
    expect(spieler.find((z) => z.awardId === "rookie")!.playerId).toBe("c");
    expect(spieler.find((z) => z.awardId === "neuzugang")!.playerId).toBe("a");
  });

  it("Wirkung nach Konzept 11.4 mit Deckel je Spieler: Moral hoechstens +12, Werbewert hoechstens +15", () => {
    const zeilen = Array.from({ length: 6 }, (_, i) => ({ awardId: i % 2 ? "mvp" : "mip", playerId: "a", stufe: 1 as const, wert: 1, text: "", teamId: "T1" }));
    const w = wirkungAusZeilen(zeilen).a!;
    expect(w.moral).toBe(AWARDS_DECKEL.moral);
    expect(w.werbewert).toBe(AWARDS_DECKEL.werbewert);
    expect(wirkungAusZeilen([{ awardId: "mvp", playerId: "b", stufe: 2, wert: 1, text: "", teamId: "T1" }]).b).toMatchObject({ moral: 5, werbewert: 6 });
    // Fan-Liebling hat keinen Werbewert, nur Moral.
    expect(wirkungAusZeilen([{ awardId: "fanliebling", playerId: "b", stufe: 1, wert: 1, text: "", teamId: "T1" }]).b).toMatchObject({ moral: 4, werbewert: 0 });
  });

  it("bucheAwards ist idempotent und bucht nur mit gueltigem Stempel", () => {
    const gs = spielstand();
    const gebucht = bucheAwards(gs, { modell: m, jetzt: "2026-11-29T00:00:00Z" });
    expect(gebucht.seasonState.awardsVergabe!.seasonId).toBe("season-2");
    expect(gebucht.seasonState.awardsVergabe!.spieler.length).toBeGreaterThan(5);
    expect(bucheAwards(gebucht, { modell: m })).toBe(gebucht);
    const aus = spielstand({ awardsRegel: { seasonId: "season-2", regel: "aus", katalog: "v1", wirkung: "aus" } });
    expect(bucheAwards(aus, { modell: m })).toBe(aus);
  });

  it("Moral und Werbewert wirken in der Folgesaison aus dem Stempel, nur mit Wirkung an", () => {
    const wirkung = { a: { moral: 8, werbewert: 10, text: "Awards: MVP der Saison Gold" } };
    const gs = spielstand({ awardsRegel: awardsRegelFuerNeueSaison("season-2", { wirkungVorsaison: wirkung }) });
    expect(awardsMoralZuschlag(gs, "a")).toEqual({ punkte: 8, text: "Awards: MVP der Saison Gold" });
    expect(awardsWerbewertFuer(gs, "a")).toBe(10);
    expect(awardsMoralZuschlag(gs, "b")).toBeNull();
    const ohne = spielstand({ awardsRegel: { ...awardsRegelFuerNeueSaison("season-2", { wirkungVorsaison: wirkung }), wirkung: "aus" } });
    expect(awardsMoralZuschlag(ohne, "a")).toBeNull();
    expect(awardsWerbewertFuer(ohne, "a")).toBe(0);
  });
});
