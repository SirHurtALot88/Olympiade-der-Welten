import { afterEach, describe, expect, it } from "vitest";

import {
  entwicklungAlterNeu6Fuer,
  entwicklungAlterStufeFuer,
  entwicklungKorridorNeu4Fuer,
  entwicklungMinusBremseNeu5Fuer,
  entwicklungNeuFuer,
  entwicklungVerteilungFuer,
  entwicklungsRegelFuerSpielmodus,
  entwicklungsRegelSchalter,
  entwicklungsRegelSchalterNeuesSpiel,
  stempleEntwicklungsRegelBeimAnlegen,
  stempleEntwicklungsRegelNachLaden,
} from "@/lib/resolve/entwicklung-regel";
import {
  ABBAU_GEWICHT_JE_ATTRIBUT,
  ABBAU_GEWICHT_JE_ATTRIBUT_NEU8,
  ENTFALTUNG_RATE_NEU7,
  ENTFALTUNG_RATE_NEU8,
  abbauAltersFaktorFuer,
  altersAbbauSaisonNetto,
  bremseFaktorNeu7,
  bremseStartNeu7,
  bremseWeichNeu7,
  entfaltungSaisonNetto,
  potenzialFaktor,
  verteileAltersAbbau,
} from "@/lib/training/entwicklung-alter";
import { entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";
import { ligaAbbauFaktor } from "@/lib/training/entwicklung-tag";
import { entwickleNichtGefuehrteSpieler } from "@/lib/schatten/schatten-spielstand";
import { weltGrundNetto } from "@/lib/schatten/welt-entwicklung-rechnung";
import { weltStaerkeAusWerten } from "@/lib/alter/welt-staerke";
import type { GameState } from "@/lib/data/olyDataTypes";

afterEach(() => {
  delete process.env.OLY_ENTWICKLUNG;
  delete process.env.OLY_TRAINING_JE_SPIELTAG;
});

type Regel = "neu5" | "neu6" | "neu7" | "neu8";
const stand = (regel: Regel, seasonId = "season-3") =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["m1", "m2"], totalMatchdays: 20 },
    seasonState: { seasonId, entwicklungsRegel: { seasonId, regel } },
    players: [],
  }) as never;

