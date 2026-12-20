// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  FORDERUNG_AUFSCHLAG,
  egoAufschlag,
  forderungAufschlagAnzeige,
  forderungAufschlagCacheSchluessel,
  forderungAufschlagEingabeFuer,
  interessentenAnzahlFuer,
  interessentenAufschlag,
  kaufForderungsFaktorFuer,
  leistungsAufschlag,
  potenzialAufschlag,
  wendeForderungAufschlagAn,
  type ForderungAufschlagEingabe,
} from "@/lib/contracts/forderung-aufschlag";
import { buildContractNegotiationPreview, buildPlayerContractPreference } from "@/lib/market/contract-negotiation-preview";
import { stempleForderungAufschlag } from "@/lib/resolve/forderung-aufschlag";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { stempleVerlaengerungLeistung } from "@/lib/resolve/verlaengerung-leistung";
import { makePlayer, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const eingabe = (teil: Partial<ForderungAufschlagEingabe> = {}): ForderungAufschlagEingabe => ({
  v4: true,
  ego: 0,
  potenzial: 0,
  interessenten: 0,
  interessentenAnzahl: 0,
  gegenangebot: null,
  leistung: null,
  ...teil,
});

describe("Einzelne Aufschlaege", () => {
  it("Ego: unter 60 nichts, ab 80 die vollen 15 %, dazwischen gerade", () => {
    expect(egoAufschlag(40, 70)).toBe(0);
    expect(egoAufschlag(80, 80)).toBeCloseTo(0.15, 6);
    expect(egoAufschlag(100, 100)).toBeCloseTo(0.15, 6);
    expect(egoAufschlag(70, 70)).toBeCloseTo(0.075, 6);
  });
  it("Potenzial: Abstand 20 nichts, 40 voll; fehlende Werte = 0", () => {
    expect(potenzialAufschlag(60, 55)).toBe(0);
    expect(potenzialAufschlag(95, 55)).toBeCloseTo(0.15, 6);
    expect(potenzialAufschlag(75, 50)).toBeCloseTo(0.0375, 6);
    expect(potenzialAufschlag(70, 50)).toBe(0);
    expect(potenzialAufschlag(null, 50)).toBe(0);
  });
  it("Interessenten: +5 % je Verein, hoechstens 15 %", () => {
    expect([0, 1, 2, 3, 7].map(interessentenAufschlag)).toEqual([0, 0.05, 0.1, 0.15, 0.15]);
  });
  it("Leistung: (f-1) x 0,25, begrenzt auf -5 % bis +10 %", () => {
    expect(leistungsAufschlag(1)).toBe(0);
    expect(leistungsAufschlag(1.2)).toBeCloseTo(0.05, 6);
    expect(leistungsAufschlag(1.65)).toBeCloseTo(0.1, 6);
    expect(leistungsAufschlag(2.5)).toBe(FORDERUNG_AUFSCHLAG.LEISTUNG_MAX);
    expect(leistungsAufschlag(0.65)).toBe(FORDERUNG_AUFSCHLAG.LEISTUNG_MIN);
    expect(leistungsAufschlag(0.9)).toBeCloseTo(-0.025, 6);
  });
});

describe("Deckel und Gegenangebot", () => {
  it("ohne Eingabe oder ohne Aufschlag: Forderung unveraendert", () => {
    expect(wendeForderungAufschlagAn(10, null)).toMatchObject({ forderung: 10, faktor: 1, zeilen: [] });
    expect(wendeForderungAufschlagAn(10, eingabe())).toMatchObject({ forderung: 10, faktor: 1, zeilen: [] });
  });
  it("kleine Summe: einfach addiert", () => {
    const e = wendeForderungAufschlagAn(10, eingabe({ ego: 0.1, potenzial: 0.05, interessenten: 0.05, interessentenAnzahl: 1 }));
    expect(e.forderung).toBeCloseTo(12, 6);
    expect(e.gedeckelt).toBe(false);
    expect(e.zeilen.map((z) => z.key)).toEqual(["ego", "potenzial", "interessenten"]);
  });
  it("ohne Konkurrenz zusammen hoechstens +40 %", () => {
    const e = wendeForderungAufschlagAn(10, eingabe({ ego: 0.15, potenzial: 0.15, interessenten: 0.15, interessentenAnzahl: 3 }));
    expect(e.forderung).toBeCloseTo(14, 6);
    expect(e.gedeckelt).toBe(true);
    expect(e.v4Roh).toBeCloseTo(0.45, 6);
  });
  it("echtes Gegenangebot: er fordert dessen Gehalt, ohne Deckel und ohne Einzelgrenzen", () => {
    const voll = eingabe({ ego: 0.15, potenzial: 0.15, interessenten: 0.15, interessentenAnzahl: 3 });
    const hoch = wendeForderungAufschlagAn(10, { ...voll, gegenangebot: { gehalt: 20, ausland: false } });
    expect(hoch.forderung).toBeCloseTo(20, 6);
    expect(hoch.gegenangebotWirkt).toBe(true);
    expect(hoch.gedeckelt).toBe(false);
    const mittel = wendeForderungAufschlagAn(10, { ...voll, gegenangebot: { gehalt: 14.2, ausland: false } });
    expect(mittel.forderung).toBeCloseTo(14.2, 6);
  });
  it("ein niedriges Gegenangebot senkt die Forderung nicht unter die mit Deckel", () => {
    const e = wendeForderungAufschlagAn(10, eingabe({ ego: 0.15, potenzial: 0.15, interessenten: 0.1, interessentenAnzahl: 2, gegenangebot: { gehalt: 11, ausland: false } }));
    expect(e.forderung).toBeCloseTo(14, 6);
  });
  it("Ausland: Gegenangebot zaehlt hoechstens das 2,0-Fache (Platzhalter der Schatten-Grenze)", () => {
    const e = wendeForderungAufschlagAn(10, eingabe({ ego: 0.15, gegenangebot: { gehalt: 90, ausland: true } }));
    expect(e.gegenangebotGehalt).toBe(20);
    expect(e.forderung).toBeCloseTo(20, 6);
    const klein = wendeForderungAufschlagAn(5, eingabe({ ego: 0.15, gegenangebot: { gehalt: 90, ausland: true } }));
    expect(klein.gegenangebotGehalt).toBe(10);
  });
  it("Leistung (L2) kommt als eigener Faktor danach, unabhaengig vom Deckel", () => {
    const e = wendeForderungAufschlagAn(10, eingabe({ v4: false, leistung: 0.1 }));
    expect(e.forderung).toBeCloseTo(11, 6);
    const beide = wendeForderungAufschlagAn(10, eingabe({ ego: 0.15, potenzial: 0.15, interessenten: 0.15, leistung: -0.05 }));
    expect(beide.forderung).toBeCloseTo(14 * 0.95, 6);
  });
  it("Anzeige: das Talent traegt nie eine Zahl", () => {
    const a = forderungAufschlagAnzeige(wendeForderungAufschlagAn(10, eingabe({ ego: 0.1, potenzial: 0.1 })))!;
    expect(a.zeilen.find((z) => z.key === "potenzial")!.prozent).toBeNull();
    expect(a.zeilen.find((z) => z.key === "ego")!.prozent).toBe(10);
    expect(JSON.stringify(a)).not.toMatch(/0\.1\b/);
  });
  it("Cache-Schluessel: ohne Eingabe '-', mit Aufschlag verschieden", () => {
    expect(forderungAufschlagCacheSchluessel(null)).toBe("-");
    expect(forderungAufschlagCacheSchluessel(eingabe({ ego: 0.1 }))).not.toBe(forderungAufschlagCacheSchluessel(eingabe({ ego: 0.05 })));
  });
});

describe("Interessenten und Spielstand-Anschluss", () => {
  const auftrag = (quelle: "mensch" | "chefscout" | "ki", spielerIds: string[], extra: Record<string, unknown> = {}) => ({
    id: "a",
    quelle,
    saisonId: "season-1",
    pausiert: false,
    funde: spielerIds.map((playerId) => ({ playerId, note: 1, seit: "x" })),
    ...extra,
  });
  const gs = (stand: Record<string, unknown>) => ({ season: { id: "season-1" }, seasonState: { scoutAuftraegeByTeamId: stand } }) as never;

  it("zaehlt fremde KI-Teams mit dem Spieler im Fund, je Team einmal", () => {
    const g = gs({
      eigen: { auftraege: [auftrag("chefscout", ["p1"])] },
      t2: { auftraege: [auftrag("chefscout", ["p1"]), auftrag("ki", ["p1"])] },
      t3: { auftraege: [auftrag("ki", ["p1"])] },
      t4: { auftraege: [auftrag("mensch", ["p1"])] },
      t5: { auftraege: [auftrag("ki", ["p1"], { pausiert: true })] },
      t6: { auftraege: [auftrag("ki", ["p1"], { saisonId: "season-0" })] },
      t7: { auftraege: [auftrag("ki", ["p9"])] },
    });
    expect(interessentenAnzahlFuer(g, "eigen", "p1")).toBe(2);
    expect(interessentenAnzahlFuer({ season: { id: "season-1" }, seasonState: {} } as never, "eigen", "p1")).toBe(0);
  });

  const player = makePlayer({ id: "p1", marketValue: 30, displayMarketValue: 30, salaryDemand: 9, displaySalary: 9 });
  const state = () =>
    ({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1"] },
      seasonState: { seasonId: "season-1", matchdayResults: [], scoutAuftraegeByTeamId: { t2: { auftraege: [auftrag("ki", ["p1"])] }, t3: { auftraege: [auftrag("ki", ["p1"])] } } },
      playerPotential: [{ playerId: "p1", potentialBand: "high", hiddenPotentialScore: 95 }],
    }) as never;
  const ENV = ["OLY_VERHANDLUNG", "OLY_FORDERUNG_AUFSCHLAG", "OLY_VERLAENGERUNG_LEISTUNG", "OLY_GEHALTSKURVE"];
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
  const stempeln = () => stempleVerhandlungRegel(stempleForderungAufschlag(stempleVerlaengerungLeistung(state())));

  it("Rueckweg Oberschalter alt: keine Eingabe", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    expect(forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen", verlaengerungLeistungsFaktor: 1.4 })).toBeNull();
  });
  it("Unterstempel allein ohne Oberschalter: keine Eingabe", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    process.env.OLY_FORDERUNG_AUFSCHLAG = "neu";
    expect(forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen" })).toBeNull();
  });
  it("mit Oberschalter und V4: Interessenten werden gezaehlt, Leistung nur bei Verlaengerung und L2", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_FORDERUNG_AUFSCHLAG = "neu";
    const e = forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen" })!;
    expect(e.v4).toBe(true);
    expect(e.interessentenAnzahl).toBe(2);
    expect(e.interessenten).toBeCloseTo(0.1, 6);
    expect(e.leistung).toBeNull();
    // L2 aus: auch mit Verlaengerung keine Leistung
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "alt";
    expect(forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen", verlaengerungLeistungsFaktor: 1.4 })!.leistung).toBeNull();
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "neu";
    const mitL2 = forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen", verlaengerungLeistungsFaktor: 1.4 })!;
    expect(mitL2.leistung).toBeCloseTo(0.1, 6);
  });
  it("KI-Kauf: Faktor 1 bei alt, sonst V4-Faktor (Gehaltskurve alt = 1)", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    process.env.OLY_GEHALTSKURVE = "alt";
    expect(kaufForderungsFaktorFuer(stempeln(), player, "eigen")).toBe(1);
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_FORDERUNG_AUFSCHLAG = "neu";
    const f = kaufForderungsFaktorFuer(stempeln(), player, "eigen");
    const e = forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen" })!;
    expect(f).toBeCloseTo(wendeForderungAufschlagAn(1, e).faktor, 8);
    expect(f).toBeGreaterThan(1.09); // zwei Interessenten (+10 %)
  });
  it("nur L2 an: Eingabe ohne V4-Aufschlaege", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_FORDERUNG_AUFSCHLAG = "alt";
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "neu";
    const e = forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen", verlaengerungLeistungsFaktor: 0.9 })!;
    expect(e).toMatchObject({ v4: false, ego: 0, potenzial: 0, interessenten: 0 });
    expect(e.leistung).toBeCloseTo(-0.025, 6);
    expect(forderungAufschlagEingabeFuer(stempeln(), player, { teamId: "eigen" })).toBeNull();
  });
});

