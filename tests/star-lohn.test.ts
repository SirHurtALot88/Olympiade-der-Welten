import { describe, expect, it } from "vitest";
import { lohnKlassenNachziehen, lohnNiveauStart, lohnNiveauVon } from "@/lib/contracts/gehaltskurve";
import { bewerteLaufzeit } from "@/lib/contracts/laufzeit-forderung";

const stempel = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] };

describe("star-lohn", () => {
  it("ein abgesacktes Lohnbuch aus der alten Rechnung zaehlt nicht mehr", () => {
    const buch = { saison: "season-1", niveau: [1.17, 1.24, 0.92, 0.68] };
    const gs = { seasonState: { seasonId: "season-2", starLohn: stempel, lohnNiveau: buch } } as never;
    expect(lohnNiveauVon(gs)).toEqual(lohnNiveauStart());
    const neu = { seasonState: { seasonId: "season-2", starLohn: stempel, lohnNiveau: { ...buch, starLohn: true } } } as never;
    expect(lohnNiveauVon(neu)).toEqual(buch.niveau);
    const alt = { seasonState: { seasonId: "season-2", lohnNiveau: buch } } as never;
    expect(lohnNiveauVon(alt)).toEqual(buch.niveau);
  });

  it("ohne Druck bleibt die Topklasse an der Startkurve", () => {
    let niveau = lohnNiveauStart();
    for (let saison = 0; saison < 10; saison++) niveau = lohnKlassenNachziehen(niveau, [0, 0, 0, 0], [500, 500, 500, 500], lohnNiveauStart());
    lohnNiveauStart().forEach((start, k) => expect(niveau[k]).toBeCloseTo(start, 2));
  });

  it("ein selbstbewusstes Talent unterschreibt nie ueber seine Grenze", () => {
    const fenster = { mindest: 1, wunsch: 2, hoechst: 2, nieUeber: 3, alter: 21, persoenlichkeit: null } as never;
    expect(bewerteLaufzeit(fenster, 3).abgelehnt).toBe(false);
    expect(bewerteLaufzeit(fenster, 4).abgelehnt).toBe(true);
    expect(bewerteLaufzeit(fenster, 1).abgelehnt).toBe(false);
  });
});
