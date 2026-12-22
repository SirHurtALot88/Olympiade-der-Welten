import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

import { spielerDrawerErlaubt } from "@/lib/foundation/spieler-kurzprofil-store";

describe("Spieler-Drawer nur in der Arena (Chris 21.12.)", () => {
  it("erlaubt den Drawer nur in den Arena-Ansichten", () => {
    for (const ansicht of ["matchdayArena", "disciplineStage", "battleArena"]) expect(spielerDrawerErlaubt(ansicht)).toBe(true);
    for (const ansicht of ["teams", "players", "playerProfile", "teamProfile", "ranks", "leagueLeaders", "homeV2", "marketV2", "lineup", null, undefined, ""]) {
      expect(spielerDrawerErlaubt(ansicht)).toBe(false);
    }
  });

  it("die Shell öffnet außerhalb der Arena das ganze Profil", () => {
    const quelle = readFileSync("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx", "utf8");
    expect(quelle).toContain("spielerDrawerErlaubt(activeView as string)");
    expect(quelle).toMatch(/await openPlayerProfileById\(playerId, activePlayerId, \{ push: true \}\)/);
  });
});
