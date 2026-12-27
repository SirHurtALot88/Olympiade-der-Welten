import { describe, expect, it } from "vitest";

import { waehlePunkte, erzaehleRueckblick } from "@/lib/assistent/rueckblick/rueckblick";
import * as F from "@/lib/assistent/rueckblick/formen";
import { erwartungsBilanz } from "@/lib/season/erwartung-bilanz";
import type { RueckblickPunkt } from "@/lib/assistent/rueckblick/typen";
import type { GameState } from "@/lib/data/olyDataTypes";

const punkt = (bereich: RueckblickPunkt["bereich"], gewicht: number, playerId?: string): RueckblickPunkt => ({
  bereich, gewicht, playerId, marke: bereich, stuecke: [bereich], quelle: "test",
});

const leer = {
  season: { id: "season-1", matchdayIds: ["matchday-1"] },
  players: [], teams: [], disciplines: [], rosters: [], transferHistory: [], seasonState: {},
} as unknown as GameState;

describe("Assistentin erzählt", () => {
  it("nimmt die stärksten aus verschiedenen Bereichen, jede Person einmal, ohne Füller", () => {
    const { punkte, knapp } = waehlePunkte([
      punkt("derby", 90), punkt("derby", 85), punkt("ueber", 80, "a"), punkt("star", 70, "a"),
      punkt("unter", 60, "b"), punkt("kauf", 50, "c"), punkt("disziplin", 24),
    ]);
    expect(punkte.map((p) => [p.bereich, p.gewicht])).toEqual([["derby", 90], ["derby", 85], ["ueber", 80], ["unter", 60], ["kauf", 50]]);
    expect(knapp.map((p) => p.gewicht)).toEqual([70, 24]);
  });

  it("lässt das Unangenehme nicht weg", () => {
    const viele = (["derby", "ueber", "star", "kauf", "glanz", "verlauf", "schluessel"] as const).map((b, i) => punkt(b, 90 - i));
    const { punkte } = waehlePunkte([...viele, { ...punkt("verletzung", 31), kritisch: true }]);
    expect(punkte).toHaveLength(6);
    expect(punkte.some((p) => p.kritisch)).toBe(true);
  });

  it("hat je Punktart mindestens sechs Formen", () => {
    const listen = [...Object.values(F).filter(Array.isArray), ...Object.values(F.BOGEN)] as unknown[][];
    for (const liste of listen) expect(liste.length).toBeGreaterThanOrEqual(6);
  });

  it("eicht die Erwartung je Disziplin am Feld und lässt den Verletzungstag aus", () => {
    const zeile = (playerId: string, matchdayResultId: string, scoreContribution: number) =>
      ({ matchdayResultId, teamId: "T", playerId, disciplineId: "d", scoreContribution, erwartetePp: 2, rankInDiscipline: 1 });
    const aus = erwartungsBilanz(
      [zeile("a", "r1", 1.5), zeile("b", "r1", 0.5), zeile("a", "r2", 0)] as never,
      new Map([["r1", "m1"], ["r2", "m2"]]),
      [{ seasonId: "season-1", matchdayId: "m2", playerId: "a", result: "injured" }] as never,
      "season-1",
    );
    // Feld: 2 PP bei 6 erwarteten, also zählt jede Erwartung nur zu einem Drittel.
    const a = aus.find((z) => z.playerId === "a")!;
    expect(a.erwartet).toBeCloseTo(0.67);
    expect(a.verglichen).toBe(1);
    expect(a.einsaetze).toBe(2);
  });

  it("erzählt eine junge und eine erste Saison ehrlich und kurz", () => {
    expect(erzaehleRueckblick(leer, "T", "saison").punkte).toEqual([]);
    expect(erzaehleRueckblick(leer, "T", "saison").bogen.stuecke.join("")).toContain("noch nichts");
    expect(erzaehleRueckblick(leer, "T", "letzte").bogen.stuecke.join("")).toContain("eure erste");
  });
});
