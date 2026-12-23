import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { NULA_PLAYER_ID, NULA_TEAM_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";

const stand = (teamId: string | null) =>
  ({ rosters: teamId ? [{ id: "r1", teamId, playerId: NULA_PLAYER_ID }] : [] }) as unknown as GameState;

describe("unverkaeuflich", () => {
  it("sperrt Nula bei Project Suicide", () => {
    expect(istUnverkaeuflich(stand(NULA_TEAM_ID), NULA_PLAYER_ID)).toBe(true);
  });

  it("sperrt sonst niemanden", () => {
    expect(istUnverkaeuflich(stand("W-D"), NULA_PLAYER_ID)).toBe(false);
    expect(istUnverkaeuflich(stand(null), NULA_PLAYER_ID)).toBe(false);
    expect(istUnverkaeuflich(stand(NULA_TEAM_ID), "player-anderer")).toBe(false);
  });
});
