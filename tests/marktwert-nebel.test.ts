/**
 * MARKTWERT-NEBEL (Stempel marktwertNebel, Chris 21.12.): Bekanntheit des Zukunftsaufschlags und Spanne bei Fremden.
 * Kern (Bekanntheit, Spanne), Spielstand (Einsaetze wirken auf den Marktwert, Rueckweg) und die Sicht je Betrachter.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MW_ZAHLEN, aufschlagFaktorFuer, bekanntheitFuer } from "@/lib/marktwert/marktwert-kern";
import { jugendBreite, marktwertAnzeigeSortWert, marktwertAnzeigeVon, spannenHalbbreite } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertAnzeigeFuerTeam, marktwertFuerBrowser } from "@/lib/marktwert/marktwert-sicht";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertAufschlagNeuesSpiel } from "@/lib/resolve/marktwert-aufschlag";
import { marktwertNebelAktivFuer, stempleMarktwertNebelNeuesSpiel } from "@/lib/resolve/marktwert-nebel";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import type { GameState } from "@/lib/data/olyDataTypes";

const bk = (einsaetze: number, leistung = 0, ruf = MW_ZAHLEN.rufNull) => bekanntheitFuer({ einsaetze, leistung, ruf, tage: 10 });

describe("Bekanntheit (Kern)", () => {
  it("ohne Einsatz fast nichts, nach einer Saison etwa zwei Drittel, nach zwei Saisons ueber 85 %", () => {
    expect(bk(0)).toBeCloseTo(MW_ZAHLEN.bekanntheit.grund, 9);
    expect(bk(10)).toBeGreaterThan(0.6);
    expect(bk(10)).toBeLessThan(0.7);
    expect(bk(20)).toBeGreaterThan(0.85);
    expect(bk(20)).toBeLessThan(1);
  });

  it("waechst nur mit Einsaetzen, gute Leistung beschleunigt, schlechte bremst nicht, Ruf ueber neutral zaehlt mit", () => {
    let vorher = -1;
    for (const e of [0, 2, 5, 10, 20, 40]) {
      expect(bk(e)).toBeGreaterThan(vorher);
      vorher = bk(e);
    }
    expect(bk(5, 1)).toBeGreaterThan(bk(5, 0));
    expect(bk(5, -1)).toBeCloseTo(bk(5, 0), 9);
    expect(bk(0, 0, 0.8)).toBeGreaterThan(bk(0, 0, MW_ZAHLEN.rufNull));
    expect(bk(0, 0, 0)).toBeCloseTo(bk(0), 9);
  });

  it("keine harte Klammer, aber nie ueber 1", () => {
    expect(bk(1000, 5, 1)).toBeLessThanOrEqual(1);
    expect(bk(1000)).toBeGreaterThan(0.999);
  });

  it("Aufschlag mit Bekanntheit: ohne Einsatz fast x1, mit voller Bekanntheit der volle Wert, ohne Angabe wie bisher", () => {
    const e = { alter: 18, rating: 51, wahreLuecke: 48, hype01: 0.5 };
    const voll = aufschlagFaktorFuer(e);
    expect(voll).toBeGreaterThan(3);
    expect(aufschlagFaktorFuer({ ...e, bekanntheit: 1 })).toBeCloseTo(voll, 9);
    expect(aufschlagFaktorFuer({ ...e, bekanntheit: 0 })).toBe(1);
    const neu = aufschlagFaktorFuer({ ...e, bekanntheit: bk(0) });
    expect(neu).toBeGreaterThan(1);
    expect(neu).toBeLessThan(1.3);
    // normaler Junger bleibt bei jeder Bekanntheit 1
    expect(aufschlagFaktorFuer({ alter: 18, rating: 50, wahreLuecke: 16, hype01: 0.5, bekanntheit: 0.3 })).toBe(1);
  });
});

describe("Spanne (Anzeige)", () => {
  it("je Stufe enger, ungescoutet sehr breit, Jugend breiter nur bei Stufe 0 und 1", () => {
    const breiten = [0, 1, 2, 3, 4, 5].map(spannenHalbbreite);
    for (let i = 1; i < breiten.length; i++) expect(breiten[i]!).toBeLessThan(breiten[i - 1]!);
    expect(breiten[0]).toBeGreaterThanOrEqual(0.4);
    expect(breiten[5]).toBeLessThanOrEqual(0.05);
    expect(jugendBreite(0, 18)).toBeGreaterThan(jugendBreite(0, 22));
    expect(jugendBreite(0, 24)).toBe(1);
    expect(jugendBreite(0, null)).toBe(1);
    expect(jugendBreite(2, 18)).toBe(1);
  });

  it("der wahre Wert liegt in der Spanne, nie in der Mitte, nie am Rand; Sortieren liest den unteren Rand", () => {
    for (let i = 0; i < 80; i++) {
      const wahr = 5 + i * 1.3;
      for (const stufe of [0, 1, 2, 3, 4, 5]) {
        const a = marktwertAnzeigeVon(wahr, `p${i}`, { exakt: false, stufe, alter: 18 + (i % 10) });
        expect(a.exakt).toBe(false);
        expect(a.von).toBeLessThanOrEqual(wahr);
        expect(a.bis).toBeGreaterThanOrEqual(wahr);
        const mitte = (a.von + a.bis) / 2;
        // Bei enger Spanne (hohe Stufe) frisst die Rundung auf 0,1 den Abstand; die Mitte-Pruefung gilt dort, wo die Breite sie traegt.
        if (stufe <= 3) expect(Math.abs(wahr - mitte)).toBeGreaterThan((a.bis - a.von) * 0.05);
        expect(marktwertAnzeigeSortWert(a)).toBe(a.von);
      }
    }
  });

  it("junge Ungescoutete haben die breitere Spanne als gleich teure Aeltere", () => {
    const breite = (alter: number) => {
      const a = marktwertAnzeigeVon(40, "x", { exakt: false, stufe: 0, alter });
      return a.bis - a.von;
    };
    expect(breite(18)).toBeGreaterThan(breite(30));
  });

  it("eigene Spieler und ohne Eingabe: eine genaue Zahl", () => {
    expect(marktwertAnzeigeVon(24.567, "p", { exakt: true, stufe: 0 })).toEqual({ von: 24.57, bis: 24.57, exakt: true });
    expect(marktwertAnzeigeVon(24.567)).toEqual({ von: 24.57, bis: 24.57, exakt: true });
  });
});

const ATTR = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];
const spieler = (id: string, wert: number, mw: number) => ({ id, name: id, marketValue: mw, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])) });
const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT", "OLY_MARKTWERT_AUFSCHLAG", "OLY_MARKTWERT_NEBEL", "NEXT_PUBLIC_OLY_MARKTWERT_NEBEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function welt(nebel: boolean, einsaetze = 0): GameState {
  const id = "season-1";
  const liste = Array.from({ length: 40 }, (_, i) => spieler(`p${i}`, 30 + i, 5 + i * 1.2));
  liste.push(spieler("wunder", 51, 13.7), spieler("normal", 51, 13.7));
  const lebenslauf = (playerId: string, alter: number) => ({ playerId, alterBasis: alter, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 });
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    teams: [{ teamId: "T1", name: "Eins", shortCode: "E", cash: 100 }, { teamId: "T2", name: "Zwei", shortCode: "Z", cash: 100 }],
    seasonState: {
      seasonId: id, matchdayResults: [], alterRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] },
      teamControlSettings: { T1: { teamId: "T1", controlMode: "manual", ownerId: "user_local" }, T2: { teamId: "T2", controlMode: "ai", ownerId: "ai" } },
    },
    players: liste,
    rosters: [{ id: "r1", teamId: "T1", playerId: "p3", salary: 1, contractLength: 2 }, { id: "r2", teamId: "T2", playerId: "wunder", salary: 1, contractLength: 2 }],
    playerLifecycle: [...liste.slice(0, 40).map((p, i) => lebenslauf(p.id, 24 + (i % 5))), lebenslauf("wunder", 18), lebenslauf("normal", 18)],
    playerPotential: [
      { playerId: "wunder", hiddenPotentialScore: 95, potentialBand: "high", confidence: 1, source: "generated" },
      { playerId: "normal", hiddenPotentialScore: 68, potentialBand: "mid", confidence: 1, source: "generated" },
    ],
    playerFormState: einsaetze > 0 ? [{ playerId: "wunder", teamId: "T2", form: 50, lastSeasonId: id, lastMatchdayId: `${id}-md-1`, appearances: einsaetze }] : [],
  } as never as GameState;
  gs = stempleMarktwertModellNeuesSpiel(gs);
  gs = stempleMarktwertAufschlagNeuesSpiel(gs);
  if (nebel) gs = stempleMarktwertNebelNeuesSpiel(gs);
  return gs;
}

describe("Marktwert-Nebel im Spielstand", () => {
  beforeEach(() => { for (const n of ENV) { gemerkt[n] = process.env[n]; delete process.env[n]; } });
  afterEach(() => { for (const n of ENV) { if (gemerkt[n] === undefined) delete process.env[n]; else process.env[n] = gemerkt[n]; } });
  const mw = (gs: GameState, id: string) => marktwertFuer(gs, gs.players.find((p) => p.id === id) as never);

  it("ohne Einsaetze ist das Wunderkind kaum teurer als der normale Junge, mit Einsaetzen waechst der Preis auf den vollen Wert", () => {
    const voll = mw(welt(false), "wunder");
    const normal = mw(welt(false), "normal");
    expect(voll).toBeGreaterThan(normal * 2.4);
    const neu = mw(welt(true), "wunder");
    expect(neu).toBeLessThan(normal * 1.35);
    expect(neu).toBeLessThan(voll / 2);
    const nachSaison = mw(welt(true, 10), "wunder");
    const nachZwei = mw(welt(true, 20), "wunder");
    expect(nachSaison).toBeGreaterThan(neu * 1.5);
    expect(nachZwei).toBeGreaterThan(nachSaison);
    expect(nachZwei).toBeLessThan(voll);
    expect(mw(welt(true), "normal")).toBeCloseTo(normal, 6);
  });

  it("nur neue Spiele und Rueckweg: ohne Marke und mit OLY_MARKTWERT_NEBEL=alt-sofort gilt der volle Aufschlag wie bisher", () => {
    expect(marktwertNebelAktivFuer(welt(true))).toBe(true);
    expect(marktwertNebelAktivFuer(welt(false))).toBe(false);
    const gs = welt(true);
    const verdeckt = mw(gs, "wunder");
    process.env.OLY_MARKTWERT_NEBEL = "alt-sofort";
    expect(marktwertNebelAktivFuer(gs)).toBe(false);
    expect(mw(gs, "wunder")).toBeGreaterThan(verdeckt * 2);
  });

  it("Sicht: eigene exakt, Fremde als Spanne mit dem wahren Wert darin; ohne Stempel alle genau; das Buch bleibt draussen", () => {
    const gs = welt(true);
    const aus = marktwertFuerBrowser(gs, gs, "user_local");
    const eigen = aus.players.find((p) => p.id === "p3")!.marktwertAnzeige!;
    expect(eigen.exakt).toBe(true);
    const fremd = aus.players.find((p) => p.id === "p20")!;
    const a = fremd.marktwertAnzeige!;
    const wahr = mw(gs, "p20");
    expect(a.exakt).toBe(false);
    expect(a.von).toBeLessThan(wahr);
    expect(a.bis).toBeGreaterThan(wahr);
    expect(aus.seasonState.marktwertBuch).toBeUndefined();
    const ohne = welt(false);
    const alle = marktwertFuerBrowser(ohne, ohne, "user_local");
    expect(alle.players.every((p) => p.marktwertAnzeige?.exakt === true)).toBe(true);
  });

  it("marktwertAnzeigeFuerTeam: dasselbe wie die Auslieferung, null ohne Stempel, eigener Spieler exakt", () => {
    const gs = welt(true);
    const aus = marktwertFuerBrowser(gs, gs, "user_local");
    const p = gs.players.find((q) => q.id === "p20")!;
    expect(marktwertAnzeigeFuerTeam(gs, "T1", p)).toEqual(aus.players.find((q) => q.id === "p20")!.marktwertAnzeige);
    expect(marktwertAnzeigeFuerTeam(gs, "T1", gs.players.find((q) => q.id === "p3")!)!.exakt).toBe(true);
    expect(marktwertAnzeigeFuerTeam(welt(false), "T1", p)).toBeNull();
  });
});
