import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueKommentarWeltfakten, kommentarMetaFuer, punkteText, zahlwort } from "@/lib/foundation/battle-arena/kommentar-weltfakten";

/**
 * Weltfakten der Kommentatoren (docs/regeln/kommentar-gespraech.md) gegen einen kleinen erfundenen Spielstand. Die Rechenstellen, die der
 * Baustein nur liest (Zeitungs-Tabelle, Medaillen-Modell, Awards, Zuwachs, Derby), sind hier ersetzt: geprueft wird die Auswahl je Art.
 */
const welt = vi.hoisted(() => ({
  tabelle: [] as Array<{ klub: { id: string }; rang: number; punkte: number }>,
  tage: [] as unknown[],
  buchungen: [] as Array<{ spieltag: number; playerId: string; disziplinId: string; pp: number }>,
  zuwachs: [] as string[],
  derby: 0,
}));
vi.mock("@/lib/zeitung/lage", () => ({
  ladeSaison: () => ({ liga: 2, klubs: new Map([["h", {}], ["g", {}], ["x", {}], ["y", {}], ["z", {}], ["w", {}]]), tage: welt.tage, gameState: undefined }),
  tabelle: () => welt.tabelle,
  fertigeSpieltage: () => [1, 2, 3, 4, 5, 6],
}));
vi.mock("@/lib/zeitung/baustein", () => ({
  verlauf: (_s: unknown, klub: string) => (klub === "h" ? [1, 2, 3, 4].map((nr) => ({ nr, ausgang: "n", gegnerId: nr === 4 ? "g" : "x", eigen: 0, gegner: 2 })) : [1, 2, 3, 4].map((nr) => ({ nr, ausgang: "s", gegnerId: "x", eigen: 2, gegner: 0 }))),
  folge: (L: Array<{ ausgang: string }>, passt: (a: string) => boolean) => { let n = 0; for (let i = L.length - 1; i >= 0 && passt(L[i]!.ausgang); i -= 1) n += 1; return n; },
}));
vi.mock("@/lib/medaillen/medaillen-modell", () => ({ baueSaisonModell: () => ({ buchungen: welt.buchungen }) }));
vi.mock("@/lib/awards/awards-vergabe", () => ({
  berechneAwards: ({ modell }: { modell: { buchungen: Array<{ playerId: string; pp: number }> } }, opts: { rang: Record<string, unknown> }) => {
    const pp = new Map<string, number>();
    for (const b of modell.buchungen) pp.set(b.playerId, (pp.get(b.playerId) ?? 0) + b.pp);
    opts.rang.mvp = [...pp].sort((a, b) => b[1] - a[1]).map(([id, wert]) => ({ id, wert }));
  },
}));
vi.mock("@/lib/foundation/bestenlisten/entwicklung-modell", () => ({ baueEntwicklungsRangliste: () => welt.zuwachs.map((playerId) => ({ playerId })) }));
vi.mock("@/lib/rivalries/derby", () => ({ DERBY_AB_INTENSITAET: 2, derbyIntensitaetZwischen: () => welt.derby }));
vi.mock("@/lib/season/league-split", () => ({ getLeagueOf: () => "liga2" }));
vi.mock("@/lib/foundation/siegpunkte-je-einsatz", () => ({ moeglichePunkteJeEinsatz: () => 3 }));

const SPIELTAGE = ["md1", "md2", "md3", "md4", "md5", "md6", "md7", "md8"];
const duell = (a: string, b: string, punkteA: number) => ({ a, b, duelle: [{ disziplinId: "climbing", punkteA, punkteB: 2 - punkteA }] });
/** h verliert Climbing zweimal, g gewinnt Climbing zweimal. */
const tage = () => [1, 2, 3, 4, 5, 6].map((nr) => ({ nr, paarungen: nr <= 2 ? [duell("h", "x", 0), duell("g", "y", 2)] : [] }));
const leistung = (playerId: string, teamId: string, tag: number, platz: number, disciplineId = "climbing") => ({ playerId, teamId, matchdayResultId: `r${tag}`, disciplineId, rankInDiscipline: platz });
/** 9 weitere Teilnehmer je Spieltag, damit das Feld 10 hat. */
const fuellfeld = (tag: number) => Array.from({ length: 40 }, (_, i) => leistung(`f${i}`, "x", tag, 100 + i));

