import { describe, expect, it } from "vitest";
import { gebremstesAttributMinusWelt, gebremstesSaisonMinusWelt, saisonRestFuer } from "@/lib/training/saison-zuwachs-deckel";
import { fuehreTagZusammen } from "@/lib/training/entwicklung-tag";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

/** Chris, 26.12.: "Hoechstens etwa 5 je Attribut" -- Minus-Bremse im Abbau 30/60 statt 60/120 (Summe der zwoelf Attribute). */
const stand = (format: "alt" | "neu") =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["m1", "m2"], totalMatchdays: 20 },
    seasonState: {
      seasonId: "season-3",
      matchdayResults: [],
      entwicklungsRegel: { seasonId: "season-3", regel: "neu8" },
      alterRegel: { seasonId: "season-3", wechsel: [{ ab: null, format: "neu" }] },
      saisonZuwachsDeckel: { seasonId: "season-3", wechsel: [{ ab: null, format: "neu" }] },
      abbauBremse: { seasonId: "season-3", wechsel: [{ ab: null, format }] },
    },
    playerLifecycle: [{ playerId: "p", alterBasis: 36, basisSaison: 3, entwicklung: "normal", verlauf: "regel", abbauStart: 30, abbauTempo: 0.045, karriereEnde: 40, leben: 1 }],
  }) as never;

const flach = (wert: number) => Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, wert]));

/** Spieler mit dem gegebenen Netto-Minus seit Saisonbeginn. */
const spieler = (minus: number) =>
  ({
    id: "p",
    attributeSheetStats: { ...flach(50), stamina: 50 - minus },
    seasonTrainingAccumulator: { seasonId: "season-3", startAttribute: flach(50) },
  }) as never;

const faktor = (format: "alt" | "neu", minus: number) => saisonRestFuer({ gameState: stand(format), player: spieler(minus), spieltagId: "m1" })!.minusFaktor;

describe("abbau-bremse: Grenze im Abbau", () => {
  it("neu: bis 30 ungebremst, bei 45 gebremst, bei 60 Schluss", () => {
    expect(faktor("neu", 30)).toBe(1);
    expect(faktor("neu", 45)).toBeCloseTo(0.75, 3);
    expect(faktor("neu", 60)).toBe(0);
  });

  it("alt: wie bisher (Beginn 60, Schluss 120)", () => {
    expect(faktor("alt", 45)).toBe(1);
    expect(faktor("alt", 90)).toBeCloseTo(0.75, 3);
  });

  it("neu: je Attribut ab 5 gebremst, bei 10 Schluss; die anderen Attribute bleiben ungebremst", () => {
    const rest = (minus: number) => saisonRestFuer({ gameState: stand("neu"), player: spieler(minus), spieltagId: "m1" })!;
    expect(rest(5).minusFaktorJeAttribut!.stamina).toBe(1);
    expect(rest(7.5).minusFaktorJeAttribut!.stamina).toBeCloseTo(0.75, 3);
    expect(rest(10).minusFaktorJeAttribut!.stamina).toBe(0);
    expect(rest(10).minusFaktorJeAttribut!.power).toBe(1);
    expect(saisonRestFuer({ gameState: stand("alt"), player: spieler(20), spieltagId: "m1" })!.minusFaktorJeAttribut).toBeUndefined();
  });

  it("Buchung: ein Wert verliert ueber viele Spieltage hoechstens etwa 10, ohne Umverteilung", () => {
    let jetzt: Record<string, number> = flach(50);
    for (let tag = 0; tag < 20; tag++) {
      const player = { id: "p", attributeSheetStats: jetzt, seasonTrainingAccumulator: { seasonId: "season-3", startAttribute: flach(50) } } as never;
      const saisonRest = saisonRestFuer({ gameState: stand("neu"), player, spieltagId: "m1" });
      const tagWerte = fuehreTagZusammen({ vorher: jetzt, deckel: flach(99), t: {}, a: { stamina: 1.2, power: 0.2 }, l: {}, saisonRest });
      jetzt = { ...jetzt, stamina: jetzt.stamina! - (tagWerte.a.stamina ?? 0), power: jetzt.power! - (tagWerte.a.power ?? 0) };
    }
    expect(50 - jetzt.stamina!).toBeGreaterThan(8);
    expect(50 - jetzt.stamina!).toBeLessThan(10.5);
    expect(50 - jetzt.power!).toBeCloseTo(4, 2);
  });

  it("Welt ohne Kader je Attribut: neu bleibt unter 10, alt unveraendert", () => {
    expect(gebremstesAttributMinusWelt(stand("neu"), 4)).toBe(4);
    expect(gebremstesAttributMinusWelt(stand("neu"), 24)).toBeLessThan(10);
    expect(gebremstesAttributMinusWelt(stand("alt"), 24)).toBe(24);
  });

  it("Welt ohne Kader: neu bleibt unter 60, alt unveraendert", () => {
    expect(gebremstesSaisonMinusWelt(stand("neu"), 20)).toBe(20);
    expect(gebremstesSaisonMinusWelt(stand("neu"), 120)).toBeGreaterThan(55);
    expect(gebremstesSaisonMinusWelt(stand("neu"), 120)).toBeLessThan(60);
    expect(gebremstesSaisonMinusWelt(stand("alt"), 120)).toBe(120);
  });
});
