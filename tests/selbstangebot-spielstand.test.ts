import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aktualisiereMarktForderung } from "@/lib/contracts/gehalts-markt-spielstand";
import { aktualisiereSelbstAngebote, forderungVerhaeltnisFuer, merkeGescheitert, pruefeEinigung, selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import { buildSelbstAngebotMeldungen } from "@/lib/foundation/inbox-selbstangebote";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVertragsloseAngebot } from "@/lib/resolve/vertragslose-angebot";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const ENV = ["OLY_VERTRAGSLOSE_ANGEBOT", "OLY_GEHALTS_MARKT", "OLY_VERHANDLUNG", "OLY_GEHALTSKURVE", "OLY_FORDERUNG_AUFSCHLAG"] as const;
const gemerkt: Record<string, string | undefined> = {};

const spieler = Array.from({ length: 30 }, (_, i) =>
  makePlayer({ id: `p${i}`, name: `P${i}`, marketValue: 5 + i * 3, displayMarketValue: 5 + i * 3, salaryDemand: 2 + i * 0.6, displaySalary: 2 + i * 0.6 }),
);
// p0 bis p5: Team H-H (Mensch, nur sechs Spieler, also Luecke); p6 bis p11: Teams A-A und B-B (KI); p12 bis p29: vertragslos.
const rosters = [
  ...spieler.slice(0, 6).map((p, i) => makeRosterEntry({ id: `h${i}`, teamId: "H-H", playerId: p.id, salary: 0.3, negotiatedAnnualSalary: 0.3 })),
  ...spieler.slice(6, 12).map((p, i) => makeRosterEntry({ id: `r${i}`, teamId: i % 2 ? "A-A" : "B-B", playerId: p.id, salary: p.salaryDemand, negotiatedAnnualSalary: p.salaryDemand })),
];

function state() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3", "md-4"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    matchdayState: { matchdayId: "md-1" },
    players: spieler,
    rosters,
    teams: [makeTeam({ teamId: "H-H", cash: 600, humanControlled: true }), makeTeam({ teamId: "A-A", cash: 80 }), makeTeam({ teamId: "B-B", cash: 20 })],
    teamIdentities: [makeTeamIdentity({ teamId: "H-H" }), makeTeamIdentity({ teamId: "A-A" }), makeTeamIdentity({ teamId: "B-B" })],
  } as never;
}
const stempeln = () => stempleVertragsloseAngebot(stempleGehaltsMarkt(stempleVerhandlungRegel(state())));
const fenster = (gs: ReturnType<typeof stempeln>) => aktualisiereSelbstAngebote(aktualisiereMarktForderung(gs));

function an() {
  process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
  process.env.OLY_GEHALTS_MARKT = "neu";
  process.env.OLY_VERHANDLUNG = "neu";
  process.env.OLY_GEHALTSKURVE = "alt";
}

