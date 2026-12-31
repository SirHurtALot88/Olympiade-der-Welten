import { describe, expect, it } from "vitest";

import { medaillenSummen, type LeadersModell } from "@/lib/foundation/leaders-modern";

describe("Klubwechsel in der Saison: PP bleiben beim Klub, für den sie geholt wurden", () => {
  it("die PP-Summe der Medaillentabelle folgt der Buchung, nicht dem heutigen Kader", () => {
    const modell = {
      einsaetze: [],
      spieler: [{ id: "p1", teamId: "neu" }],
      buchungen: [
        { spieltag: 1, playerId: "p1", teamId: "alt", disziplinId: "d1", pp: 4, platz: 1, mvp: false },
        { spieltag: 2, playerId: "p1", teamId: "neu", disziplinId: "d1", pp: 1, platz: 9, mvp: false },
        { spieltag: 2, playerId: "weg", teamId: "alt", disziplinId: "d1", pp: 2, platz: 5, mvp: false },
      ],
    } as unknown as LeadersModell;
    const { pp } = medaillenSummen(modell, "d1");
    expect(pp.get("alt")).toBe(6);
    expect(pp.get("neu")).toBe(1);
  });
});