describe("Entwicklung neu8: Stempel, nur neue Spiele, Rueckweg", () => {
  it("ein neues Spiel ohne Schalter bekommt neu8, der Schalter fuer laufende Spiele bleibt neu7", () => {
    delete process.env.OLY_ENTWICKLUNG;
    expect(entwicklungsRegelSchalterNeuesSpiel()).toBe("neu8");
    expect(entwicklungsRegelSchalter()).toBe("neu7");
    const neu = stempleEntwicklungsRegelBeimAnlegen({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as never);
    expect(neu.seasonState.entwicklungsRegel).toEqual({ seasonId: "season-1", regel: "neu8" });
  });

  it("Rueckweg OLY_ENTWICKLUNG=neu7 (neues Spiel und Saisonwechsel), =alt, und ausdruecklich neu8 fuer alle", () => {
    process.env.OLY_ENTWICKLUNG = "neu7";
    expect(entwicklungsRegelSchalterNeuesSpiel()).toBe("neu7");
    expect(entwicklungsRegelFuerSpielmodus(stand("neu8"), "season-4")).toEqual({ seasonId: "season-4", regel: "neu7" });
    process.env.OLY_ENTWICKLUNG = "alt";
    expect(entwicklungsRegelSchalterNeuesSpiel()).toBe("alt");
    expect(entwicklungsRegelFuerSpielmodus(stand("neu8"), "season-4")?.regel).toBe("alt");
    process.env.OLY_ENTWICKLUNG = "neu8";
    expect(entwicklungsRegelSchalter()).toBe("neu8");
    expect(entwicklungsRegelFuerSpielmodus(stand("neu7"), "season-4")?.regel).toBe("neu8");
  });

  it("Saisonwechsel fuehrt neu8 fort, ein laufendes neu7-Spiel bleibt neu7 (nur neue Spiele), Manager-Modus bekommt nichts", () => {
    delete process.env.OLY_ENTWICKLUNG;
    expect(entwicklungsRegelFuerSpielmodus(stand("neu8"), "season-4")).toEqual({ seasonId: "season-4", regel: "neu8" });
    expect(entwicklungsRegelFuerSpielmodus(stand("neu7"), "season-4")).toEqual({ seasonId: "season-4", regel: "neu7" });
    expect(entwicklungsRegelFuerSpielmodus({ scenarioMeta: { gameMode: "manager" }, seasonState: { seasonId: "season-3", entwicklungsRegel: { seasonId: "season-3", regel: "neu8" } } } as never, "season-4")).toBeUndefined();
  });

  it("eine laufende Saison wird beim Laden nie auf neu8 umgestempelt", () => {
    const laufend = { ...stand("neu7"), players: [], matchdayState: null } as never;
    const nach = stempleEntwicklungsRegelNachLaden(laufend, "neu8");
    expect((nach as GameState).seasonState.entwicklungsRegel?.regel).toBe("neu7");
  });

  it("neu8 ist eine Alters-Saison mit Verteilung, Korridor und Minus-Bremse; die Stufe ist abfragbar", () => {
    const s = stand("neu8");
    expect(entwicklungNeuFuer(s) && entwicklungVerteilungFuer(s) && entwicklungKorridorNeu4Fuer(s) && entwicklungMinusBremseNeu5Fuer(s) && entwicklungAlterNeu6Fuer(s)).toBe(true);
    expect(entwicklungAlterStufeFuer(s)).toBe("neu8");
    expect(entwicklungsParameterFuer(s).ligaFaktorMax).toBe(2);
  });

  it("kein Liga-Thermostat bei neu8: der Abbau-Faktor ist immer 1", () => {
    expect(ligaAbbauFaktor(stand("neu8") as GameState)).toBe(1);
  });
});

describe("Entwicklung neu8: die fuenf Zahlen", () => {
  it("1: Entfaltung x1,5 (gleiches Potenzial >= 91, Fenster, Luecke)", () => {
    const basis = { alter: 19, entwicklung: "normal", verlauf: "regel", luecke: 15, potenzial: 95 } as const;
    const n7 = entfaltungSaisonNetto({ ...basis, stufe: "neu7" });
    const n8 = entfaltungSaisonNetto({ ...basis, stufe: "neu8" });
    expect(n8 / n7).toBeCloseTo(1.5, 6);
    for (const t of Object.keys(ENTFALTUNG_RATE_NEU7) as Array<keyof typeof ENTFALTUNG_RATE_NEU7>) expect(ENTFALTUNG_RATE_NEU8[t]).toBeCloseTo(ENTFALTUNG_RATE_NEU7[t] * 1.5, 9);
  });

  it("2: Potenzialfaktor unten 0,6 statt 0,3, oben unveraendert 1,3", () => {
    expect(potenzialFaktor(55, "neu7")).toBeCloseTo(0.3, 9);
    expect(potenzialFaktor(55, "neu8")).toBeCloseTo(0.6, 9);
    expect(potenzialFaktor(91, "neu8")).toBeCloseTo(1.3, 9);
    expect(potenzialFaktor(76, "neu8")).toBeCloseTo(0.95, 9);
  });

  it("3: weiche Bremse beginnt x1,5 spaeter (36 / 27 / 18) und bleibt weich", () => {
    expect([19, 22, 26].map((a) => bremseStartNeu7(a, "neu8"))).toEqual([36, 27, 18]);
    expect([19, 22, 26].map((a) => bremseStartNeu7(a))).toEqual([24, 18, 12]);
    expect(bremseFaktorNeu7(30, 19, "neu8")).toBe(1);
    expect(bremseFaktorNeu7(30, 19, "neu7")).toBeLessThan(1);
    const weich = bremseWeichNeu7(97, 19, "neu8");
    expect(weich).toBeGreaterThan(bremseWeichNeu7(97, 19, "neu7"));
    expect(weich).toBeLessThan(97);
  });

  it("4: Altersabbau x1,5, steiler ab 33, weicher Boden statt hartem -35", () => {
    const basis = { alter: 30, abbauStart: 29, karriereEnde: 40, tempo: 0.15, gesamtwert: 60, streuung: 1 };
    const a7 = altersAbbauSaisonNetto({ ...basis, stufe: "neu7" });
    const a8 = altersAbbauSaisonNetto({ ...basis, stufe: "neu8" });
    expect(a7).toBeGreaterThan(0);
    expect(a8 / a7).toBeCloseTo(1.5, 6);
    expect([33, 34, 35].map((a) => abbauAltersFaktorFuer(a, "neu7"))).toEqual([1.3, 1.6, 2]);
    [1.45, 1.9, 2.5].forEach((erwartet, i) => expect(abbauAltersFaktorFuer(33 + i, "neu8")).toBeCloseTo(erwartet, 9));
    // weicher Boden: ein extremer Abbau ist ueber 60 nur noch halb gezaehlt, nie hart abgeschnitten, aber stets mehr als bei neu7 (-35)
    const extrem = { alter: 36, abbauStart: 30, karriereEnde: 40, tempo: 0.5, gesamtwert: 80, streuung: 1.75 };
    expect(altersAbbauSaisonNetto({ ...extrem, stufe: "neu7" })).toBe(35);
    const hart = altersAbbauSaisonNetto({ ...extrem, stufe: "neu8" });
    expect(hart).toBeGreaterThan(60);
    expect(hart).toBeLessThan(altersAbbauSaisonNetto({ ...extrem, stufe: "neu8", gesamtwert: 160 }));
  });

  it("5: der Kopf baut mit ab (Intelligenz 0,35, Wille und Entschlossenheit 0,3), etwa fuenfmal langsamer als der Koerper", () => {
    expect([ABBAU_GEWICHT_JE_ATTRIBUT.intelligence, ABBAU_GEWICHT_JE_ATTRIBUT.will, ABBAU_GEWICHT_JE_ATTRIBUT.determination]).toEqual([0.1, 0, 0]);
    expect([ABBAU_GEWICHT_JE_ATTRIBUT_NEU8.intelligence, ABBAU_GEWICHT_JE_ATTRIBUT_NEU8.will, ABBAU_GEWICHT_JE_ATTRIBUT_NEU8.determination]).toEqual([0.35, 0.3, 0.3]);
    expect(ABBAU_GEWICHT_JE_ATTRIBUT_NEU8.power).toBe(ABBAU_GEWICHT_JE_ATTRIBUT.power);
    const wert = Object.fromEntries(["power", "speed", "stamina", "health", "dexterity", "torment", "spirit", "awareness", "charisma", "intelligence", "will", "determination"].map((a) => [a, 80])) as never;
    const alt = verteileAltersAbbau(20, wert, "neu7");
    const neu = verteileAltersAbbau(20, wert, "neu8");
    expect(alt.will ?? 0).toBe(0);
    expect(alt.determination ?? 0).toBe(0);
    expect(neu.will ?? 0).toBeGreaterThan(0);
    expect(neu.determination ?? 0).toBeGreaterThan(0);
    expect((neu.power ?? 0) / (neu.will ?? 1)).toBeGreaterThan(4);
    expect(Object.values(neu).reduce((s, x) => s + (x ?? 0), 0)).toBeCloseTo(20, 6);
  });
});

const ATTR = ["power", "speed", "stamina", "health", "dexterity", "torment", "spirit", "awareness", "charisma", "intelligence", "will", "determination"] as const;
const spieler = (id: string, wert: number) => ({ id, name: id, className: "Hero", attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])), disciplineRatings: {} });
const lebenslauf = (playerId: string, alterBasis: number) => ({ playerId, alterBasis, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 30, abbauTempo: 0.1, karriereEnde: 40, leben: 1 });

