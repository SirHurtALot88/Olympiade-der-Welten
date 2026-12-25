import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import {
  applyDefaultTrainingFieldsToPlayer,
  applyDefaultTrainingFieldsToRosteredPlayers,
} from "@/lib/training/player-training-backfill";
import { merkeHandStufe } from "@/lib/training/start-stufe";

function player(partial: Partial<Player> = {}): Player {
  return {
    id: partial.id ?? "p-1",
    name: partial.name ?? "Test",
    rating: partial.rating ?? 60,
    marketValue: partial.marketValue ?? 20,
    salaryDemand: partial.salaryDemand ?? 5,
    className: partial.className ?? "Hero",
    race: partial.race ?? "Human",
    alignment: partial.alignment ?? "N",
    gender: partial.gender ?? "m",
    subclasses: partial.subclasses ?? [],
    traitsPositive: partial.traitsPositive ?? [],
    traitsNegative: partial.traitsNegative ?? [],
    coreStats: partial.coreStats ?? { pow: 50, spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: partial.preferredDisciplineIds ?? [],
    disciplineRatings: partial.disciplineRatings ?? { d1: 50 },
    disciplineTierCounts: partial.disciplineTierCounts ?? { above20: 1, above40: 0, above60: 0, above80: 0 },
    flavorEn: partial.flavorEn ?? "",
    flavorDe: partial.flavorDe ?? "",
    fatigue: partial.fatigue ?? 0,
    form: partial.form ?? 0,
    potential: partial.potential ?? 60,
    trainingMode: partial.trainingMode,
    trainingClass: partial.trainingClass,
  };
}

describe("player-training-backfill", () => {
  it("defaults missing training mode and class from className", () => {
    const next = applyDefaultTrainingFieldsToPlayer(player({ trainingMode: undefined, trainingClass: undefined }));
    expect(next.trainingMode).toBe("mittel");
    expect(next.trainingClass).toBe("Hero");
  });

  it("applies defaults only to rostered players", () => {
    const gameState = {
      players: [player({ id: "p-1" }), player({ id: "p-2" })],
      rosters: [{ id: "r-1", teamId: "t-1", playerId: "p-1", contractLength: 2, salary: 5, upkeep: 5, joinedSeasonId: "season-1" }],
    } as GameState;
    const next = applyDefaultTrainingFieldsToRosteredPlayers(gameState);
    expect(next.players.find((entry) => entry.id === "p-1")?.trainingMode).toBe("mittel");
    expect(next.players.find((entry) => entry.id === "p-2")?.trainingMode).toBeUndefined();
  });
});

describe("Startstufe = Wunsch (Menschen-Teams)", () => {
  // „obsessive" und „ambitious" wuenschen Hart, „lazy" wuenscht Leicht (training-mode-demand-service).
  const spieler = (id: string, extra: Partial<Player> = {}) => player({ id, trainingMode: undefined, ...extra });
  const kader = (teamId: string, ids: string[]) =>
    ids.map((id) => ({ id: `r-${id}`, teamId, playerId: id, contractLength: 2, salary: 5, upkeep: 5, joinedSeasonId: "season-1" }));
  const stand = (players: Player[], ids: string[], extra: Record<string, unknown> = {}) =>
    ({
      season: { id: "season-1" },
      teams: [
        { teamId: "mensch", humanControlled: true },
        { teamId: "ki", humanControlled: false },
      ],
      seasonState: { ...extra },
      players,
      rosters: kader("mensch", ids),
      playerPotentials: [],
    }) as unknown as GameState;
  const modus = (state: GameState, id: string) => state.players.find((entry) => entry.id === id)?.trainingMode;

  it("laufender Spielstand: vorhandene Stufen bleiben, auch wenn der Wunsch anders ist", () => {
    const next = applyDefaultTrainingFieldsToRosteredPlayers(
      stand([spieler("a", { trainingMode: "mittel", traitsNegative: ["lazy"] })], ["a"]),
    );
    expect(modus(next, "a")).toBe("mittel");
  });

  it("wer dazukommt, startet auf seinem Wunsch, ohne Wunsch auf mittel; eine mitgebrachte Stufe zaehlt nicht", () => {
    const next = applyDefaultTrainingFieldsToRosteredPlayers(
      stand(
        [
          spieler("faul", { traitsNegative: ["lazy"] }),
          spieler("ehrgeizig", { trainingMode: "mittel", traitsPositive: ["ambitious"] }),
          spieler("egal", { trainingMode: "hart" }),
        ],
        ["faul", "ehrgeizig", "egal"],
        { trainingStartStufe: { mensch: {} } },
      ),
    );
    expect(modus(next, "faul")).toBe("leicht");
    expect(modus(next, "ehrgeizig")).toBe("hart");
    expect(modus(next, "egal")).toBe("mittel");
    expect(applyDefaultTrainingFieldsToRosteredPlayers(next)).toBe(next);
  });

  it("eine von Hand gesetzte Stufe ueberlebt den Saisonwechsel, ohne Handstufe gilt der Wunsch", () => {
    let state = applyDefaultTrainingFieldsToRosteredPlayers(
      stand(
        [spieler("hand", { traitsNegative: ["lazy"] }), spieler("frei", { traitsNegative: ["lazy"] })],
        ["hand", "frei"],
        { trainingStartStufe: { mensch: {} } },
      ),
    );
    state = merkeHandStufe(
      { ...state, players: state.players.map((entry) => (entry.id === "hand" ? { ...entry, trainingMode: "hart" as const } : entry)) },
      "hand",
      "hart",
    );
    const saisonwechsel = { ...state, players: state.players.map((entry) => ({ ...entry, trainingMode: null })) };
    const next = applyDefaultTrainingFieldsToRosteredPlayers(saisonwechsel);
    expect(modus(next, "hand")).toBe("hart");
    expect(modus(next, "frei")).toBe("leicht");
  });

  it("KI-Teams und an die KI abgegebenes Training bleiben unberuehrt", () => {
    const basis = stand([spieler("a", { traitsNegative: ["lazy"] })], []);
    const ki = applyDefaultTrainingFieldsToRosteredPlayers({ ...basis, rosters: kader("ki", ["a"]) } as GameState);
    expect(modus(ki, "a")).toBe("mittel");
    expect(ki.seasonState.trainingStartStufe?.ki).toBeUndefined();
  });
});
