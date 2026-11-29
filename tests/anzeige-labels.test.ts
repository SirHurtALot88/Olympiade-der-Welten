import { describe, expect, it } from "vitest";

import { gmTitelDeutsch, kapitaensStilLabel } from "@/lib/foundation/anzeige-labels";
import { TEAM_GENERAL_MANAGER_PROFILES } from "@/lib/foundation/team-general-managers";

describe("Anzeigenamen deutsch (Nacharbeit 29.11.)", () => {
  it("GM-Titel ohne englische Rohlabels", () => {
    expect(gmTitelDeutsch({ title: "Wild Culture Keeper GM" })).toBe("Wild · Kulturbewahrer");
    expect(gmTitelDeutsch({ title: "Popular Rivalry Hawk GM" })).toBe("Beliebt · Rivalen-Falke");
    expect(gmTitelDeutsch({ title: "Star Chaser GM" })).toBe("Star-Jäger");
  });

  it("jeder GM der Liga hat einen deutschen Titel ohne Rohwort", () => {
    const profile = TEAM_GENERAL_MANAGER_PROFILES;
    expect(profile.length).toBeGreaterThan(50);
    for (const p of profile) {
      const t = gmTitelDeutsch(p);
      expect(t, p.title).not.toMatch(/GM|Keeper|Chaser|Hawk|Hunter|Builder|Gambler|Curator|Spammer|Architect|Tinkerer|_/);
    }
  });

  it("Kapitaensstil deutsch", () => {
    expect(kapitaensStilLabel("inspirer")).toBe("Antreiber");
    expect(kapitaensStilLabel("leader")).toBe("Anführer");
  });
});
