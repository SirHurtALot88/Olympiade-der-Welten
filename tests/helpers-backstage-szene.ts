import type { GameState } from "@/lib/data/olyDataTypes";

const TAGE = Array.from({ length: 20 }, (_, i) => `s1-md-${i + 1}`);
const paar = (a: string, b: string, wert: number) => [a, b, wert] as const;

/** Kleiner Spielstand, in dem alle fuenf Backstage-Anlaesse erfuellt sind (Spieltag 6). */
export function backstageSzene(): GameState {
  const zuege: Record<string, string[]> = { p1: ["ambitious"], p2: ["fanfavorite"], p3: ["feisty"] };
  const spieler = ["p1", "p2", "p3", "p4", "p5", "g1"].map((id, i) => ({
    id,
    name: ["Brakka", "Sela", "Vex", "Gorrak", "Tumo", "Nim"][i],
    gender: "f",
    traitsPositive: zuege[id] ?? [],
    traitsNegative: [] as string[],
    disciplineRatings: { basketball: 80 - i },
  }));
  const eigene = spieler.slice(0, 5);
  const von: Record<string, Record<string, unknown>> = {};
  for (const [a, b, wert] of [paar("p3", "p4", -60), paar("p4", "g1", 55)]) {
    (von[a] ??= {})[b] = { laufend: wert, narbe: 0 };
    (von[b] ??= {})[a] = { laufend: wert, narbe: 0 };
  }
  const aufstellung = (tag: number, ids: string[]) => ({ teamId: "t", seasonId: "s1", matchdayId: TAGE[tag - 1], modifiers: {}, entries: ids.map((id) => ({ playerId: id, activePlayerId: id, disciplineSide: "d1", disciplineId: "basketball" })) });
  const ergebnis = (tag: number) => ({ id: `r${tag}`, seasonId: "s1", matchdayId: TAGE[tag - 1] });
  const leistung = (tag: number, playerId: string, wert: number) => ({ matchdayResultId: `r${tag}`, teamId: "t", playerId, disciplineSide: "d1", baseValue: 10, finalPlayerScore: wert, scoreContribution: wert });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[5] },
    teams: [
      { teamId: "t", name: "Die Testklubs", cash: 20, humanControlled: true },
      { teamId: "g", name: "Gilded Hounds", cash: 20, humanControlled: false },
    ],
    teamIdentities: [],
    disciplines: [{ id: "basketball", name: "Basketball" }],
    players: spieler,
    rosters: [...eigene.map((p) => ({ id: `k-${p.id}`, teamId: "t", playerId: p.id, contractLength: 2 })), { id: "k-g1", teamId: "g", playerId: "g1", contractLength: 2 }],
    playerMoraleState: eigene.map((p) => ({ playerId: p.id, teamId: "t", morale: 60 })),
    teamCaptains: [{ seasonId: "s1", teamId: "t", playerId: "p1" }],
    transferHistory: [{ id: "x", transferType: "buy", toTeamId: "t", playerId: "p5", seasonId: "s1", fee: 12.4 }],
    seasonState: {
      seasonId: "s1",
      ereignisse: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      menschenRegel: { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["backstage"] },
      spielerBeziehungen: { version: 1, von },
      teamControlSettings: { t: { controlMode: "manual" }, g: { controlMode: "ai" } },
      schedule: [{ matchdayId: TAGE[5], homeTeamId: "t", awayTeamId: "g" }],
      disciplineSchedule: [{ seasonId: "s1", matchdayId: TAGE[5], discipline1: { disciplineId: "basketball", displayName: "Basketball", playerCount: 3 } }],
      formCards: ["p1", "p2", "p3", "p4"].map((id) => ({ id: `c-${id}`, seasonId: "s1", teamId: "t", playerId: id, playerName: id, cardColor: "red", cardValue: 4 })),
      lineupDrafts: [
        ...[3, 4, 5].map((tag) => aufstellung(tag, ["p1", "p3", "p4", "p5"])),
        { ...aufstellung(2, ["p1"]), modifiers: { d1: { primaryFormCardId: "c-p2", secondaryFormCardId: "c-p3" }, d2: { primaryFormCardId: "c-p4" } } },
      ],
      matchdayResults: [1, 2, 3, 4, 5].map(ergebnis),
      playerDisciplinePerformances: [leistung(3, "p5", 6), leistung(4, "p5", 7)],
      disciplineResults: [],
    },
  } as unknown as GameState;
}
