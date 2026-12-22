import { describe, expect, it } from "vitest";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { wachstumsBremseAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { berechneSpieltagsZuwachs } from "@/lib/training/spieltag-training";
import { einsatzQuote } from "@/lib/training/entwicklung-alter";
import { fuehreTagZusammen } from "@/lib/training/entwicklung-tag";
import { kappeZuwachsAufRest } from "@/lib/training/saison-zuwachs-deckel";
import { kurvenFaktor, kurvenWeich, reinerSchnitt, verteileOhneMengenVerlust, wachstumsZiel, WACHSTUMS_KURVE, zielSchnitt } from "@/lib/training/wachstums-kurve";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const TAGE = 20;
type Werte = Record<string, number>;

describe("Wachstumskurve: absolute Grenze 78 (Chris, 22.12.)", () => {
  it("keine Zielhoehe ueber 78, auch bei Grundschnitt 99 und viel Einsatz", () => {
    expect(zielSchnitt(99, "wunder", 99, 1)).toBeLessThanOrEqual(WACHSTUMS_KURVE.absolut);
  });
  it("ab 78 kommt nichts mehr an, egal wie viel Rohzuwachs", () => {
    const ziel = wachstumsZiel({ schnitt: 77.5, alter: 20, grund: 90, quote: 1, skala: 1 });
    expect(ziel.platz).toBeCloseTo(6, 5);
    expect(kurvenFaktor(6, ziel)).toBe(0);
    expect(kurvenWeich(10_000, ziel)).toBeLessThanOrEqual(ziel.platz);
    expect(kurvenFaktor(0, wachstumsZiel({ schnitt: 79, alter: 20, grund: 90, quote: 1, skala: 1 }))).toBe(0);
  });
  it("die volle Foerderung gibt es mit 15 Einsaetzen aus 20, mehr bringt nichts dazu", () => {
    expect(zielSchnitt(72, "normal", 90, einsatzQuote(15, 20))).toBeCloseTo(zielSchnitt(72, "normal", 90, einsatzQuote(20, 20)), 6);
    expect(zielSchnitt(72, "normal", 90, einsatzQuote(12, 20))).toBeLessThan(zielSchnitt(72, "normal", 90, einsatzQuote(15, 20)));
  });
  it("wer mehr spielt, kommt hoeher hinaus", () => {
    expect(zielSchnitt(72, "normal", 90, 0.9)).toBeGreaterThan(zielSchnitt(72, "normal", 90, 0.57));
    expect(zielSchnitt(72, "normal", 90, 0.57)).toBeGreaterThan(zielSchnitt(72, "normal", 90, 0.1));
  });
});

describe("Wachstum: eine Bremse fuer die Menge", () => {
  it("die Abflachung je Attribut verschiebt nur, die Summe bleibt", () => {
    const faktor = (k: string) => (k === "power" ? 0.25 : 1);
    const aus = verteileOhneMengenVerlust({ power: 1, speed: 2 }, faktor, () => 100);
    expect(aus.power! + aus.speed!).toBeCloseTo(6, 6);
    expect(aus.power! / aus.speed!).toBeCloseTo(0.5, 6);
  });
  it("was an der Grenze nicht passt, geht an die anderen", () => {
    const aus = verteileOhneMengenVerlust({ power: 2, speed: 2 }, () => 1, (k) => (k === "power" ? 1 : 100));
    expect(aus.power).toBeCloseTo(1, 6);
    expect(aus.speed).toBeCloseTo(3, 6);
  });
  it("der Aufhol-Schub (Faktor ueber 1) kommt bei Kaderspielern an", () => {
    const rest = { summe: 1000, jeAttribut: {}, faktor: 1.5, minusFaktor: 1 };
    expect(kappeZuwachsAufRest({ power: 2 }, rest)).toEqual({ power: 3 });
  });
});

const ID = "talent";

function spielstand(kader: boolean): GameState {
  const sheet = Object.fromEntries(ATTR.map((a) => [a, 30])) as Werte;
  const player = {
    id: ID,
    name: "Talent",
    rating: 30,
    marketValue: 10,
    salaryDemand: 1,
    className: "Kaempfer",
    race: "Human",
    alignment: "neutral",
    gender: "m",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 30, spe: 30, men: 30, soc: 30 },
    attributeSheetStats: sheet,
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 90,
    trainingMode: "leicht",
  } as unknown as Player;
  const neu = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: Array.from({ length: TAGE }, (_, i) => `season-1-md-${i + 1}`) },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      standings: {},
      alterRegel: neu,
      entwicklungsRegel: { seasonId: "season-1", regel: "neu8" },
      entfaltungEinsatz: neu,
      saisonZuwachsDeckel: neu,
      wachstumsBremse: neu,
    },
    matchdayState: {},
    teams: [{ teamId: "T1" }],
    players: [player],
    rosters: kader ? [{ id: "r1", teamId: "T1", playerId: ID, contractLength: 2, salary: 3, upkeep: 3 }] : [],
    playerBaselines: [{ playerId: ID, attributes: Object.fromEntries(ATTR.map((a) => [a, 60])) }],
    playerLifecycle: [{ playerId: ID, alterBasis: 19, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 32, abbauTempo: 0.045, karriereEnde: 36, leben: 1 }],
    playerPotential: [{ playerId: ID, potentialBand: "high", hiddenPotentialScore: 90, confidence: 1, source: "generated" }],
    logs: [],
    disciplines: [],
    teamIdentities: [],
    contracts: [],
    disciplineSides: [],
  } as unknown as GameState;
}

