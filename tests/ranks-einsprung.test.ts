/**
 * Einsprung von der Team-Kopfkachel „Kaderstärke“ in die Spieler-Ranks (Chris 18.12.): der Wunsch gilt kurz, wird beim Lesen
 * nicht gelöscht (Strict Mode ruft Initialisierer doppelt auf) und verfällt dann.
 */
import { describe, expect, it } from "vitest";

import { leseRanksEinsprung, merkeRanksEinsprung } from "@/lib/foundation/ranks-einsprung";

describe("Ranks-Einsprung", () => {
  it("liefert den Wunsch mehrfach, solange er frisch ist, und danach nichts mehr", () => {
    merkeRanksEinsprung({ sicht: "spieler" }, 1000);
    expect(leseRanksEinsprung(1500)).toEqual({ sicht: "spieler" });
    expect(leseRanksEinsprung(2500)).toEqual({ sicht: "spieler" });
    expect(leseRanksEinsprung(1000 + 10_000)).toBeNull();
  });
});