describe("Vertragslose bieten sich selbst an: Anbindung", () => {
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

  it("Stempel alt (Standard): nichts passiert, dieselbe Referenz, Einigung gelingt immer", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_GEHALTS_MARKT = "neu";
    const gs = stempeln();
    expect(aktualisiereSelbstAngebote(gs)).toBe(gs);
    expect(pruefeEinigung(gs, "H-H", "p20")).toEqual({ gelingt: true, chance: 1, preisVerhaeltnis: 0 });
    expect(merkeGescheitert(gs, ["p20"])).toBe(gs);
    expect(selbstAngebotAuslandFuer(gs)).toBeUndefined();
    expect(forderungVerhaeltnisFuer(gs, spieler[20])).toBeNull();
  });

  it("Gehaltsmarkt alt: auch mit Stempel neu nichts (die Regel braucht das Lernen am Markt)", () => {
    an();
    process.env.OLY_GEHALTS_MARKT = "alt";
    const gs = stempeln();
    expect(aktualisiereSelbstAngebote(gs)).toBe(gs);
  });

  it("starke Spieler warten: im ersten Fenster bieten sich nur Schwache an, im dritten auch die mit Marktwert um 40", () => {
    an();
    let gs = stempeln();
    gs = fenster(gs);
    const b1 = gs.seasonState.selbstAngebote!;
    expect(b1.fenster).toBe(1);
    expect(b1.anbieter["p12"]).toBeUndefined();
    expect(Object.keys(b1.frei)).toHaveLength(18);
    gs = fenster(gs);
    gs = fenster(gs);
    const b3 = gs.seasonState.selbstAngebote!;
    expect(b3.fenster).toBe(3);
    expect(b3.anbieter["p12"]).toBeDefined();
    // Marktwert 41 wartet zwei Fenster, einer mit 74 drei.
    expect(b3.anbieter["p29"]).toBeDefined();
    expect(Object.keys(b3.anbieter).length).toBeGreaterThan(Object.keys(b1.anbieter).length);
  });

  it("Angebot an unser Team: Forderung jetzt nie ueber normal, Passung ueber der Schwelle, hoechstens drei je Team", () => {
    an();
    let gs = stempeln();
    for (let i = 0; i < 4; i++) gs = fenster(gs);
    const liste = gs.seasonState.selbstAngebote!.liste;
    expect(liste.length).toBeGreaterThan(0);
    expect(liste.length).toBeLessThanOrEqual(3);
    for (const a of liste) {
      expect(a.teamId).toBe("H-H");
      expect(a.forderungJetzt).toBeLessThanOrEqual(a.forderungNormal + 1e-6);
      expect(a.passung).toBeGreaterThanOrEqual(0.3);
    }
    // KI-Teams bekommen keine Meldung.
    expect(liste.some((a) => a.teamId !== "H-H")).toBe(false);
  });

  it("Postfach: eine Meldung je Angebot, nur fuer das Team, ohne den, der inzwischen einen Vertrag hat", () => {
    an();
    let gs = stempeln();
    for (let i = 0; i < 4; i++) gs = fenster(gs);
    const liste = gs.seasonState.selbstAngebote!.liste;
    const team = (gs as never as { teams: Array<{ teamId: string }> }).teams[0]!;
    const meldungen = buildSelbstAngebotMeldungen({ saveId: "s1", gameState: gs, team: team as never, createdAt: "2026-12-20T00:00:00Z" });
    expect(meldungen).toHaveLength(liste.length);
    expect(meldungen[0]!.source).toBe("selbst_angebot");
    expect(meldungen[0]!.description).toMatch(/Gehalt je Saison/);
    const vergeben = { ...(gs as object), rosters: [...rosters, makeRosterEntry({ id: "neu", teamId: "A-A", playerId: liste[0]!.playerId, salary: 3, negotiatedAnnualSalary: 3 })] } as never;
    expect(buildSelbstAngebotMeldungen({ saveId: "s1", gameState: vergeben, team: team as never, createdAt: "x" }).length).toBe(meldungen.length - 1);
    const anderes = (gs as never as { teams: Array<{ teamId: string }> }).teams[1]!;
    expect(buildSelbstAngebotMeldungen({ saveId: "s1", gameState: gs, team: anderes as never, createdAt: "x" })).toHaveLength(0);
  });

  it("Auslands-Gewicht: Abschlag je Anbieter, nie ueber 1", () => {
    an();
    let gs = stempeln();
    for (let i = 0; i < 4; i++) gs = fenster(gs);
    const karte = selbstAngebotAuslandFuer(gs)!;
    expect(karte.size).toBeGreaterThan(0);
    for (const f of karte.values()) {
      expect(f).toBeLessThanOrEqual(1);
      expect(f).toBeGreaterThan(0.5);
    }
  });

  it("Einigung: deterministisch, gescheiterte werden im Buch gezaehlt und verkuerzen das Warten", () => {
    an();
    let gs = stempeln();
    gs = fenster(gs);
    const a = pruefeEinigung(gs, "A-A", "p20");
    const b = pruefeEinigung(gs, "A-A", "p20");
    expect(a).toEqual(b);
    expect(a.chance).toBeGreaterThan(0);
    expect(a.chance).toBeLessThanOrEqual(1);
    const mit = merkeGescheitert(gs, ["p20", "p20", "p21"]);
    expect(mit.seasonState.selbstAngebote!.gescheitert).toEqual({ p20: 2, p21: 1 });
    const naechstes = fenster(mit);
    expect(naechstes.seasonState.selbstAngebote!.gescheitert["p20"]).toBe(2);
    expect(naechstes.seasonState.selbstAngebote!.anbieter["p20"]?.grund).toBe("einigung_gescheitert");
  });

  it("Anzeige: normal gegen jetzt, nach dem Lernen sinkt das Verhaeltnis, nie ueber 1", () => {
    an();
    let gs = stempeln();
    const vorher = forderungVerhaeltnisFuer(gs, spieler[15])!;
    expect(vorher).toBeCloseTo(1, 6);
    gs = fenster(gs);
    gs = fenster(gs);
    const nachher = forderungVerhaeltnisFuer(gs, spieler[15])!;
    expect(nachher).toBeLessThanOrEqual(1);
    expect(nachher).toBeLessThan(vorher);
    expect(forderungVerhaeltnisFuer(gs, spieler[3])).toBeNull();
  });
});
