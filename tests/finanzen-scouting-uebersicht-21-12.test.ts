import { describe, expect, it } from "vitest";

import { FOUNDATION_NAV_GROUPS } from "@/lib/foundation/foundation-nav-config";
import { teamNameDesSpielers } from "@/lib/scouting/scout-spieler-team";

describe("Finanzen und Scouting-Übersicht (21.12.)", () => {
  it("die Seite „Kredite“ steht nicht mehr in der Seitenleiste, ihr Inhalt liegt im Reiter der Finanzen", () => {
    const ids = FOUNDATION_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    expect(ids).toContain("finances");
    expect(ids).not.toContain("credits");
  });

  it("das Team eines Spielers kommt aus dem Kader, ohne Eintrag heißt es null", () => {
    const gs = {
      rosters: [{ teamId: "T1", playerId: "p1" }],
      teams: [{ teamId: "T1", name: "Well Done" }],
    } as unknown as Parameters<typeof teamNameDesSpielers>[0];
    expect(teamNameDesSpielers(gs, "p1")).toBe("Well Done");
    expect(teamNameDesSpielers(gs, "p2")).toBeNull();
  });
});
