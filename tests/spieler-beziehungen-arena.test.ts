import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { beziehungenFuerMotor, beziehungsStaerkeFuerMotor } from "@/lib/beziehungen/arena-beziehungen";
import { begegnungenAusProtokoll, istEchteNaehe } from "@/lib/beziehungen/begegnungen";
import { bucheBegegnungen } from "@/lib/beziehungen/ereignis-buchung";
import { beziehungFuer } from "@/lib/beziehungen/spieler-beziehungen";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { stempleSpielerBeziehungenRegel } from "@/lib/resolve/spieler-beziehungen-regel";

// BEZIEHUNGEN B4 (15.12.): die Zahlen fuer den Kampf-Motor kommen NUR hinter dem Stempel in den Kader; das TDM-Protokoll wird zu Begegnungen.
const ENV = ["OLY_SPIELER_BEZIEHUNGEN", "NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

const SHEET = { power: 50, health: 50, stamina: 50, intelligence: 50, awareness: 50, determination: 50, speed: 50, dexterity: 50, charisma: 50, will: 50, spirit: 50, torment: 50 };
const spieler = (id: string, name: string) => ({
  id, name, className: "Krieger", race: "Mensch", subclasses: [], traitsPositive: [], traitsNegative: [], disciplineRatings: { tdm: 60 }, attributeSheetStats: SHEET,
});

function spielstand(stand: unknown, gewertet: string[] = []) {
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })), spielerBeziehungen: stand },
    players: [spieler("p1", "Anna Alt"), spieler("p2", "Bert Bau"), spieler("p3", "Cora Cut"), spieler("p4", "Anna Alt")],
    rosters: [
      { teamId: "T1", playerId: "p1" },
      { teamId: "T1", playerId: "p2" },
      { teamId: "T2", playerId: "p3" },
    ],
  } as never;
  return stempleSpielerBeziehungenRegel(gs);
}

describe("Beziehungen fuer den Motor: Staerke", () => {
  it("unter Wert 30 wirkt nichts, ab 30 gleitet die Staerke von 1/3 auf 1 (Wert 60)", () => {
    expect(beziehungsStaerkeFuerMotor(0)).toBe(0);
    expect(beziehungsStaerkeFuerMotor(29)).toBe(0);
    expect(beziehungsStaerkeFuerMotor(-29)).toBe(0);
    expect(beziehungsStaerkeFuerMotor(30)).toBeCloseTo(1 / 3, 3);
    expect(beziehungsStaerkeFuerMotor(-30)).toBeCloseTo(-1 / 3, 3);
    expect(beziehungsStaerkeFuerMotor(45)).toBeCloseTo(2 / 3, 3);
    expect(beziehungsStaerkeFuerMotor(60)).toBe(1);
    expect(beziehungsStaerkeFuerMotor(-100)).toBe(-1);
    expect(beziehungsStaerkeFuerMotor(Number.NaN)).toBe(0);
  });

  it("je Spieler nur wirksame, nur eindeutige Namen; ohne Treffer undefined", () => {
    const stand = { version: 1, von: { p1: { p2: { laufend: 40, narbe: 0 }, p3: { laufend: -70, narbe: 0 }, p9: { laufend: 20, narbe: 0 } } } } as never;
    const namen = (id: string) => ({ p2: "Bert Bau", p3: "Cora Cut" } as Record<string, string>)[id] ?? null;
    expect(beziehungenFuerMotor(stand, "p1", namen)).toEqual({ "Bert Bau": 0.556, "Cora Cut": -1 });
    expect(beziehungenFuerMotor(stand, "p2", namen)).toBeUndefined();
    expect(beziehungenFuerMotor(null, "p1", namen)).toBeUndefined();
  });
});

