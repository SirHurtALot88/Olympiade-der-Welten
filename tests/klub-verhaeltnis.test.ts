import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bucheKlubAbschiede, bucheKlubMoral, bucheKlubSaisonende, klubWert } from "@/lib/klub/klub-buch";
import { klubStufe } from "@/lib/klub/klub-regeln";
import { klubSichtFuer } from "@/lib/klub/klub-sicht";
import {
  klubVerhaeltnisAktivFuer,
  klubVerhaeltnisSchalter,
  stempleKlubVerhaeltnis,
  stempleKlubVerhaeltnisNeuesSpiel,
} from "@/lib/resolve/klub-verhaeltnis";

const ENV = ["OLY_KLUB_VERHAELTNIS", "NEXT_PUBLIC_OLY_KLUB_VERHAELTNIS"] as const;
const gemerkt: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

function spielstand(saison = 1, rest: Record<string, unknown> = {}, seasonState: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, name: `Season ${saison}`, matchdayIds: [`${id}-md-1`, `${id}-md-2`] },
    seasonState: { seasonId: id, matchdayResults: [], ...seasonState },
    teams: [
      { teamId: "A-A", name: "Alpha" },
      { teamId: "B-B", name: "Beta" },
    ],
    players: [{ id: "p1", name: "Amber" }],
    rosters: [{ teamId: "A-A", playerId: "p1", salary: 10 }],
    playerMoraleState: [{ playerId: "p1", teamId: "A-A", morale: 74, contractIntent: "willing_to_extend" }],
    transferHistory: [],
    playerDemands: [],
    teamCaptains: [],
    ...rest,
  } as never;
}

const neu = (saison = 1, rest: Record<string, unknown> = {}, seasonState: Record<string, unknown> = {}) =>
  stempleKlubVerhaeltnisNeuesSpiel(spielstand(saison, rest, seasonState)) as never;

const paar = (gs: never, teamId = "A-A") => (gs as { seasonState: { klubBuch: { paare: Record<string, Record<string, { f: number; b: number; s: number }>> } } }).seasonState.klubBuch.paare.p1![teamId]!;

const verkauf = (saison: number, id = "t1", extra: Record<string, unknown> = {}) => ({
  id,
  playerId: "p1",
  seasonId: `season-${saison}`,
  transferType: "sell",
  fromTeamId: "A-A",
  toTeamId: null,
  fee: 5,
  salary: 10,
  happenedAt: "2026-01-01T00:00:00Z",
  ...extra,
});

describe("klubVerhaeltnis: Stempel, nur neue Spiele, Rückweg", () => {
  it("Schalter: leer = neu, alt = alt", () => {
    expect(klubVerhaeltnisSchalter()).toBe("neu");
    process.env.OLY_KLUB_VERHAELTNIS = "alt";
    expect(klubVerhaeltnisSchalter()).toBe("alt");
  });

  it("neues Spiel bekommt neu und behält es über den Saisonwechsel, idempotent", () => {
    const gs = neu();
    expect(klubVerhaeltnisAktivFuer(gs)).toBe(true);
    expect(stempleKlubVerhaeltnis(gs)).toBe(gs);
    const naechste = stempleKlubVerhaeltnis(spielstand(2, {}, { klubVerhaeltnis: (gs as { seasonState: { klubVerhaeltnis: unknown } }).seasonState.klubVerhaeltnis }));
    expect(klubVerhaeltnisAktivFuer(naechste)).toBe(true);
  });

  it("laufender Spielstand bleibt alt und bucht nichts", () => {
    const gs = stempleKlubVerhaeltnis(spielstand(3, { transferHistory: [verkauf(3)] }));
    expect(klubVerhaeltnisAktivFuer(gs)).toBe(false);
    expect(bucheKlubAbschiede(gs)).toBe(gs);
    expect(bucheKlubSaisonende(gs, gs)).toBe(gs);
    expect(bucheKlubMoral(gs, "season-3-md-1")).toBe(gs);
  });

  it("Rückweg: nichts mehr gebucht und Anzeige aus", () => {
    const gs = neu();
    process.env.OLY_KLUB_VERHAELTNIS = "alt";
    const zurueck = stempleKlubVerhaeltnis(gs);
    expect(klubVerhaeltnisAktivFuer(zurueck)).toBe(false);
    expect(klubSichtFuer({ gameState: zurueck, playerId: "p1", betrachterTeamId: "A-A", stufe: 3 })).toBeNull();
  });
});

