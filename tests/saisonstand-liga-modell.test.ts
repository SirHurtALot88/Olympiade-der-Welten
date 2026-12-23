/**
 * Saisonstand-Neubau 22.12.: „±“ zählt den Platz IN DER LIGA, und das Verhältnis je Bereich kennt alle Disziplinen
 * (die klassische Ansicht baute die Zuordnung aus Schlüsseln statt Katalog-Ids, sechs Disziplinen fehlten).
 */
import { describe, expect, it } from "vitest";

import { SEASON_DISCIPLINE_KEY_TO_CATALOG_ID } from "@/lib/season/season-discipline-area-groups";
import { baueLigaModell } from "@/lib/season/saisonstand-liga-modell";
import { summiereSaisonVerhaeltnisProBereich } from "@/lib/standings/standings-verhaeltnis";

const zeile = (teamId: string, rank: number, points: number) => ({ teamId, teamName: teamId, rank, points, leagueTier: "liga2" as const });
const tag = (cumulativePoints: number, tagespunkte: number) => ({ played: true, tagespunkte, cumulativePoints });

describe("Saisonstand: Lage einer Liga", () => {
  const modell = baueLigaModell({
    zeilen: [zeile("b", 1, 6), zeile("a", 2, 4), zeile("c", 3, 1)],
    mitPlayoff: false,
    verlauf: { spieltage: [{ nummer: 1, played: true }, { nummer: 2, played: true }], byTeamId: { a: [tag(3, 3), tag(4, 1)], b: [tag(1, 1), tag(6, 5)], c: [tag(0, 0), tag(1, 1)] } },
    duelle: null,
    bereichWert: () => null,
    staerke: null,
    spieltage: [{ id: "m1", gespielt: true }, { id: "m2", gespielt: true }, { id: "m3", gespielt: false }],
    fixtures: [{ matchdayId: "m3", homeTeamId: "a", awayTeamId: "c" }],
  });

  it("± zählt die Plätze innerhalb der Liga, nicht den Gesamtrang", () => {
    expect(modell.nachId.get("b")).toMatchObject({ platz: 1, vorPlatz: 2, wechsel: 1, abstand: 0 });
    expect(modell.nachId.get("a")).toMatchObject({ platz: 2, vorPlatz: 1, wechsel: -1, abstand: 2 });
    expect(modell.nachId.get("c")).toMatchObject({ wechsel: 0 });
  });
  it("Restprogramm kommt aus dem Spielplan der noch offenen Spieltage", () => {
    expect(modell.nachId.get("a")?.rest).toEqual([{ st: 3, matchdayId: "m3", gegnerId: "c", heim: true }]);
    expect(modell.nachId.get("b")?.rest).toEqual([]);
  });
});

describe("Verhältnis je Bereich", () => {
  it("jede Disziplin des Katalogs landet in einem Bereich", () => {
    const ids = Object.values(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID);
    const summe = summiereSaisonVerhaeltnisProBereich(
      {
        seasonState: {
          matchdayResults: [{ id: "r1", seasonId: "s1", status: "preview_applied" }],
          disciplineResults: ids.map((disciplineId) => ({ matchdayResultId: "r1", teamId: "a", disciplineId, verhaeltnis: 1 })),
        },
      } as never,
      "s1",
    );
    const bereiche = summe!.get("a")!;
    expect(Object.values(bereiche).reduce((s: number, w) => s + (w ?? 0), 0)).toBe(ids.length);
  });
});
