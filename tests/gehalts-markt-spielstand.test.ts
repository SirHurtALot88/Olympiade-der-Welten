// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aktualisiereMarktForderung, marktForderungFensterNach, marktForderungsFaktorFuer } from "@/lib/contracts/gehalts-markt-spielstand";
import { freiStartAufschlagFuer } from "@/lib/contracts/gehalts-markt";
import { kaufForderungsFaktorFuer } from "@/lib/contracts/forderung-aufschlag";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const ENV = ["OLY_GEHALTS_MARKT", "OLY_VERHANDLUNG", "OLY_GEHALTSKURVE", "OLY_FORDERUNG_AUFSCHLAG"] as const;
const gemerkt: Record<string, string | undefined> = {};

const spieler = Array.from({ length: 24 }, (_, i) =>
  makePlayer({ id: `p${i}`, name: `P${i}`, marketValue: 5 + i * 3, displayMarketValue: 5 + i * 3, salaryDemand: 2 + i * 0.6, displaySalary: 2 + i * 0.6 }),
);
// Die ersten zwölf stehen im Kader von Team A (KI) bzw. B (KI), die letzten zwölf sind vertragslos.
const rosters = spieler.slice(0, 12).map((p, i) => makeRosterEntry({ id: `r${i}`, teamId: i % 2 ? "A-A" : "B-B", playerId: p.id, salary: p.salaryDemand, negotiatedAnnualSalary: p.salaryDemand }));

function state() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3", "md-4"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players: spieler,
    rosters,
    teams: [makeTeam({ teamId: "A-A", cash: 80 }), makeTeam({ teamId: "B-B", cash: 20 })],
    teamIdentities: [makeTeamIdentity({ teamId: "A-A" }), makeTeamIdentity({ teamId: "B-B" })],
  } as never;
}
const stempeln = () => stempleGehaltsMarkt(stempleVerhandlungRegel(state()));

describe("Gehaltsmarkt, Anbindung", () => {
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

  it("Stempel alt (Standard): Faktor 1, Spielstand unveraendert", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_GEHALTSKURVE = "alt";
    const gs = stempeln();
    expect(marktForderungsFaktorFuer(gs, spieler[20], "A-A")).toBe(1);
    expect(aktualisiereMarktForderung(gs)).toBe(gs);
    expect(kaufForderungsFaktorFuer(gs, spieler[20], "A-A")).toBe(1);
  });

  it("Oberschalter alt: auch mit Stempel neu Faktor 1", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = stempeln();
    expect(marktForderungsFaktorFuer(gs, spieler[20], "A-A")).toBe(1);
  });

  it("aktiv: ein Vertragsloser startet mit Aufschlag, einer unter Vertrag ohne Standzeit; KI-Kauf traegt den Faktor", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_GEHALTSKURVE = "alt";
    const gs = stempeln();
    const frei = marktForderungsFaktorFuer(gs, spieler[20], "A-A");
    const unterVertrag = marktForderungsFaktorFuer(gs, spieler[5], "A-A");
    expect(frei).toBeGreaterThan(unterVertrag);
    expect(Math.abs(unterVertrag - 1)).toBeLessThan(0.35);
    expect(kaufForderungsFaktorFuer(gs, spieler[20], "A-A")).toBeCloseTo(frei, 8);
    expect(freiStartAufschlagFuer(65, 0.5)).toBeGreaterThan(0);
  });

  it("Lernen am Markt: nach dem Fensterende ist der Faktor der Vertragslosen nie hoeher, bleibt ueber der Untergrenze, Buch zaehlt Fenster", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_GEHALTSKURVE = "alt";
    const gs = stempeln();
    const vorher = marktForderungsFaktorFuer(gs, spieler[20], "A-A");
    let neu: ReturnType<typeof aktualisiereMarktForderung>;
    try {
      neu = aktualisiereMarktForderung(gs);
    } catch (fehler) {
      throw new Error(`aktualisiereMarktForderung warf: ${String(fehler)}`);
    }
    const buch = neu.seasonState.marktForderung!;
    expect(buch.fenster).toBe(1);
    expect(Object.keys(buch.stand)).toHaveLength(12);
    const nachher = marktForderungsFaktorFuer(neu, spieler[20], "A-A");
    expect(nachher).toBeLessThanOrEqual(vorher + 1e-9);
    for (const f of Object.values(buch.stand)) expect(f).toBeGreaterThanOrEqual(0.9 - 1e-9);
    const nochmal = aktualisiereMarktForderung(neu);
    expect(nochmal.seasonState.marktForderung!.fenster).toBe(2);
    expect(Math.max(...Object.values(nochmal.seasonState.marktForderung!.stand))).toBeLessThanOrEqual(Math.max(...Object.values(buch.stand)) + 1e-9);
  });

  it("Fenster: Saisonmitte und letzter Spieltag", () => {
    expect(marktForderungFensterNach(2, 4)).toBe(true);
    expect(marktForderungFensterNach(4, 4)).toBe(true);
    expect(marktForderungFensterNach(1, 4)).toBe(false);
    expect(marktForderungFensterNach(3, 4)).toBe(false);
  });
});
