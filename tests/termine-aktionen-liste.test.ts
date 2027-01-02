import { describe, expect, it } from "vitest";

import { termineUndAktionen } from "@/lib/sponsors/termine-aktionen-liste";

const basis = (extra: Record<string, unknown>) =>
  ({
    season: { id: "season-1", matchdayIds: [] },
    seasonState: { seasonId: "season-1", ...extra },
    teams: [],
    players: [],
    rosters: [],
  }) as never;

describe("Sponsoren: Termine und Aktionen", () => {
  it("ist leer, wenn es nichts gibt", () => {
    expect(termineUndAktionen(basis({}), "L-B")).toEqual([]);
  });

  it("listet Aktionen des eigenen Teams mit Betrag, nach Spieltag", () => {
    const eintrag = (id: string, spieltag: number, teamId: string, betrag: number) => ({
      id,
      katalogNr: "MA-sponsorenabend",
      teamId,
      seasonId: "season-1",
      spieltag,
      titel: "Sponsorenabend",
      antwort: { wirkung: [{ art: "kasse", betrag, an: "x" }] },
    });
    const zeilen = termineUndAktionen(basis({ ereignisBuch: { eintraege: [eintrag("b", 9, "L-B", -1.6), eintrag("a", 5, "L-B", -1.6), eintrag("c", 2, "H-T", -1)] } }), "L-B");
    expect(zeilen.map((z) => [z.spieltag, z.betrag, z.status])).toEqual([
      [5, 1.6, "erledigt"],
      [9, 1.6, "erledigt"],
    ]);
  });
});
