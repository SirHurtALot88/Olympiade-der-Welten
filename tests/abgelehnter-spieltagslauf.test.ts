import { describe, expect, it } from "vitest";

import { formatCockpitReason } from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { abgelehnterSpieltagslauf } from "@/lib/foundation/tabs/abgelehnter-spieltagslauf";

describe("abgelehnter Spieltagslauf (409 ohne summary)", () => {
  it("reicht den Grund weiter, nicht gebucht", () => {
    const lauf = abgelehnterSpieltagslauf({ blockingReasons: ["kalender_woche_offen"] });
    expect(lauf?.summary.standingsApplyAllowed).toBe(false);
    expect(lauf?.blockingReasons.map(formatCockpitReason)).toEqual([formatCockpitReason("kalender_woche_offen")]);
    expect(formatCockpitReason("kalender_woche_offen")).toContain("Woche abschließen");
  });
  it("ohne Grund bleibt es null", () => {
    expect(abgelehnterSpieltagslauf({})).toBeNull();
  });
});
