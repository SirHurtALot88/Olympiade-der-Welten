import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { KbBudget } from "@/lib/ai/kaeufer-gebot-kern";
import { schonGewechselt } from "@/lib/ai/ki-tausch";
import { mehrWechselAktivFuer, mehrWechselFuer, stempleMehrWechsel, stempleMehrWechselNeuesSpiel } from "@/lib/resolve/mehr-wechsel";
import { schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import type { SchattenTeam, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const ENV = ["OLY_MEHR_WECHSEL", "NEXT_PUBLIC_OLY_MEHR_WECHSEL"] as const;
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

function spielstand(saison = 1, rest: Record<string, unknown> = {}, historie: unknown[] = []) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-matchday-1`, `${id}-matchday-2`] },
    seasonState: { seasonId: id, matchdayResults: [], ...rest },
    transferHistory: historie,
  } as never;
}

describe("mehrWechsel: Stempel, nur neue Spiele, Rueckweg", () => {
  it("neues Spiel stempelt neu und traegt die Marke in die naechste Saison", () => {
    const s1 = stempleMehrWechselNeuesSpiel(spielstand());
    expect(mehrWechselAktivFuer(s1)).toBe(true);
    const s2 = stempleMehrWechsel(spielstand(2, { mehrWechsel: (s1 as { seasonState: { mehrWechsel: unknown } }).seasonState.mehrWechsel }));
    expect(mehrWechselFuer(s2)).toBe("neu");
  });

  it("laufender Spielstand ohne Marke bleibt alt, auch nach dem Stempeln", () => {
    const gs = spielstand(3);
    expect(mehrWechselAktivFuer(gs)).toBe(false);
    expect(mehrWechselAktivFuer(stempleMehrWechsel(gs))).toBe(false);
  });

  it("Notbremse alt-sofort wirkt sofort", () => {
    const gs = stempleMehrWechselNeuesSpiel(spielstand());
    process.env.OLY_MEHR_WECHSEL = "alt-sofort";
    expect(mehrWechselAktivFuer(gs)).toBe(false);
  });
});

describe("mehrWechsel: ein Wechsel je Saison", () => {
  const abgabe = (playerId: string, seasonId: string) => ({ id: `t-${playerId}`, playerId, seasonId, matchdayId: `${seasonId}-matchday-2`, transferType: "sell", fromTeamId: "A", toTeamId: null, fee: 1, happenedAt: "2030-01-01T00:00:00Z" });

  it("merkt nur Abgaben dieser Saison und gilt nur mit Stempel", () => {
    const historie = [abgabe("heute", "season-2"), abgabe("frueher", "season-1")];
    const neu = stempleMehrWechselNeuesSpiel(spielstand(2, {}, historie));
    expect([...schonGewechselt(neu)]).toEqual(["heute"]);
    expect(schonGewechselt(spielstand(2, {}, historie)).size).toBe(0);
  });
});

describe("mehrWechsel: Geld eines ueberbotenen Gebots wird wieder frei", () => {
  it("gibFrei stellt den Rest wieder her, nie ueber das Freie hinaus", () => {
    const b = new KbBudget(10);
    expect(b.reserviere(8)).toBe(true);
    expect(b.reserviere(5)).toBe(false);
    b.gibFrei(8);
    expect(b.rest).toBe(10);
    b.gibFrei(3);
    expect(b.rest).toBe(10);
  });
});

describe("mehrWechsel: Ausland ohne feste Kaeuferzahl", () => {
  function welt() {
    const mws = new Map<string, number>();
    const klub = (id: string, k: SchattenTeam["k"], n: number, mw: number, kasse: number): SchattenTeam => ({
      id,
      k,
      kasse,
      staerke: mw * 6,
      spieler: Array.from({ length: n }, (_, i) => {
        const p = `${id}-${i}`;
        mws.set(p, mw + i * 0.5);
        return { p, g: 3, e: 9 };
      }),
    });
    const teams: SchattenTeam[] = [];
    for (let i = 0; i < 8; i += 1) teams.push(klub(`AUR-1-0${i + 1}`, "AUR", 12, 10 + i, 400 - i * 20));
    for (let i = 0; i < 8; i += 1) teams.push(klub(`VES-1-0${i + 1}`, "VES", 13, 5 + i * 0.5, 100));
    const w: SchattenWeltDaten = { version: 1, angelegtNach: 1, letzterAbschluss: 1, teams, verlauf: [] };
    const stamm = teams.map((t) => ({ id: t.id, k: t.k, b: t.staerke ?? 60 }) as never);
    return { w, mws, stamm };
  }
  const handeln = (mehrWechsel: boolean) => {
    const { w, mws, stamm } = welt();
    return schattenHandelsrunde({ welt: w, stamm, mwVon: (id) => mws.get(id), unserBestes6: 600, saison: 3, kennung: "3:mitte", seed: "t", mehrWechsel });
  };

  it("mehr Wechsel als vorher, niemand unter 11, kein Spieler doppelt, keine Kasse im Minus", () => {
    const alt = handeln(false);
    const neu = handeln(true);
    expect(neu.kaeufe).toBeGreaterThan(alt.kaeufe);
    for (const t of neu.welt.teams) {
      expect(t.spieler.length).toBeGreaterThanOrEqual(11);
      expect(t.kasse).toBeGreaterThanOrEqual(0);
    }
    const alle = neu.welt.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(alle).size).toBe(alle.length);
  });
});