describe("Beziehungen im Kader der Bruecke (nur hinter dem Stempel)", () => {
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
  const stand = { version: 1, von: { p1: { p2: { laufend: 50, narbe: 0 }, p3: { laufend: -40, narbe: 0 } } } };

  it("Regel an: Anna sieht Bert als Freund und Cora als Rivalin; Bert hat nichts", () => {
    const kader = buildArenaTeam(spielstand(stand), "T1");
    const anna = kader.find((s) => s.id === "p1")!;
    const bert = kader.find((s) => s.id === "p2")!;
    expect(anna.beziehungen?.["Bert Bau"]).toBeGreaterThan(0.5);
    expect(anna.beziehungen?.["Cora Cut"]).toBeLessThan(-0.3);
    expect(bert).not.toHaveProperty("beziehungen");
  });

  it("Regel aus (Rueckweg, Notbremse) oder ohne Stempel: das Feld fehlt ganz, der Kader ist wie vorher", () => {
    process.env.OLY_SPIELER_BEZIEHUNGEN = "alt";
    const aus = buildArenaTeam(spielstand(stand), "T1");
    expect(aus.every((s) => !("beziehungen" in s))).toBe(true);
    delete process.env.OLY_SPIELER_BEZIEHUNGEN;
    process.env.OLY_SPIELER_BEZIEHUNGEN = "aus-sofort";
    expect(buildArenaTeam(spielstand(stand), "T1").every((s) => !("beziehungen" in s))).toBe(true);
    delete process.env.OLY_SPIELER_BEZIEHUNGEN;
    // laufender Spielstand mit gewerteten Spieltagen: die laufende Saison bleibt aus
    expect(buildArenaTeam(spielstand(stand, ["md-1"]), "T1").every((s) => !("beziehungen" in s))).toBe(true);
    // ohne Beziehungen im Spielstand: nichts
    expect(buildArenaTeam(spielstand(null), "T1").every((s) => !("beziehungen" in s))).toBe(true);
  });

  it("doppelte Namen im Spiel (zwei Anna Alt) werden nicht geraten: keine Beziehung auf so einen Namen", () => {
    const doppelt = { version: 1, von: { p2: { p1: { laufend: 60, narbe: 0 }, p3: { laufend: 60, narbe: 0 } } } };
    const bert = buildArenaTeam(spielstand(doppelt), "T1").find((s) => s.id === "p2")!;
    expect(bert.beziehungen).toEqual({ "Cora Cut": 1 });
  });
});

describe("TDM-Protokoll -> Begegnungen -> Buchung", () => {
  const aufloesen = (name: string) => ({ Anna: { playerId: "p1", teamId: "T1" }, Bert: { playerId: "p2", teamId: "T1" }, Cora: { playerId: "p3", teamId: "T2" } } as never)[name] ?? null;
  const roh = [
    { art: "ausgeschaltet", a: "Anna", b: "Cora", abstandM: 1.4 },
    { art: "hilfe", a: "Bert", b: "Anna", abstandM: 1.9 },
    { art: "rettung", a: "Bert", b: "Anna", abstandM: 1.9 },
    { art: "ausgeschaltet", a: "Cora", b: "Anna", abstandM: 5.2 },
    { art: "unbekannt", a: "Anna", b: "Bert", abstandM: 1 },
  ];

  it("Arten ausgeschaltet, hilfe, rettung werden uebernommen, Unbekanntes faellt weg", () => {
    const b = begegnungenAusProtokoll(roh, aufloesen);
    expect(b.map((x) => x.art)).toEqual(["ausgeschaltet", "hilfe", "rettung", "ausgeschaltet"]);
    expect(b[0]).toMatchObject({ akteurId: "p1", zielId: "p3", akteurTeamId: "T1", zielTeamId: "T2" });
  });

  it("Naehe: bis 2,0 m zaehlt, der Fernschuss (5,2 m) zaehlt nicht (zweite Pruefung der Buchung)", () => {
    const b = begegnungenAusProtokoll(roh, aufloesen);
    expect(b.map((x) => istEchteNaehe(x, "tdm"))).toEqual([true, true, true, false]);
  });

  it("gebucht (TDM): Opfer haelt weniger vom Taeter, der Patient mehr vom Heiler; der Fernschuss bucht nichts", () => {
    const b = begegnungenAusProtokoll(roh, aufloesen);
    const { stand } = bucheBegegnungen(null, b, { disziplinId: "tdm", matrix: () => 0 });
    expect(beziehungFuer(stand, "p3", "p1")).toBe(-2); // Cora haelt weniger von Anna (ausgeschaltet); der Fernschuss von Cora auf Anna (5,2 m) zaehlt nicht
    expect(beziehungFuer(stand, "p1", "p3")).toBe(0);
    expect(beziehungFuer(stand, "p1", "p2")).toBeGreaterThan(0); // Anna (Patient) haelt mehr von Bert (Heiler): Hilfe +4, Rettung +10 (+5 Narbe)
    expect(beziehungFuer(stand, "p2", "p1")).toBeGreaterThan(0);
  });
});
