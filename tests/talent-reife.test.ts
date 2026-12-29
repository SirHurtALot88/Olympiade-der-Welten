import { describe, expect, it, vi } from "vitest";
import { talentReifeFuer } from "@/lib/scouting/talent-reife";
import type { GameState } from "@/lib/data/olyDataTypes";

vi.mock("@/lib/alter/lebenslauf", async (original) => ({
  ...(await original<typeof import("@/lib/alter/lebenslauf")>()),
  alterVonSpieler: (state: { testAlter?: number }) => state.testAlter ?? null,
}));

// Die gezeigten Zahlen selbst prüfen die Tests von `potenzial-anzeige.ts`; hier zählt nur die Regel darauf.
vi.mock("@/lib/foundation/potenzial-anzeige", () => ({
  potenzialAnzeigeFuer: (state: { playerPotential: Array<{ hiddenPotentialScore: number }> }) => ({ staerke: 60, potenzial: state.playerPotential[0]!.hiddenPotentialScore }),
}));

const ATTRIBUTE = "power health stamina intelligence awareness determination speed dexterity charisma will spirit torment".split(" ");

/** Ein fremder und ein eigener Spieler mit gleichem Bogen (Stärke aus den zwölf Attributen) und gleichem Potenzial. */
function stand(potenzial: number, alter = 19): GameState {
  const bogen = Object.fromEntries(ATTRIBUTE.map((a) => [a, 60]));
  return {
    season: { id: "season-1" },
    seasonState: {},
    players: [{ id: "p", attributeSheetStats: bogen, coreStats: { pow: 60, spe: 60, men: 60, soc: 60 } }],
    rosters: [{ teamId: "ich", playerId: "p" }],
    playerPotential: [{ playerId: "p", hiddenPotentialScore: potenzial }],
    testAlter: alter,
    disciplines: [],
  } as unknown as GameState;
}

describe("talentReifeFuer", () => {
  it("meldet einen Spieler am Potenzial", () => {
    expect(talentReifeFuer(stand(70), "ich", "p")?.text).toBe("Fast ausgereift");
    expect(talentReifeFuer(stand(60), "ich", "p")?.text).toBe("Fast ausgereift");
  });
  it("schweigt bei viel Luft, bei Älteren, ohne Team und ohne Scouting-Wissen", () => {
    expect(talentReifeFuer(stand(71), "ich", "p")).toBeNull();
    expect(talentReifeFuer(stand(60, 30), "ich", "p")).toBeNull();
    expect(talentReifeFuer(stand(60), null, "p")).toBeNull();
    expect(talentReifeFuer(stand(60), "fremd", "p")).toBeNull();
  });
  it("richtet sich bei Fremden nach den gezeigten Spannen", () => {
    const fremd = { ...stand(60), seasonState: { scoutSpannen: {} } } as unknown as GameState;
    const gezeigt = (bis: number) => ({ staerke: { von: 55, bis: 62 }, potenzial: { von: 60, bis } });
    const spiel = talentReifeFuer(fremd, "fremd", "p", gezeigt(80));
    expect(spiel).toBeNull();
  });
});
