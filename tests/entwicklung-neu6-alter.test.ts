import { afterEach, describe, expect, it } from "vitest";

import {
  entwicklungAlterNeu6Fuer,
  entwicklungKorridorNeu4Fuer,
  entwicklungMinusBremseNeu5Fuer,
  entwicklungNeuFuer,
  entwicklungVerteilungFuer,
  entwicklungsRegelSchalter,
  stempleEntwicklungsRegelNachLaden,
} from "@/lib/resolve/entwicklung-regel";
import {
  ABBAU_GEWICHT_JE_ATTRIBUT,
  ALTERS_FENSTER,
  ALTERSABBAU_BODEN,
  altersAbbauSaisonNetto,
  altersAbbauStreuung,
  altersZufall,
  DECKEL_NACH_ALTER,
  entfaltungSaisonNetto,
  verteileAltersAbbau,
  verteileEntfaltung,
} from "@/lib/training/entwicklung-alter";
import { entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { saisonRestFuer, saisonZuwachsMaxFuer } from "@/lib/training/saison-zuwachs-deckel";

afterEach(() => {
  delete process.env.OLY_ENTWICKLUNG;
});

const stand = (regel: "neu5" | "neu6", extra: Record<string, unknown> = {}) =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["m1", "m2"], totalMatchdays: 20 },
    seasonState: { seasonId: "season-3", entwicklungsRegel: { seasonId: "season-3", regel }, alterRegel: { seasonId: "season-3", wechsel: [{ ab: null, format: "neu" }] } },
    ...extra,
  }) as never;

describe("Entwicklung neu6: Stempel und Rueckweg", () => {
  it("neu7 ist die Vorgabe, OLY_ENTWICKLUNG=neu6 und neu5 sind Rueckwege", () => {
    delete process.env.OLY_ENTWICKLUNG;
    expect(entwicklungsRegelSchalter()).toBe("neu7");
    process.env.OLY_ENTWICKLUNG = "neu5";
    expect(entwicklungsRegelSchalter()).toBe("neu5");
    process.env.OLY_ENTWICKLUNG = "neu6";
    expect(entwicklungsRegelSchalter()).toBe("neu6");
  });

  it("neu6 ist eine Verteilungs-Saison mit Korridor und Minus-Bremse, Alter gilt nur bei neu6", () => {
    const s = stand("neu6");
    expect(entwicklungNeuFuer(s) && entwicklungVerteilungFuer(s) && entwicklungKorridorNeu4Fuer(s) && entwicklungMinusBremseNeu5Fuer(s)).toBe(true);
    expect(entwicklungAlterNeu6Fuer(s)).toBe(true);
    expect(entwicklungAlterNeu6Fuer(stand("neu5"))).toBe(false);
    expect(entwicklungsParameterFuer(s).saisonZuwachsMax).toBe(20);
  });

  it("eine laufende neu5-Saison wird nicht auf neu6 umgestempelt (gilt ab dem naechsten Saisonwechsel)", () => {
    const laufend = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
      seasonState: { seasonId: "season-1", entwicklungsRegel: { seasonId: "season-1", regel: "neu5" } },
      matchdayState: { matchdayId: "md-2", status: "open", resolvedFixtureIds: [] },
      players: [{ seasonTrainingAccumulator: { seasonId: "season-1", verlauf: [{ m: "md-1", s: "t", d: "x", z: {}, p: {}, a: {} }] } }],
      playerProgressionEvents: [],
    } as never;
    expect(stempleEntwicklungsRegelNachLaden(laufend, "neu6")).toBe(laufend);
  });
});