function welt(regel: "neu7" | "neu8"): GameState {
  const st = (format: string) => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", totalMatchdays: 10, matchdayIds: [] },
    seasonState: { seasonId: "season-1", matchdayResults: [], weltEntwicklung: st("neu"), alterRegel: st("neu"), entfaltungEinsatz: st("neu"), entwicklungsRegel: { seasonId: "season-1", regel } },
    players: [spieler("a-jung", 40), spieler("p-jung", 40), spieler("a-alt", 70), spieler("p-alt", 70), spieler("k", 50)],
    rosters: [{ teamId: "t1", playerId: "k" }],
    teams: [],
    playerLifecycle: [lebenslauf("a-jung", 19), lebenslauf("p-jung", 19), lebenslauf("a-alt", 36), lebenslauf("p-alt", 36), lebenslauf("k", 25)],
    disciplines: [],
    playerPotential: ["a-jung", "p-jung", "a-alt", "p-alt", "k"].map((playerId) => ({ playerId, potentialBand: "high", hiddenPotentialScore: 85, hiddenAttributeCeiling: Object.fromEntries(ATTR.map((a) => [a, 95])), confidence: 1, source: "generated" })),
    schattenWelt: { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: [{ id: "AUR-1-01", k: "AUR", liga: 1, kasse: 0, spieler: [{ p: "a-jung", g: 1, e: 3 }, { p: "a-alt", g: 1, e: 3 }] }], verlauf: [] },
  } as unknown as GameState;
}
const summe = (gs: GameState, id: string, attr: readonly string[] = ATTR) => attr.reduce((s, a) => s + ((gs.players.find((p) => p.id === id)!.attributeSheetStats as Record<string, number>)[a] ?? 0), 0);