function stand(extra: { leistungen?: unknown[]; transfers?: unknown[]; verletzungen?: unknown[] } = {}): GameState {
  const spieler = ["a", "b", "c", "d", "e", "v1", "v2"].map((id) => ({ id, name: id.toUpperCase() }));
  return {
    season: { id: "season-1", matchdayIds: SPIELTAGE },
    matchdayState: { matchdayId: "md7" },
    teams: ["h", "g", "x", "y", "z", "w"].map((teamId) => ({ teamId, name: teamId.toUpperCase() })),
    players: spieler,
    disciplines: [{ id: "climbing", name: "Climbing" }],
    transferHistory: extra.transfers ?? [],
    seasonState: {
      schedule: [],
      disciplineSchedule: [{ matchdayId: "md7", discipline1: { disciplineId: "climbing" } }],
      matchdayResults: SPIELTAGE.slice(0, 6).map((matchdayId, i) => ({ id: `r${i + 1}`, seasonId: "season-1", matchdayId, status: "preview_applied" })),
      playerDisciplinePerformances: [...(extra.leistungen ?? []), ...[1, 2, 3, 4, 5, 6].flatMap(fuellfeld)],
      injuryEvents: extra.verletzungen ?? [],
    },
  } as unknown as GameState;
}
const baue = (gs: GameState, spieler: [string[], string[]] = [["a", "b"], ["c", "d"]]) =>
  baueKommentarWeltfakten(gs, { matchdayId: "md7", disciplineId: "climbing", teams: ["h", "g"], spieler });
const arten = (L: ReturnType<typeof baue>, art: string) => L.filter((f) => f.art === art);
const platz = (ids: string[]) => ids.map((id, i) => ({ klub: { id }, rang: i + 1, punkte: [20, 19, 12, 11, 10, 3][i]! }));

beforeEach(() => {
  welt.tabelle = platz(["x", "g", "y", "z", "w", "h"]);
  welt.tage = tage();
  welt.buchungen = [];
  welt.zuwachs = [];
  welt.derby = 0;
});

describe("Zahlen", () => {
  it("schreibt bis zwoelf aus und beugt Punkte", () => {
    expect([zahlwort(2), zahlwort(12), zahlwort(13)]).toEqual(["zwei", "zwölf", "13"]);
    expect([punkteText(1), punkteText(2), punkteText(1.5)]).toEqual(["ein Punkt", "zwei Punkte", "1,5 Punkte"]);
  });
});

describe("Team-Fakten", () => {
  it("spitze_nah, keller, Serien, Disziplin, Revanche", () => {
    const f = baue(stand());
    expect(arten(f, "spitze_nah")[0]).toMatchObject({ seite: 1, spieler: null, gewicht: 8, w: { rang: "zwei", punkte: "ein Punkt", fehlt: "Es fehlt noch ein Punkt" } });
    expect(arten(f, "keller")[0]).toMatchObject({ seite: 0, w: { rang: "sechs" } });
    expect(arten(f, "sieglos")[0]).toMatchObject({ seite: 0, w: { n: "vier" } });
    expect(arten(f, "siegesserie")[0]).toMatchObject({ seite: 1, w: { n: "vier" } });
    expect(arten(f, "ungeschlagen")).toEqual([]);
    expect(arten(f, "disziplin_sieglos")[0]).toMatchObject({ seite: 0, w: { n: "zwei" } });
    expect(arten(f, "disziplin_stark")[0]).toMatchObject({ seite: 1, w: { n: "zwei", nGross: "Zwei" } });
    expect(arten(f, "revanche")[0]).toMatchObject({ seite: 0 });
    expect(arten(f, "derby")).toEqual([]);
    for (const x of f) expect(x.quelle).toBeTruthy();
  });
  it("spitzenreiter und derby", () => {
    welt.tabelle = platz(["h", "x", "y", "z", "w", "g"]);
    welt.derby = 3;
    const f = baue(stand());
    expect(arten(f, "spitzenreiter")[0]).toMatchObject({ seite: 0, w: { punkte: "ein Punkt" } });
    expect(arten(f, "derby")[0]).toMatchObject({ seite: null });
  });
  it("ohne vorherigen Spieltag nichts", () => {
    expect(baueKommentarWeltfakten(stand(), { matchdayId: "md1", disciplineId: "climbing", teams: ["h", "g"], spieler: [["a"], ["c"]] })).toEqual([]);
  });
});

