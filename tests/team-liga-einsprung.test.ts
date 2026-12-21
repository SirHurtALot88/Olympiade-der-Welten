import { describe, expect, it } from "vitest";

import { leseTeamLigaEinsprung, merkeTeamLigaEinsprung } from "@/lib/foundation/team-liga-einsprung";

describe("Einsprung Kopfkachel → Alle Teams", () => {
  it("merkt Schlüssel und Richtung kurz und lässt sie beim Lesen stehen", () => {
    merkeTeamLigaEinsprung({ key: "gehalt", richtung: "auf" }, 1000);
    expect(leseTeamLigaEinsprung(2000)).toEqual({ key: "gehalt", richtung: "auf" });
    expect(leseTeamLigaEinsprung(2500)).toEqual({ key: "gehalt", richtung: "auf" });
  });
  it("verfällt nach wenigen Sekunden", () => {
    merkeTeamLigaEinsprung({ key: "kaderwert", richtung: "ab" }, 1000);
    expect(leseTeamLigaEinsprung(1000 + 5000)).toBeNull();
  });
});
