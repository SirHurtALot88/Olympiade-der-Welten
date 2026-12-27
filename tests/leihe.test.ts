import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { entwicklungsKaderVon, entwicklungsGehaltFuerApron, kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { beendeFaelligeLeihen, beendeLeihenZumSaisonende, fuehreLeiheAus, leiheKosten, pruefeLeihe, zieheKaufOption, type LeiheBedingungen } from "@/lib/leihe/leihe";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { getTeamApronSalaryBase } from "@/lib/season/apron-service";
import { getTeamActualSalaryTotal, getTeamNegotiatedSalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { buildLeiheMeldungen } from "@/lib/foundation/inbox-leihe";
import { kiLeihUrteil } from "@/lib/leihe/leihe-ki";
import { frischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { kaufReserviertGesamt } from "@/lib/market/angebot-vorgang";

const ENVS = ["OLY_LEIHE", "OLY_ENTWICKLUNGSPLAETZE"];
const gemerkt = new Map<string, string | undefined>();

const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

/** Zwei Klubs: A (Liga 1, 14 Spieler) verleiht an B (Liga 2, 12 Spieler). */
function spielstand(extra: Record<string, unknown> = {}): GameState {
  const spieler = (team: string, n: number, mw: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ id: `${team}-${i}`, name: `${team} ${i}`, marketValue: mw(i) }));
  const a = spieler("A", 14, (i) => 30 - i);
  const b = spieler("B", 12, (i) => 12 - i * 0.5);
  const roster = (teamId: string, liste: Array<{ id: string }>) => liste.map((p) => ({ id: `r-${p.id}`, teamId, playerId: p.id, salary: 2, negotiatedAnnualSalary: 2, contractLength: 3, upkeep: 0 }));
  return {
    season: { id: "season-1", name: "Saison 1", currentMatchday: 1, matchdayIds: ["m1", "m2", "m3", "m4", "m5", "m6"] },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "m1", status: "open" },
    scenarioMeta: { gameMode: "battle" },
    players: [...a, ...b],
    rosters: [...roster("A", a), ...roster("B", b)],
    teams: [{ teamId: "A", name: "A-Klub", cash: 50, humanControlled: false }, { teamId: "B", name: "B-Klub", cash: 50, humanControlled: true }],
    teamIdentities: [],
    transferHistory: [],
    seasonState: { seasonId: "season-1", matchdayResults: [], playerDisciplinePerformances: [], leihe: marke, leagueByTeamId: { A: "liga1", B: "liga2" }, ...extra },
  } as unknown as GameState;
}

const bedingungen: LeiheBedingungen = { verleiherTeamId: "A", ausleiherTeamId: "B", playerId: "A-11", dauer: "saisonende", gehaltsAnteil: 0.6, einsatzVersprechen: true, kaufOption: 25, rueckruf: false };
const kasse = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!.cash;
const eintrag = (gs: GameState) => gs.rosters.find((r) => r.playerId === "A-11")!;

/** `einsaetze` von `tage` gewerteten Spieltagen. */
function gespielt(gs: GameState, tage: number, einsaetze: number): GameState {
  const results = Array.from({ length: tage }, (_, i) => ({ id: `e${i}`, seasonId: "season-1", matchdayId: `m${i + 1}` }));
  const zeilen = results.slice(0, einsaetze).map((r) => ({ matchdayResultId: r.id, playerId: "A-11" }));
  return { ...gs, seasonState: { ...gs.seasonState, matchdayResults: results, playerDisciplinePerformances: zeilen } } as GameState;
}