describe("Personen-Fakten", () => {
  it("Plaetze der Disziplin: steigerung, stark und schwach zuletzt, erstes_mal", () => {
    const f = baue(stand({ leistungen: [leistung("a", "h", 2, 40), leistung("a", "h", 4, 3), leistung("b", "h", 4, 38), leistung("c", "g", 2, 5, "tennis")] }));
    expect(arten(f, "steigerung")[0]).toMatchObject({ spieler: "A", w: { p1: "40", p2: "drei" } });
    expect(arten(f, "stark_zuletzt")[0]).toMatchObject({ spieler: "A", w: { p: "drei" } });
    expect(arten(f, "schwach_zuletzt")[0]).toMatchObject({ spieler: "B", w: { p: "38" } });
    expect(arten(f, "erstes_mal")).toEqual([]);
    const g = baue(stand({ leistungen: [leistung("c", "g", 2, 5, "tennis"), leistung("d", "g", 2, 6)] }));
    expect(arten(g, "erstes_mal")[0]).toMatchObject({ spieler: "C", seite: 1 });
  });
  it("debuet: ohne Einsatz und neu geholt, der Draft zaehlt nicht", () => {
    const zugang = (matchdayId: string, fee: number) => ({ playerId: "a", seasonId: "season-1", matchdayId, toTeamId: "h", fromTeamId: null, fee, source: "manual" });
    expect(arten(baue(stand({ transfers: [zugang("md6", 0)] })), "debuet")[0]).toMatchObject({ spieler: "A", w: { abloesefrei: true } });
    expect(arten(baue(stand({ transfers: [zugang("md6", 5)] })), "debuet")[0]).toMatchObject({ w: { abloesefrei: false } });
    expect(arten(baue(stand({ transfers: [zugang("md1", 5)] })), "debuet")).toEqual([]);
    expect(arten(baue(stand({ transfers: [zugang("md6", 5)], leistungen: [leistung("a", "h", 6, 5)] })), "debuet")).toEqual([]);
  });
  it("PP: mvp (nur die beste Person), mvp_spitze, disziplin_top, teambester, form, zuwachs", () => {
    const tag = (spieltag: number, playerId: string, pp: number) => ({ spieltag, playerId, disziplinId: "climbing", pp });
    welt.buchungen = [tag(1, "v1", 10), tag(2, "v2", 9.4), ...[1, 2, 3, 4].map((t) => tag(t, "a", 0.5)), tag(5, "a", 2), tag(6, "a", 2.1), tag(1, "b", 1)];
    welt.zuwachs = ["c"];
    const f = baue(stand({ leistungen: [1, 2, 3, 4, 5, 6].map((t) => leistung("a", "h", t, 20)) }));
    expect(arten(f, "mvp")).toHaveLength(1);
    expect(arten(f, "mvp")[0]).toMatchObject({ spieler: "A", w: { p: "drei" } });
    expect(arten(f, "mvp_spitze")[0]).toMatchObject({ seite: null, spieler: null, w: { m: "V1", m2: "V2", abstand: "0,6" } });
    expect(arten(f, "disziplin_top").map((x) => x.spieler)).toContain("A");
    expect(arten(f, "teambester")[0]).toMatchObject({ spieler: "A" });
    expect(arten(f, "form")[0]).toMatchObject({ spieler: "A" });
    expect(arten(f, "zuwachs")[0]).toMatchObject({ spieler: "C" });
  });
  it("Buchungen ab diesem Spieltag zaehlen nicht", () => {
    welt.buchungen = [{ spieltag: 7, playerId: "a", disziplinId: "climbing", pp: 99 }];
    expect(arten(baue(stand()), "mvp")).toEqual([]);
  });
  it("rueckkehr und exklub", () => {
    const f = baue(
      stand({
        leistungen: [leistung("b", "h", 6, 9)],
        verletzungen: [{ seasonId: "season-1", playerId: "a", result: "injured", matchdayId: "md5", unavailableForMatchdays: 1 }],
        transfers: [{ playerId: "a", seasonId: "season-1", matchdayId: "md1", fromTeamId: "g", toTeamId: "h", fee: 1, source: "manual" }],
      }),
    );
    expect(arten(f, "rueckkehr")[0]).toMatchObject({ spieler: "A" });
    expect(arten(f, "exklub")[0]).toMatchObject({ spieler: "A" });
    expect(arten(f, "debuet")).toEqual([]);
  });
});

describe("Meta fuer die Arena", () => {
  const eingabe = { heimTeamId: "h", gastTeamId: "g", heim: [{ id: "a", n: "A" }], gast: [{ id: "c", n: "C" }], aufstellung: {}, spieltag: true };
  it("liefert Fakten und Siegpunkte", () => {
    const meta = kommentarMetaFuer(stand(), eingabe);
    expect(meta.siegPunkte).toBe(3);
    expect(meta.weltfakten.length).toBeGreaterThan(0);
  });
  it("Fehler in der Rechnung: leere Liste statt Absturz", () => {
    const kaputt = stand();
    (kaputt.seasonState as { matchdayResults: unknown }).matchdayResults = 5;
    const stumm = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(kommentarMetaFuer(kaputt, eingabe)).toEqual({ weltfakten: [], siegPunkte: null });
    stumm.mockRestore();
  });
});
