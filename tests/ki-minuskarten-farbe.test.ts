import { describe, expect, it } from "vitest";

import {
  buildAiFormCardSeasonPlan,
  zaehleMinusOhneFarbtreffer,
  type FormCardSeasonPlanSlot,
} from "@/lib/ai/ai-form-card-season-plan";
import { buildAiLegacyLineupModifiers } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { LegacyFormCardOption, LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";

/**
 * Chris 25.12.: Die Vikings legten eine rote −6 in Breaking (rot) — dort zählt sie doppelt. Minuskarten dürfen nur dann in
 * die passende Farbe, wenn es bis Saisonende keinen anderen Platz mehr gibt; gespielt werden müssen trotzdem alle.
 */
type Farbe = "red" | "green" | "blue";

const slot = (tag: number, seite: "d1" | "d2", color: Farbe, playerCount = 2): FormCardSeasonPlanSlot => ({
  matchdayIndex: tag,
  matchdayId: `md-${tag}`,
  disciplineSide: seite,
  disciplineId: `${color}-${tag}-${seite}`,
  color,
  playerCount,
});

const platz = (plan: ReturnType<typeof buildAiFormCardSeasonPlan>, id: string) => plan.entryByCardId.get(id)!.slot;

describe("Saisonplan: Minuskarten meiden ihre eigene Farbe", () => {
  it("auch wenn der farbgleiche 2er billiger oder gleich teuer wäre wie ein fremder 6er", () => {
    const plan = buildAiFormCardSeasonPlan({
      cards: [{ id: "m", value: -6, color: "red" }],
      slots: [slot(1, "d1", "red", 2), slot(1, "d2", "blue", 6)],
    });
    expect(platz(plan, "m").color).toBe("blue");
  });

  it("auch wenn ihr Zeitfenster nur die eigene Farbe enthält", () => {
    const plan = buildAiFormCardSeasonPlan({
      cards: [
        { id: "a", value: -6, color: "red" },
        { id: "b", value: -2, color: "green" },
      ],
      slots: [slot(1, "d1", "red"), slot(1, "d2", "red"), slot(2, "d1", "blue"), slot(2, "d2", "blue")],
      minusVerteilen: true,
    });
    expect(platz(plan, "a").color).toBe("blue");
  });

  it("räumt einen Platz um, statt der letzten Karte ihre eigene Farbe zu geben", () => {
    const karten = [
      { id: "gruen", value: -8, color: "green" as const },
      { id: "rot", value: -2, color: "red" as const },
    ];
    const slots = [slot(1, "d1", "blue", 2), slot(1, "d2", "red", 6)];
    expect(zaehleMinusOhneFarbtreffer(karten, slots)).toBe(2);
    const plan = buildAiFormCardSeasonPlan({ cards: karten, slots });
    expect(platz(plan, "rot").color).toBe("blue");
    expect(platz(plan, "gruen").color).toBe("red");
  });

  it("legt sie trotzdem, wenn es keinen anderen Platz mehr gibt (Pflicht)", () => {
    const plan = buildAiFormCardSeasonPlan({
      cards: [{ id: "m", value: -6, color: "red" }],
      slots: [slot(1, "d1", "red"), slot(1, "d2", "red")],
    });
    expect(plan.unplacedCardIds).toEqual([]);
  });
});

const SPIELTAGE = 20;
const KATEGORIE: Record<Farbe, string> = { red: "power", green: "speed", blue: "mental" };
type Plan = (tag: number) => [Farbe, Farbe];

function kontext(tag: number, karten: LegacyFormCardOption[], farben: Plan): LegacyLineupLoadedContext {
  const seite = (spieltag: number, i: 0 | 1) => ({
    disciplineId: i === 0 ? "tdm" : "spurt",
    category: KATEGORIE[farben(spieltag)[i]],
    requiredPlayers: 1,
    playerCount: 1,
  });
  return {
    teamId: "B-P",
    matchdayId: `md-${tag}`,
    disciplinePlayerCounts: { tdm: 1, spurt: 1 },
    disciplineSidePlayerCounts: { "tdm::d1": 1, "spurt::d2": 1 },
    disciplineScores: [
      { playerId: "p1", disciplineId: "tdm", score: 90 },
      { playerId: "p2", disciplineId: "spurt", score: 90 },
    ],
    teamDisciplineRanks: { tdm: { rank: 1 }, spurt: { rank: 1 } },
    matchday: { id: `md-${tag}`, index: tag },
    season: { id: "season-1", currentMatchday: tag },
    activePlayers: [],
    rosterPlayers: [],
    formCards: karten,
    matchdayContract: { totalDisciplineSidesInSeason: SPIELTAGE * 2, discipline1: seite(tag, 0), discipline2: seite(tag, 1) },
    seasonDisciplineSchedule: Array.from({ length: SPIELTAGE }, (_, i) => ({
      matchdayIndex: i + 1,
      matchdayId: `md-${i + 1}`,
      discipline1: seite(i + 1, 0),
      discipline2: seite(i + 1, 1),
    })),
  } as unknown as LegacyLineupLoadedContext;
}

/** Spielt die Saison durch und zählt: gespielt, davon in passender Farbe. */
function saison(rote: number, gruene: number, farben: Plan) {
  const karten = Array.from({ length: rote + gruene }, (_, i) => ({
    id: `neg-${String(i).padStart(2, "0")}`,
    playerId: `p${i}`,
    playerName: `P${i}`,
    color: i < rote ? "red" : "green",
    value: -2 * ((i % 4) + 1),
    isUsed: false,
    usedByLineupId: null,
  })) as LegacyFormCardOption[];
  const entries = [
    { disciplineId: "tdm", disciplineSide: "d1" as const, slotIndex: 0, playerId: "p1", activePlayerId: "a1" },
    { disciplineId: "spurt", disciplineSide: "d2" as const, slotIndex: 0, playerId: "p2", activePlayerId: "a2" },
  ];
  let passend = 0;
  for (let tag = 1; tag <= SPIELTAGE; tag += 1) {
    const modifiers = buildAiLegacyLineupModifiers(kontext(tag, karten, farben), entries);
    (["d1", "d2"] as const).forEach((side, i) => {
      const karte = karten.find((k) => k.id === modifiers[side].primaryFormCardId);
      if (!karte) return;
      karte.isUsed = true;
      if (karte.color === farben(tag)[i]) passend += 1;
    });
  }
  return { gespielt: karten.filter((k) => k.isUsed).length, passend };
}

describe("Spieltag: beim Legen bleibt die Farbsperre erhalten", () => {
  it("die starke Nebenseite nimmt rote Karten rechtzeitig, statt sie später in Rot zu legen", () => {
    expect(saison(18, 0, () => ["red", "green"])).toEqual({ gespielt: 18, passend: 0 });
  });

  it("gemischte Farben und wechselnder Spielplan: alle gespielt, keine in passender Farbe", () => {
    const farben: Plan = (tag) => (tag <= 12 ? ["blue", "green"] : ["red", "red"]);
    expect(saison(10, 8, farben)).toEqual({ gespielt: 18, passend: 0 });
  });

  it("zu wenig fremde Plätze: nur der Überhang fällt in die eigene Farbe, nichts bleibt liegen", () => {
    expect(saison(25, 0, () => ["red", "green"])).toEqual({ gespielt: 25, passend: 5 });
  });
});
