import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { mitVerletzungsstandVorGebuchtemSpieltag } from "@/lib/fatigue/fatigue-injury-service";

/**
 * Spieltag 9 (18.12.): Galactus (KI-Team P-S) war am Spieltag 9 gesperrt, der abschliessende Commit stellte ihn auf "recovering". Der Rueckblick
 * (Vorschau, Bereitschaft) zaehlte ihn danach als verfuegbar: 10 von 11 aufgestellt = "incomplete_lineups", obwohl 10 von 10 Spielfaehigen standen.
 */
const eintrag = { playerId: "p1", teamId: "t1", fatigue: 25, injuryStatus: "recovering", injuryUntilMatchday: "matchday-9", injuredAtMatchdayId: "matchday-8" };
const stand = (seiten: string[]) =>
  ({
    seasonState: {
      playerAvailabilityState: [eintrag],
      matchdayResults: seiten.length ? [{ id: "r9", matchdayId: "matchday-9", status: "applied" }] : [],
      disciplineResults: seiten.map((s) => ({ matchdayResultId: "r9", disciplineSide: s })),
    },
  }) as unknown as GameState;

describe("Verletzungsstand eines gebuchten Spieltags", () => {
  it("komplett gebucht: die bis dahin laufende Sperre zaehlt wieder als Sperre", () => {
    const g = mitVerletzungsstandVorGebuchtemSpieltag(stand(["d1", "d2"]), "matchday-9");
    expect(g.seasonState.playerAvailabilityState?.[0].injuryStatus).toBe("injured");
  });
  it("offen oder nur D1 gebucht: unveraendert", () => {
    for (const seiten of [[], ["d1"]]) {
      const g0 = stand(seiten);
      expect(mitVerletzungsstandVorGebuchtemSpieltag(g0, "matchday-9")).toBe(g0);
    }
  });
  it("anderer Spieltag: unveraendert", () => {
    const g0 = stand(["d1", "d2"]);
    expect(mitVerletzungsstandVorGebuchtemSpieltag(g0, "matchday-10")).toBe(g0);
  });
});