describe("Vorschau der Verhandlung", () => {
  const spieler = makePlayer({ id: "p-auf", name: "Auf", salaryDemand: 8, displaySalary: 8, marketValue: 30, displayMarketValue: 30, traitsPositive: ["Loyal"], traitsNegative: [] });
  function vorschau(aufschlag: ForderungAufschlagEingabe | null) {
    const pref = buildPlayerContractPreference(spieler, null)!;
    return buildContractNegotiationPreview({
      saveId: "fa",
      seasonId: "season-2",
      team: makeTeam({ teamId: "A-A", cash: 300, rosterLimit: 14 }),
      teamIdentity: makeTeamIdentity({ teamId: "A-A" }),
      teamStrategyProfile: null,
      player: spieler,
      rosterPlayers: [],
      contractLength: 3,
      contractShape: pref.shapePreference,
      offeredSalary: null,
      forderungAufschlag: aufschlag,
      seasonLabelBase: "Season 2",
    });
  }
  it("ohne Eingabe: nichts ausser der alten Forderung, kein Anzeige-Block", () => {
    const v = vorschau(null);
    expect(v.forderungAufschlaege).toBeNull();
    expect(v.demandBreakdown.some((e) => e.key.startsWith("aufschlag_"))).toBe(false);
  });
  it("mit Aufschlaegen: Forderung steigt um den Faktor, Zeilen im Aufschluessel, Talent ohne Zahl im Aufschluessel", () => {
    const ohne = vorschau(null);
    const mit = vorschau(eingabe({ ego: 0.1, potenzial: 0.1, interessenten: 0.05, interessentenAnzahl: 1 }));
    expect(mit.expectedSalary! / ohne.expectedSalary!).toBeCloseTo(1.25, 2);
    const keys = mit.demandBreakdown.map((e) => e.key);
    expect(keys).toContain("aufschlag_ego");
    expect(keys).toContain("aufschlag_interessenten");
    expect(keys).not.toContain("aufschlag_potenzial");
    expect(mit.forderungAufschlaege!.zeilen.map((z) => z.key)).toEqual(["ego", "potenzial", "interessenten"]);
  });
  it("Deckel +40 % in der Vorschau", () => {
    const ohne = vorschau(null);
    const mit = vorschau(eingabe({ ego: 0.15, potenzial: 0.15, interessenten: 0.15, interessentenAnzahl: 3 }));
    expect(mit.expectedSalary! / ohne.expectedSalary!).toBeCloseTo(1.4, 2);
    expect(mit.forderungAufschlaege!.gedeckelt).toBe(true);
  });
  it("Leistung bei Verlaengerung senkt oder hebt die Forderung", () => {
    const ohne = vorschau(null);
    expect(vorschau(eingabe({ v4: false, leistung: 0.1 })).expectedSalary! / ohne.expectedSalary!).toBeCloseTo(1.1, 2);
    expect(vorschau(eingabe({ v4: false, leistung: -0.05 })).expectedSalary! / ohne.expectedSalary!).toBeCloseTo(0.95, 2);
  });
});
