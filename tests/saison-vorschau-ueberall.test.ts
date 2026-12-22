/**
 * Die Saison-Vorschau oeffnet sich ueber jeder Ansicht (z. B. direkt nach „Zum Transfermarkt“), ihre Daten wurden aber nur auf den
 * Start-Seiten gebaut: 0 Spieltage, kein Gehaltsfaktor, keine Team-Achsen (22.12.).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { seasonBriefingTeamAchsen, shouldBuildFoundationSeasonBriefingData } from "@/lib/foundation/tabs/use-foundation-cross-tab-season-briefing";

describe("Saison-Vorschau hat auf jeder Ansicht Daten", () => {
  it("offen am Transfermarkt: Daten werden gebaut; geschlossen weiterhin nicht", () => {
    expect(shouldBuildFoundationSeasonBriefingData("marketV2", true)).toBe(true);
    expect(shouldBuildFoundationSeasonBriefingData("marketV2")).toBe(false);
  });
  it("die Shell reicht den Offen-Zustand an die Ableitung weiter", () => {
    expect(readFileSync("lib/foundation/tabs/use-foundation-cross-tab-season-briefing.ts", "utf8")).toContain("input.seasonBriefingOpen");
    expect(readFileSync("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx", "utf8")).toMatch(/useFoundationCrossTabSeasonBriefing\(\{\s*activeView,\s*seasonBriefingOpen,/);
  });
  it("Team-Achsen kommen aus dem Spielstand, nicht aus der Ableitung der Team-Einstellungen", () => {
    const gs = { teamIdentities: [{ teamId: "M-M", pow: 7, spe: 5, men: 3, soc: 2 }] } as unknown as GameState;
    expect(seasonBriefingTeamAchsen(gs, "M-M", String)).toBe("7/5/3/2");
    expect(seasonBriefingTeamAchsen(gs, "A-A", String)).toBe("—");
    expect(seasonBriefingTeamAchsen(gs, null, String)).toBe("—");
  });
});
