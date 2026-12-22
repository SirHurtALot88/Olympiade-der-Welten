import { describe, expect, it } from "vitest";

import { playoffDisziplinenFuerDuell, serienStand } from "@/lib/season/playoff-serie";

const s = (...sieger: Array<string | null>) => serienStand("A", "B", sieger.map((siegerTeamId) => ({ siegerTeamId })));

describe("Playoff-Serie", () => {
  it("zwei Siege entscheiden, das dritte Spiel entfällt", () => {
    expect(s("B", "B")).toMatchObject({ siegerTeamId: "B", siegeLiga2: 2, naechstesSpiel: null });
    expect(s("A", "B")).toMatchObject({ siegerTeamId: null, naechstesSpiel: 2 });
    expect(s("B", "B", "A")).toMatchObject({ siegeLiga1: 0, siegeLiga2: 2 });
  });

  it("Unentschieden zählt für keinen; Gleichstand nach drei Spielen gewinnt Liga 1", () => {
    expect(s("B", null)).toMatchObject({ siegerTeamId: null, naechstesSpiel: 2 });
    expect(s("B", null, null)).toMatchObject({ siegerTeamId: "B", unentschieden: 2 });
    expect(s("A", "B", null)).toMatchObject({ siegerTeamId: "A", siegeLiga1: 1, siegeLiga2: 1 });
    expect(s(null, null, null)).toMatchObject({ siegerTeamId: "A" });
  });

  it("je Duell drei eigene Disziplinen, ohne Wiederholung und gleich bei gleicher Saison", () => {
    const erstes = playoffDisziplinenFuerDuell("season-3", 0);
    const zweites = playoffDisziplinenFuerDuell("season-3", 1);
    expect(new Set([...erstes, ...zweites]).size).toBe(6);
    expect(playoffDisziplinenFuerDuell("season-3", 1)).toEqual(zweites);
  });
});