describe("klubVerhaeltnis: Buchung", () => {
  it("Stufen nach Konzept", () => {
    expect([70, 35, 12, 11, -11, -12, -35, -70].map((w) => klubStufe(w).id)).toEqual([
      "herzensklub",
      "verbunden",
      "wohlgesonnen",
      "neutral",
      "neutral",
      "kuehl",
      "groll",
      "verbrannt",
    ]);
  });

  it("Saisonende: Saison und Moral-Schnitt, genau einmal", () => {
    let gs = neu();
    gs = bucheKlubMoral(gs, "season-1-md-1") as never;
    gs = bucheKlubMoral(gs, "season-1-md-1") as never;
    const gebucht = bucheKlubSaisonende(gs, gs) as never;
    expect(klubWert(paar(gebucht))).toBe(10);
    expect(paar(gebucht).s).toBe(1);
    expect(bucheKlubSaisonende(gebucht, gebucht)).toBe(gebucht);
  });

  it("Verkauf trotz Zufriedenheit: -20, danach Hälfte fest, Hälfte verblasst", () => {
    const gs = neu(1, { rosters: [], transferHistory: [verkauf(1)] });
    const gebucht = bucheKlubAbschiede(gs) as never;
    expect(paar(gebucht)).toMatchObject({ f: -10, b: -10 });
    expect(bucheKlubAbschiede(gebucht)).toBe(gebucht);

    // Ende der Abschieds-Saison: noch kein Verblassen, eine Saison später schon.
    const ende1 = bucheKlubSaisonende(gebucht, gebucht) as never;
    expect(paar(ende1).b).toBe(-10);
    const saison2 = { ...(ende1 as object), season: { id: "season-2", name: "Season 2", matchdayIds: [] }, seasonState: { ...(ende1 as { seasonState: object }).seasonState, seasonId: "season-2" } } as never;
    const ende2 = bucheKlubSaisonende(saison2, saison2) as never;
    expect(paar(ende2).b).toBeCloseTo(-8.5, 1);
    expect(paar(ende2).f).toBe(-10);
  });

  it("wollte weg und durfte gehen: +10; unzufrieden zählt dagegen", () => {
    const morale = [{ playerId: "p1", teamId: "A-A", morale: 30, contractIntent: "considering_exit" }];
    const gs = bucheKlubAbschiede(neu(1, { rosters: [], playerMoraleState: morale, transferHistory: [verkauf(1)] })) as never;
    expect(klubWert(paar(gs))).toBe(0);
  });

  it("Auflösung ohne Abfindung: -25", () => {
    const gs = bucheKlubAbschiede(neu(1, { rosters: [], transferHistory: [verkauf(1, "c1", { transferType: "contract_exit", source: "contract_dissolution_accepted", buyoutCost: 0 })] })) as never;
    expect(klubWert(paar(gs))).toBe(-25);
  });

  it("Handliste: Startwert gilt ohne Laufbahn beim Klub", () => {
    const gs = neu(1, {
      players: [{ id: "player-0705-shadowhunter", name: "Shadowhunter" }],
      rosters: [{ teamId: "A-A", playerId: "player-0705-shadowhunter", salary: 1 }],
      teams: [
        { teamId: "A-A", name: "Alpha" },
        { teamId: "B-P", name: "Black Panthers" },
      ],
    });
    const sicht = klubSichtFuer({ gameState: gs, playerId: "player-0705-shadowhunter", betrachterTeamId: "A-A", stufe: 3 })!;
    expect(sicht.zeilen.find((z) => z.teamId === "B-P")).toMatchObject({ wert: 50, stufe: { id: "verbunden" } });
  });
});

describe("klubVerhaeltnis: wer sieht was", () => {
  const gebucht = () => {
    const gs = neu();
    return bucheKlubSaisonende(gs, gs) as never;
  };

  it("eigener Spieler: Zahl und Tagebuch", () => {
    const sicht = klubSichtFuer({ gameState: gebucht(), playerId: "p1", betrachterTeamId: "A-A", stufe: 3 })!;
    expect(sicht.art).toBe("zahl");
    expect(sicht.zeilen[0]!.wert).toBe(10);
    expect(sicht.tagebuch?.teamId).toBe("A-A");
  });

  it("fremd gescoutet: nur die Stufe; ungescoutet: nur die Karriere", () => {
    const wort = klubSichtFuer({ gameState: gebucht(), playerId: "p1", betrachterTeamId: "B-B", stufe: 1 })!;
    expect(wort.zeilen[0]).toMatchObject({ wert: null, stufe: { id: "neutral" } });
    expect(wort.tagebuch).toBeNull();
    const karriere = klubSichtFuer({ gameState: gebucht(), playerId: "p1", betrachterTeamId: "B-B", stufe: 0 })!;
    expect(karriere.zeilen[0]).toMatchObject({ wert: null, stufe: null });
  });

  it("früherer eigener Spieler: Zahl zum eigenen Klub", () => {
    const sicht = klubSichtFuer({ gameState: gebucht(), playerId: "p1", betrachterTeamId: "A-A", stufe: 0 })!;
    expect(sicht.zeilen[0]!.wert).toBe(10);
  });
});
