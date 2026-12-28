import { describe, expect, it } from "vitest";
import { merkeOhneGegenueber } from "@/lib/schatten/schatten-kern";
import { zahleAuslandRueckfluss } from "@/lib/schatten/schatten-spielstand";
import { berechneGeldRest } from "@/lib/sponsors/geld-rest-modell";

const stand = (format: "alt" | "neu") =>
  ({
    season: { id: "season-2", matchdayIds: [] },
    seasonState: { seasonId: "season-2", matchdayResults: [], geldLuecken: { seasonId: "season-2", wechsel: [{ ab: null, format }] } },
    schattenWelt: {
      version: 1,
      teams: [
        { id: "AUR-1-01", k: "AUR", liga: 1, kasse: 100, spieler: [], ohneGegenueber: 30 },
        { id: "VES-2-01", k: "VES", liga: 2, kasse: 50, spieler: [], ohneGegenueber: 10 },
      ],
      verlauf: [],
    },
  }) as never;

const kasse = (gs: ReturnType<typeof zahleAuslandRueckfluss>) => gs.schattenWelt!.teams.reduce((a, t) => a + t.kasse, 0);

describe("geld-luecken: Ausland bekommt Handgeld und Abfindungen zurueck", () => {
  it("zaehlt je Klub mit", () => {
    const team = { id: "x", k: "AUR", liga: 1, kasse: 0, spieler: [] } as never as Parameters<typeof merkeOhneGegenueber>[0];
    merkeOhneGegenueber(team, 5);
    merkeOhneGegenueber(team, -2);
    expect(team.ohneGegenueber).toBe(3);
  });

  it("neu: die ganze Summe fliesst zurueck, der Zaehler ist leer, ein zweiter Aufruf aendert nichts", () => {
    const nach = zahleAuslandRueckfluss(stand("neu"));
    expect(kasse(nach)).toBeCloseTo(190, 0);
    expect(nach.schattenWelt!.teams.every((t) => t.ohneGegenueber === undefined)).toBe(true);
    expect(zahleAuslandRueckfluss(nach)).toBe(nach);
  });

  it("alt: nichts fliesst, der Zaehler wird trotzdem geleert", () => {
    const nach = zahleAuslandRueckfluss(stand("alt"));
    expect(kasse(nach)).toBe(150);
    expect(nach.schattenWelt!.teams.every((t) => t.ohneGegenueber === undefined)).toBe(true);
  });
});

describe("geld-luecken: Vorstandsziele-Ausgleich im Soll", () => {
  const liga = { klubs: 20, kosten: 500, kassen: 400, planEigen: 100, tvAlt: 200, festAlt: 100 };
  const rechne = (vorstandAusgleich?: number) => berechneGeldRest({ faktor: 1, liga: { 1: liga, 2: liga }, vorstandAusgleich });

  it("weniger gezahlt als geplant hebt das Soll, mehr senkt es, ohne Angabe wie bisher", () => {
    const summe = (e: ReturnType<typeof rechne>) => e.sollJeLiga[1] + e.sollJeLiga[2];
    expect(summe(rechne(179))).toBeCloseTo(summe(rechne()) + 179, 0);
    expect(summe(rechne(-50))).toBeCloseTo(summe(rechne()) - 50, 0);
    expect(rechne(0)).toEqual(rechne());
  });
});
