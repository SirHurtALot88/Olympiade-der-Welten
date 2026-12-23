/**
 * NEBEL-LECK 29.11.: die Kasse in der Shell-Kopfzeile ist immer die des eigenen Teams, nie die des betrachteten fremden.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { eigenesKopfzeilenTeamId, kopfzeilenKasse } from "@/lib/foundation/shell-kasse";

function spielstand(): GameState {
  return {
    teams: [
      { teamId: "A", cash: 12.5 },
      { teamId: "B", cash: 56.7 },
      { teamId: "C", cash: 30 },
    ],
    seasonState: {
      teamControlSettings: {
        A: { teamId: "A", controlMode: "manual", ownerId: "user_local" },
        B: { teamId: "B", controlMode: "ai", ownerId: null },
        C: { teamId: "C", controlMode: "manual", ownerId: "franky_local" },
      },
    },
  } as unknown as GameState;
}

describe("Shell-Kopfzeile: Kasse nur vom eigenen Team", () => {
  it("fremdes Team gewaehlt: die eigene Kasse, nicht die des fremden", () => {
    const gs = spielstand();
    expect(eigenesKopfzeilenTeamId(gs, "B", "user_local")).toBe("A");
    expect(kopfzeilenKasse({ gameState: gs, selectedTeamId: "B", activeOwnerId: "user_local", ausStandRow: 56.7 })).toBe(12.5);
  });

  it("eigenes Team gewaehlt: der geladene Stand gewinnt gegen eine nachhinkende Saisonzeile (Rundgang 4, N1)", () => {
    expect(kopfzeilenKasse({ gameState: spielstand(), selectedTeamId: "A", activeOwnerId: "user_local", ausStandRow: 13 })).toBe(12.5);
  });

  it("Team eines anderen Menschen (Franky) ist fuer Chris fremd", () => {
    expect(kopfzeilenKasse({ gameState: spielstand(), selectedTeamId: "C", activeOwnerId: "user_local" })).toBe(12.5);
  });

  it("ohne eigenes Team keine Kasse", () => {
    expect(kopfzeilenKasse({ gameState: spielstand(), selectedTeamId: "B", activeOwnerId: "niemand", ausStandRow: 56.7 })).toBeNull();
  });
});