describe("Leihe", () => {
  beforeEach(() => ENVS.forEach((e) => {
    gemerkt.set(e, process.env[e]);
    delete process.env[e];
  }));
  afterEach(() => ENVS.forEach((e) => {
    if (gemerkt.get(e) === undefined) delete process.env[e];
    else process.env[e] = gemerkt.get(e);
  }));

  it("verschiebt den Spieler, sperrt Wechsel und schiebt Geld nur von Kasse zu Kasse", () => {
    const gs = spielstand();
    expect(pruefeLeihe(gs, bedingungen)).toBeNull();
    const k = leiheKosten(gs, bedingungen);
    const neu = fuehreLeiheAus(gs, bedingungen);
    expect(eintrag(neu)).toMatchObject({ teamId: "B", leihe: { verleiherTeamId: "A", kaufOption: 25 } });
    expect(frischVerlaengertGrund(neu, "A-11")).toBe("frisch_verlaengert:leihe");
    expect(kasse(neu, "A") + kasse(neu, "B")).toBeCloseTo(100);
    // Sofort fliesst nur die Gebuehr, das Gehalt teilt sich laufend.
    expect(kasse(neu, "B")).toBeCloseTo(50 - k.gebuehr);
  });

  it("zaehlt beim Ausleiher weder fuer das Normalmaximum noch fuer die Apron", () => {
    const neu = fuehreLeiheAus(spielstand(), bedingungen);
    const kader = entwicklungsKaderVon(neu, "B");
    expect(kader.geliehenIds).toEqual(["A-11"]);
    expect(entwicklungsGehaltFuerApron(neu, "B")).toBeCloseTo(1.2);
    expect(kaderVollFuerKauf(neu, "B", "x", kader.normalMax, kader.normalMax)).toBe(false);
  });

  it("rechnet dem Ausleiher nur seinen Gehaltsanteil und dem Verleiher den Rest an", () => {
    const vorher = spielstand();
    const neu = fuehreLeiheAus(vorher, bedingungen);
    for (const summe of [getTeamActualSalaryTotal, getTeamNegotiatedSalaryTotal, (gs: GameState, t: string) => kaderJahresgehaltAmSpieltag(gs, t, 1)]) {
      expect(summe(neu, "B") - summe(vorher, "B")).toBeCloseTo(1.2);
      expect(summe(neu, "A") - summe(vorher, "A")).toBeCloseTo(-1.2);
    }
    expect(getTeamApronSalaryBase(neu, "B")).toBeCloseTo(getTeamApronSalaryBase(vorher, "B"));
  });

  it("zahlt ohne Gehalt je Spieltag den Anteil einer Winterleihe gleich mit", () => {
    const k = leiheKosten(spielstand(), { ...bedingungen, dauer: "winter" });
    expect(k.ausgleich).toBeCloseTo(0.6);
    expect(k.sofort).toBeCloseTo(k.gebuehr + 0.6);
  });

  it("lehnt Stammspieler, den Weg nach oben und eine zu billige Kaufoption ab", () => {
    const gs = spielstand();
    expect(pruefeLeihe(gs, { ...bedingungen, playerId: "A-0", kaufOption: null })).toMatch(/spielt zu viel/);
    expect(pruefeLeihe(gs, { ...bedingungen, verleiherTeamId: "B", ausleiherTeamId: "A", playerId: "B-11" })).toMatch(/nie nach oben/);
    expect(pruefeLeihe(gs, { ...bedingungen, kaufOption: 3 })).toMatch(/Marktwert/);
  });

  it("gibt am Saisonende zurueck und erstattet beim gehaltenen Versprechen die halbe Gebuehr", () => {
    const geliehen = fuehreLeiheAus(spielstand(), bedingungen);
    const gebuehr = eintrag(geliehen).leihe!.gebuehr;
    const ende = beendeLeihenZumSaisonende(gespielt(geliehen, 6, 5));
    expect(eintrag(ende).teamId).toBe("A");
    expect(eintrag(ende).leihe).toBeUndefined();
    expect(kasse(ende, "A")).toBeCloseTo(kasse(geliehen, "A") - gebuehr / 2);
    expect(beendeLeihenZumSaisonende(ende)).toBe(ende);
  });

  it("vollzieht eine gezogene Kaufoption und laesst den Vertrag mitgehen", () => {
    const geliehen = fuehreLeiheAus(spielstand(), bedingungen);
    const schluss = { ...gespielt(geliehen, 6, 4), gamePhase: "season_completed" } as GameState;
    const gezogen = zieheKaufOption(schluss, "B", "A-11");
    if (!gezogen.ok) throw new Error(gezogen.grund);
    const ende = beendeLeihenZumSaisonende(gezogen.gameState);
    expect(eintrag(ende)).toMatchObject({ teamId: "B", contractLength: 3, purchasePrice: 25 });
    expect(ende.transferHistory[0]).toMatchObject({ fromTeamId: "A", toTeamId: "B", fee: 25 });
  });

  it("meldet eine offene Kaufoption am Saisonende im Postfach", () => {
    const geliehen = fuehreLeiheAus(spielstand(), bedingungen);
    const team = geliehen.teams.find((t) => t.teamId === "B")!;
    const eingabe = { saveId: "s", team, createdAt: "" };
    expect(buildLeiheMeldungen({ ...eingabe, gameState: geliehen })).toEqual([]);
    const schluss = { ...gespielt(geliehen, 6, 4), gamePhase: "season_completed" } as GameState;
    expect(buildLeiheMeldungen({ ...eingabe, gameState: schluss })[0].title).toBe("Kaufoption: A 11");
  });

  it("laesst den KI-Verleiher ja sagen, nachbessern oder ablehnen", () => {
    const gs = spielstand();
    const angebot = { ...bedingungen, kaufOption: null, einsatzVersprechen: false, gehaltsAnteil: 0.6 };
    expect(kiLeihUrteil(gs, "B", angebot).art).toBe("ja");
    const wenig = kiLeihUrteil(gs, "B", { ...angebot, gebuehr: 0.2, gehaltsAnteil: 0.5 });
    if (wenig.art !== "gegen") throw new Error(wenig.art);
    expect(wenig.vorschlag.gebuehr).toBeGreaterThan(0.2);
    expect(kiLeihUrteil(gs, "B", wenig.vorschlag).art).toBe("ja");
    expect(kiLeihUrteil(gs, "B", { ...angebot, playerId: "A-0" }).art).toBe("nein");
  });

  it("beendet 'bis zum Winter' erst nach der Hinrunde", () => {
    const geliehen = fuehreLeiheAus(spielstand(), { ...bedingungen, dauer: "winter", kaufOption: null, einsatzVersprechen: false });
    const frueh = gespielt(geliehen, 2, 0);
    expect(beendeFaelligeLeihen(frueh)).toBe(frueh);
    expect(eintrag(beendeFaelligeLeihen(gespielt(geliehen, 3, 0))).teamId).toBe("A");
  });

  it("zwei Menschen: Gebuehr und Kaufoption sind begrenzt", () => {
    const gs = spielstand();
    const menschen = { ...gs, teams: gs.teams.map((t) => ({ ...t, humanControlled: true })) } as GameState;
    expect(pruefeLeihe(menschen, { ...bedingungen, gebuehr: 30 })).toMatch(/höchstens/);
    expect(pruefeLeihe(menschen, { ...bedingungen, kaufOption: 500 })).toMatch(/höchstens/);
    expect(pruefeLeihe(gs, { ...bedingungen, gebuehr: 30 })).toBeNull();
  });

  it("eine gezogene Kaufoption ist reserviert, und jede Zahlung steht im Journal", () => {
    const geliehen = fuehreLeiheAus(spielstand(), bedingungen);
    expect(geliehen.seasonState.klubZahlungen).toMatchObject([{ art: "leihe_gebuehr", vonTeamId: "B", anTeamId: "A" }]);
    const vorher = kaufReserviertGesamt(geliehen, "B");
    const ende = { ...gespielt(geliehen, 6, 5), gamePhase: "season_completed" } as GameState;
    const gezogen = zieheKaufOption(ende, "B", "A-11");
    if (!gezogen.ok) throw new Error(gezogen.grund);
    expect(kaufReserviertGesamt(gezogen.gameState, "B") - vorher).toBe(25);
    const danach = beendeLeihenZumSaisonende(gezogen.gameState);
    expect(eintrag(danach).teamId).toBe("B");
    expect(danach.seasonState.klubZahlungen!.map((z) => z.art)).toEqual(["leihe_gebuehr", "leihe_versprechen", "leihe_kaufoption"]);
  });
});