/** Eine Saison Kader-Buchung ohne Leistung und ohne Abbau: nur das, was Talent und Training bringen. */
function kaderSaison(modus: "leicht" | "mittel" | "hart"): number {
  let g = spielstand(true);
  const start = { ...(g.players[0]!.attributeSheetStats as unknown as Werte) };
  g = { ...g, players: [{ ...g.players[0]!, seasonTrainingAccumulator: { seasonId: "season-1", startAttribute: start, verlauf: [] } as never }] };
  for (let t = 1; t <= TAGE; t += 1) {
    const p = g.players[0]!;
    const z = berechneSpieltagsZuwachs({ gameState: g, player: p, ziel: { disziplinId: "tdm", weg: 0 } as never, quelle: "ki", modus, spieltagId: `season-1-md-${t}` })!;
    const tag = fuehreTagZusammen({ vorher: p.attributeSheetStats as never, deckel: z.deckel, t: z.zuwachs, a: {}, l: {}, saisonRest: z.saisonRest });
    const werte = { ...(p.attributeSheetStats as unknown as Werte) };
    for (const a of ATTR) werte[a] = werte[a]! + ((tag.t as Werte)[a] ?? 0);
    const akku = p.seasonTrainingAccumulator as unknown as { verlauf: unknown[] };
    g = { ...g, players: [{ ...p, attributeSheetStats: werte as never, seasonTrainingAccumulator: { ...p.seasonTrainingAccumulator!, verlauf: [...akku.verlauf, { m: `season-1-md-${t}`, s: "t", z: tag.t }] as never } }] };
  }
  return reinerSchnitt(g.players[0]!.attributeSheetStats as never) - 30;
}

describe("Wachstum im Kader", () => {
  it("die Regel gilt im Testspielstand", () => {
    expect(wachstumsBremseAktivFuer(spielstand(true))).toBe(true);
  });
  it("selbst mit leichtem Training und ohne Einsatz waechst niemand im Kader langsamer als ohne Team; mehr Training bringt nicht weniger", () => {
    const ohne = entwickleOhneKaderNeu(spielstand(false), new Set(), new Set()).gameState.players[0]!;
    const ohneTeam = reinerSchnitt(ohne.attributeSheetStats as never) - 30;
    const [leicht, mittel, hart] = (["leicht", "mittel", "hart"] as const).map(kaderSaison) as [number, number, number];
    expect(ohneTeam).toBeGreaterThan(1);
    expect(leicht).toBeGreaterThanOrEqual(ohneTeam - 0.3);
    expect(mittel).toBeGreaterThanOrEqual(leicht - 0.01);
    expect(hart).toBeGreaterThanOrEqual(mittel - 0.01);
  });
});
