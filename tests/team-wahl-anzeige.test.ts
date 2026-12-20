import { describe, expect, it } from "vitest";

import teams from "@/data/source/teams.json";
import identities from "@/data/source/team-identities.json";
import type { Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { ersterSatz, teamWahlAnzeige } from "@/lib/foundation/team-wahl-anzeige";

describe("Teamwahl-Anzeige (Ausrichtung und Schwerpunkt)", () => {
  it("nimmt den ersten Satz und kuerzt lange Saetze", () => {
    expect(ersterSatz("Bank der Olympiade: hart. Zweiter Satz.")).toBe("Bank der Olympiade: hart.");
    expect(ersterSatz("a".repeat(300), 20)).toHaveLength(20);
  });

  it("liefert fuer jeden der Klubs eine Ausrichtung mit Summe 20 und einen Schwerpunkt", () => {
    for (const t of teams as unknown as Team[]) {
      const a = teamWahlAnzeige(t, identities as unknown as TeamIdentity[]);
      expect(a.ausrichtung, t.teamId).toBeDefined();
      const o = a.ausrichtung!;
      expect(o.pow + o.spe + o.men + o.soc, t.teamId).toBe(20);
      expect(a.schwerpunkt, t.teamId).toBeTruthy();
    }
  });

  it("ohne Identitaet keine erfundene Ausrichtung", () => {
    expect(teamWahlAnzeige(teams[0] as unknown as Team, []).ausrichtung).toBeUndefined();
  });
});