describe("Entwicklung neu6: Zahlen", () => {
  it("Saison-Deckel 40 / 30 / 20 nach Alter", () => {
    expect(DECKEL_NACH_ALTER(19)).toBe(40);
    expect(DECKEL_NACH_ALTER(21)).toBe(40);
    expect(DECKEL_NACH_ALTER(23)).toBe(30);
    expect(DECKEL_NACH_ALTER(24)).toBe(20);
    expect(DECKEL_NACH_ALTER(33)).toBe(20);
  });

  it("Wachstumsfenster: Fruehbluether schliesst frueher, Spaetzuender spaeter, ab 30 zu", () => {
    expect(ALTERS_FENSTER(19)).toBe(1);
    expect(ALTERS_FENSTER(25, "fruehbluether")).toBeLessThan(ALTERS_FENSTER(25));
    expect(ALTERS_FENSTER(27, "spaetzuender")).toBeGreaterThan(ALTERS_FENSTER(27));
    expect(ALTERS_FENSTER(30)).toBe(0);
  });

  it("Entfaltung: Wunderkind > normal, nie ueber den Alters-Deckel, nichts ohne Luft oder im Hochalter", () => {
    const basis = { alter: 18, verlauf: "regel" as const, luecke: 30 };
    const wunder = entfaltungSaisonNetto({ ...basis, entwicklung: "wunder" });
    const normal = entfaltungSaisonNetto({ ...basis, entwicklung: "normal" });
    expect(wunder).toBeGreaterThan(normal * 5);
    expect(wunder).toBeLessThanOrEqual(40);
    expect(entfaltungSaisonNetto({ ...basis, entwicklung: "wunder", luecke: 0 })).toBe(0);
    expect(entfaltungSaisonNetto({ alter: 31, verlauf: "regel", entwicklung: "wunder", luecke: 30 })).toBe(0);
    expect(entfaltungSaisonNetto({ ...basis, alter: 25, entwicklung: "wunder" })).toBeLessThanOrEqual(20);
  });

  it("Altersabbau: erst ab Abbaustart, bis zum Karriereende, steiler ab 33, Boden -35", () => {
    const a = { abbauStart: 30, karriereEnde: 36, tempo: 0.045, gesamtwert: 55, streuung: 1 };
    expect(altersAbbauSaisonNetto({ ...a, alter: 29 })).toBe(0);
    expect(altersAbbauSaisonNetto({ ...a, alter: 37 })).toBe(0);
    const j30 = altersAbbauSaisonNetto({ ...a, alter: 30 });
    const j32 = altersAbbauSaisonNetto({ ...a, alter: 32 });
    const j35 = altersAbbauSaisonNetto({ ...a, alter: 35 });
    expect(j30).toBeGreaterThan(0);
    expect(j32).toBeGreaterThan(j30);
    expect(j35).toBeGreaterThan(j32 * 1.5);
    expect(altersAbbauSaisonNetto({ ...a, alter: 36, tempo: 0.2, gesamtwert: 90 })).toBe(-ALTERSABBAU_BODEN);
  });

  it("Altersabbau streut breit: einige halten sich, einige fallen stark, Mittel nahe 0,9", () => {
    const werte = Array.from({ length: 4000 }, (_, i) => altersAbbauStreuung(altersZufall(`p${i}`, "season-3", "abbau")));
    const mittel = werte.reduce((s, x) => s + x, 0) / werte.length;
    expect(mittel).toBeGreaterThan(0.75);
    expect(mittel).toBeLessThan(1.05);
    expect(werte.filter((x) => x <= 0.2).length / werte.length).toBeGreaterThan(0.1);
    expect(werte.filter((x) => x >= 1.4).length / werte.length).toBeGreaterThan(0.1);
    expect(altersZufall("p1", "season-3", "abbau")).toBe(altersZufall("p1", "season-3", "abbau"));
  });

  it("Abbau verteilt: Koerper zuerst, der Kopf (Will, Determination) bleibt", () => {
    const wert = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 50]));
    const aus = verteileAltersAbbau(12, wert);
    expect(aus.power!).toBeGreaterThan(aus.charisma!);
    expect(aus.speed!).toBeGreaterThan(aus.intelligence ?? 0);
    expect(aus.will ?? 0).toBe(0);
    expect(aus.determination ?? 0).toBe(0);
    expect(Object.values(aus).reduce((s, x) => s + (x ?? 0), 0)).toBeCloseTo(12, 5);
    expect(ABBAU_GEWICHT_JE_ATTRIBUT.power).toBeGreaterThan(ABBAU_GEWICHT_JE_ATTRIBUT.spirit);
  });

  it("Entfaltung verteilt nach Luft zur Obergrenze und nie darueber", () => {
    const wert = { power: 40, speed: 40, will: 40 };
    const aus = verteileEntfaltung(10, wert, { power: 80, speed: 41, will: 40 });
    expect(aus.power!).toBeGreaterThan(aus.speed!);
    expect(aus.will).toBeUndefined();
    expect(aus.speed!).toBeLessThanOrEqual(1);
    expect(verteileEntfaltung(10, wert, wert)).toEqual({});
  });
});

describe("Entwicklung neu6: Saison-Deckel je Spieler", () => {
  const flach = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 40]));
  const spieler = (id: string) => ({ id, attributeSheetStats: { ...flach, stamina: 45 }, seasonTrainingAccumulator: { seasonId: "season-3", startAttribute: flach } }) as never;
  const lebenslauf = (alterBasis: number, abbauStart = 40) => ({ playerId: "p", alterBasis, basisSaison: 3, entwicklung: "normal", verlauf: "regel", abbauStart, abbauTempo: 0.045, karriereEnde: 40, leben: 1 });

  it("ein 19-Jaehriger hat Deckel 40, ein 27-Jaehriger 20; ohne Lebenslauf gilt der Wert der Liga (20)", () => {
    const jung = stand("neu6", { playerLifecycle: [{ ...lebenslauf(19), playerId: "jung" }] });
    const alt = stand("neu6", { playerLifecycle: [{ ...lebenslauf(27), playerId: "alt" }] });
    expect(saisonZuwachsMaxFuer(jung, { id: "jung" })).toBe(40);
    expect(saisonZuwachsMaxFuer(alt, { id: "alt" })).toBe(20);
    expect(saisonZuwachsMaxFuer(alt, { id: "fremd" })).toBe(20);
    expect(saisonZuwachsMaxFuer(stand("neu5"))).toBe(20);
  });

  it("der Rest der Saison folgt dem Alter; die Bremse beginnt bei 60 % des Deckels", () => {
    const jung = stand("neu6", { playerLifecycle: [{ ...lebenslauf(19), playerId: "jung" }] });
    const rest = saisonRestFuer({ gameState: jung, player: spieler("jung") })!;
    expect(rest.summe).toBeCloseTo(40 - 5, 5);
    const alt = stand("neu6", { playerLifecycle: [{ ...lebenslauf(27), playerId: "alt" }] });
    expect(saisonRestFuer({ gameState: alt, player: spieler("alt") })!.summe).toBeCloseTo(20 - 5, 5);
  });
});
