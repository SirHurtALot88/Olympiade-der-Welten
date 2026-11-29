/**
 * MESS-SCHALTER KADERGROESSE (28.11., lib/foundation/kader-mess-verschiebung.ts): ohne `OLY_MESS_KADER_PLUS` bleibt alles wie heute.
 * Der Schalter ist nur fuer Messlaeufe (docs/design/form-last-kadergroesse-28-11.md Teil B); der Server setzt ihn nicht.
 */
import { describe, expect, it } from "vitest";

import { ROSTER_MAX, ROSTER_MIN } from "@/lib/ai/organic-squad/types";
import { LIGA_DRAFT_MAX_PICKS_JE_TEAM, LIGA_DRAFT_MAX_RUNDEN, LIGA_DRAFT_MIN_KADER } from "@/lib/draft/liga-draft-modell";
import { VORSTAND_PFLICHT_KADER } from "@/lib/finance/vorstand-budgetfreigabe";
import { KADER_MESS_VERSCHIEBUNG, verschiebeIdentitaetsOpt } from "@/lib/foundation/kader-mess-verschiebung";
import { DEFAULT_ROSTER_MAX, FIXED_ROSTER_MIN } from "@/lib/foundation/roster-limits";
import { loadDefaultTeamIdentities } from "@/lib/foundation/team-identity-settings";

describe("Mess-Schalter Kadergroesse", () => {
  it("ohne Variable: heutige Grenzen 8 / 14, Draft 14 Picks und 16 Runden", () => {
    expect(process.env.OLY_MESS_KADER_PLUS ?? "").toBe("");
    expect(KADER_MESS_VERSCHIEBUNG).toBe(0);
    expect([FIXED_ROSTER_MIN, DEFAULT_ROSTER_MAX, ROSTER_MIN, ROSTER_MAX, VORSTAND_PFLICHT_KADER]).toEqual([8, 14, 8, 14, 8]);
    expect([LIGA_DRAFT_MIN_KADER, LIGA_DRAFT_MAX_PICKS_JE_TEAM, LIGA_DRAFT_MAX_RUNDEN]).toEqual([8, 14, 16]);
  });

  it("ohne Variable: Team-Opt der Matrix unveraendert, gleiche Referenz", () => {
    const zeilen = [{ playerOpt: 11, playerMin: 8 }];
    expect(verschiebeIdentitaetsOpt(zeilen)).toBe(zeilen);
    const opts = loadDefaultTeamIdentities().map((i) => i.playerOpt);
    expect(Math.min(...opts)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...opts)).toBeLessThanOrEqual(14);
  });
});