describe("Entwicklung neu8: ein gemeinsamer Weg fuer Ausland und Pool (Punkt 7)", () => {
  it("die Grundentwicklung ist fest gewuerfelt, hat dicke Raender und kennt die Luecke zum Potenzial", () => {
    expect(weltGrundNetto("x", "season-1", 10)).toBe(weltGrundNetto("x", "season-1", 10));
    expect(weltGrundNetto("x", "season-1", 20) - weltGrundNetto("x", "season-1", 0)).toBeCloseTo(10, 6);
    const werte = Array.from({ length: 4000 }, (_, i) => weltGrundNetto(`s${i}`, "season-2", 0));
    const mittel = werte.reduce((a, b) => a + b, 0) / werte.length;
    expect(mittel).toBeGreaterThan(-0.6);
    expect(mittel).toBeLessThan(1.2);
    expect(Math.max(...werte)).toBeGreaterThan(10);
    expect(Math.min(...werte)).toBeLessThan(-10);
  });

  it("neu8: der Pool waechst nicht mehr nur zu 2/3 und alle Ausland/Pool-Spieler bekommen Training und Leistung wie die Kader", () => {
    const gs = welt("neu8");
    const e = entwickleNichtGefuehrteSpieler(gs).gameState;
    // Pool-Talent und Ausland-Talent liegen nahe beieinander (kein 2/3 mehr), beide wachsen
    const ausland = summe(e, "a-jung") - summe(gs, "a-jung");
    const pool = summe(e, "p-jung") - summe(gs, "p-jung");
    expect(ausland).not.toBe(0);
    expect(pool).not.toBe(0);
    expect(summe(e, "k")).toBe(summe(gs, "k"));
    // Entwicklung ist deterministisch (Buchung, Vorschau und Probe sehen dasselbe)
    expect(summe(entwickleNichtGefuehrteSpieler(gs).gameState, "p-jung")).toBe(summe(e, "p-jung"));
  });

  it("neu8: alte Auslandsspieler und Pool-Spieler verlieren auch Kopfwerte (neu7: nicht)", () => {
    const g7 = welt("neu7");
    const e7 = entwickleNichtGefuehrteSpieler(g7).gameState;
    expect(summe(e7, "a-alt", ["will", "determination"])).toBe(summe(g7, "a-alt", ["will", "determination"]));
    const g8 = welt("neu8");
    const e8 = entwickleNichtGefuehrteSpieler(g8).gameState;
    expect(summe(e8, "a-alt", ["will", "determination"])).toBeLessThan(summe(g8, "a-alt", ["will", "determination"]));
    expect(summe(e8, "p-alt", ["will", "determination"])).toBeLessThan(summe(g8, "p-alt", ["will", "determination"]));
    expect(summe(e8, "a-alt")).toBeLessThan(summe(e7, "a-alt"));
  });
});

describe("Welt-Staerke (Korridor des Welt-Schnitts)", () => {
  it("Schnitt, p10, Top 10 und Zahl ab 70 aus den Gesamtwerten", () => {
    const werte = Array.from({ length: 100 }, (_, i) => 30 + i * 0.5);
    const k = weltStaerkeAusWerten(werte);
    expect(k.n).toBe(100);
    expect(k.schnitt).toBeCloseTo(54.8, 1);
    expect(k.p10).toBeCloseTo(34.5, 1);
    expect(k.top10).toBeCloseTo(77.3, 1);
    expect(k.ab70).toBe(20);
    expect(weltStaerkeAusWerten([]).n).toBe(0);
  });
});
