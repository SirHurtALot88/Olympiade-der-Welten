import { describe, expect, it } from "vitest";
import { gebremstesSaisonMinusWelt, saisonRestFuer } from "@/lib/training/saison-zuwachs-deckel";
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

  it("Welt ohne Kader: neu bleibt unter 60, alt unveraendert", () => {
    expect(gebremstesSaisonMinusWelt(stand("neu"), 20)).toBe(20);
    expect(gebremstesSaisonMinusWelt(stand("neu"), 120)).toBeGreaterThan(55);
    expect(gebremstesSaisonMinusWelt(stand("neu"), 120)).toBeLessThan(60);
    expect(gebremstesSaisonMinusWelt(stand("alt"), 120)).toBe(120);
  });
});
