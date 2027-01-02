import { describe, expect, it } from "vitest";

import { fazit, saetzeFuer, schlagzeile, wichtigeErgebnisse, type KurzTeam } from "@/lib/foundation/discipline-stage/spieltag-kurz";

/**
 * Spieltagswertung (22.12.): eine Seite nach beiden Disziplinen. Gezeigt = gebucht — Zahlen aus den Zeilen der Wertung; die
 * Sätze nennen nur, was diese Zahlen hergeben.
 */

const team = (teamId: string, rang: number | null, vor: number | null, punkte: number, heute: number): KurzTeam => ({
  teamId,
  name: `Team ${teamId.toUpperCase()}`,
  rang,
  vor,
  punkte,
  vorPunkte: punkte - heute,
  heute,
  d: [
    { eigen: null, gegen: null, ausgang: null, platz: null, abstand: null, abstandText: null },
    { eigen: null, gegen: null, ausgang: null, platz: null, abstand: null, abstandText: null },
  ],
});

describe("Spieltag in Worten", () => {
  it("fasst den eigenen Spieltag nach Ausgängen zusammen", () => {
    const t = team("a", 3, 4, 10, 2);
    t.d[0].ausgang = "s";
    t.d[1].ausgang = "n";
    expect(fazit(t)).toMatch(/Sieg/);
  });

  it("nennt Spitze und Platz aus den gebuchten Zahlen", () => {
    const liga = [team("a", 1, 2, 12, 4), team("b", 2, 1, 10, 0)];
    expect(schlagzeile(liga, 4)).toContain("Team A");
    const saetze = saetzeFuer(
      liga[1]!,
      liga,
      [
        { name: "Basketball", slots: 5, siegPunkte: 3 },
        { name: "Schach", slots: 2, siegPunkte: 2 },
      ],
      { abstiegVon: null, aufstiegBis: null, playoff: null },
    );
    expect(saetze.length).toBeGreaterThan(0);
    expect(saetze.join(" ")).toContain("2");
  });

  it("findet ohne Paarungen keine wichtigen Ergebnisse", () => {
    expect(
      wichtigeErgebnisse(
        [],
        [
          { name: "A", slots: 2, siegPunkte: 2 },
          { name: "B", slots: 2, siegPunkte: 2 },
        ],
      ),
    ).toEqual([]);
  });
});
