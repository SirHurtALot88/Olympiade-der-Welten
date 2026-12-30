import { describe, expect, it } from "vitest";

import { resolveSlotRolesForDiscipline } from "@/lib/lineups/matchday-slot-roles";
import { hatDeutschenRollenNamen, rollenName } from "@/lib/lineups/rollen-anzeige";
import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";

/** Diese Kennungen sind schon deutsch und brauchen keinen Eintrag (Breaking). */
const SCHON_DEUTSCH = ["Bruchpunkt", "Standhalten", "Steingesicht", "Aushalten", "Zermürbung"];

describe("Rollennamen auf Deutsch (alle Disziplinen)", () => {
  const ids = Object.keys(officialDisciplineWeightLabels);

  it("jede Rolle jeder Disziplin hat einen deutschen Anzeigenamen, je Disziplin eindeutig", () => {
    expect(ids.length).toBe(20);
    const fehlen: string[] = [];
    for (const id of ids) {
      const rollen = resolveSlotRolesForDiscipline(id, null, 12, "alt");
      expect(rollen.length).toBeGreaterThan(0);
      for (const r of rollen) if (!SCHON_DEUTSCH.includes(r.label) && !hatDeutschenRollenNamen(r.label)) fehlen.push(`${id}: ${r.label}`);
      const namen = rollen.map((r) => rollenName(r.label));
      expect(new Set(namen).size, id).toBe(namen.length);
    }
    expect(fehlen).toEqual([]);
  });
});
