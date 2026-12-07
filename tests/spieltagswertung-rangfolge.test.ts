import { describe, expect, it } from "vitest";

import {
  baueWertungsZeilen,
  gruppiereNachLiga,
  sortiereWertungsZeilen,
  type WertungsEingabe,
} from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";

/**
 * Rangfolge der Spieltagswertung (Chris, 07.12.): „punkte -> diff -> mehr offensive“, zuletzt der Name.
 * Beispiel: Football nach Disziplin 1 des echten Spielstands.
 */
type Spiel = { name: string; eigen: number; gegner: number; punkte: number };

const SPIELE: Spiel[] = [
  { name: "Cash Creators", eigen: 5, gegner: 2, punkte: 2 },
  { name: "Death Peaches", eigen: 5, gegner: 3, punkte: 2 },
  { name: "Dire Legion", eigen: 4, gegner: 3, punkte: 2 },
  { name: "Lost Kingdom", eigen: 1, gegner: 0, punkte: 2 },
  { name: "Royal Court", eigen: 5, gegner: 2, punkte: 2 },
  { name: "Stronghold Crusaders", eigen: 3, gegner: 1, punkte: 2 },
  { name: "Undercover Agents", eigen: 3, gegner: 2, punkte: 2 },
  { name: "Vigorous Vikings", eigen: 5, gegner: 1, punkte: 2 },
  { name: "Arena Wolves", eigen: 0, gegner: 1, punkte: 0 },
  { name: "Zeta Zeppelins", eigen: 2, gegner: 5, punkte: 0 },
  { name: "Beta Bears", eigen: 3, gegner: 5, punkte: 0 },
  { name: "Gamma Gators", eigen: 3, gegner: 5, punkte: 0 },
];

function eingabe(spiele: Spiel[]): WertungsEingabe {
  const ids = spiele.map((_, i) => `t${i}`);
  return {
    teamResults: spiele.map((s, i) => ({
      teamId: ids[i],
      d1DisciplineId: "football",
      d1Points: s.punkte,
      d2DisciplineId: null,
      d2Points: null,
      totalPoints: s.punkte,
      d1Ergebnis: { art: "duell" as const, eigen: s.eigen, gegner: s.gegner, gegnerTeamId: null },
    })),
    standings: ids.map((teamId) => ({
      teamId,
      currentRank: null,
      projectedRank: null,
      currentPoints: 0,
      projectedPoints: null,
    })) as WertungsEingabe["standings"],
    d1: { disciplineId: "football", displayName: "Football" } as WertungsEingabe["d1"],
    d2: null,
    d1Revealed: true,
    d2Revealed: false,
    teamMetaById: new Map(spiele.map((s, i) => [ids[i], { name: s.name, code: s.name.slice(0, 3), logoUrl: null }])) as WertungsEingabe["teamMetaById"],
    ownTeamId: null,
  };
}

describe("Spieltagswertung: Rangfolge Punkte, Differenz, Offensive, Name", () => {
  const zeilen = baueWertungsZeilen(eingabe(SPIELE));
  const namen = zeilen.map((z) => z.name);

  it("Sieger: Vikings (+4) zuerst, dann +3 nach Offensive und Name, dann +2, +1", () => {
    expect(namen.slice(0, 8)).toEqual([
      "Vigorous Vikings",
      "Cash Creators",
      "Royal Court",
      "Death Peaches",
      "Stronghold Crusaders",
      "Dire Legion",
      "Undercover Agents",
      "Lost Kingdom",
    ]);
  });

  it("Verlierer analog: kleinerer Rückstand zuerst, bei gleicher Differenz die höhere Offensive, dann der Name", () => {
    expect(namen.slice(8)).toEqual(["Arena Wolves", "Beta Bears", "Gamma Gators", "Zeta Zeppelins"]);
  });

  it("Differenz und Offensive sind die Summe der gewerteten Disziplinen", () => {
    const vikings = zeilen.find((z) => z.name === "Vigorous Vikings");
    expect(vikings?.diff).toBe(4);
    expect(vikings?.offensive).toBe(5);
  });

  it("Rang `#`: gleiche Punkte, Differenz und Offensive teilen den Rang; sonst folgt er der Reihenfolge", () => {
    const rang = (n: string) => zeilen.find((z) => z.name === n)?.tagesRang;
    expect(rang("Vigorous Vikings")).toBe(1);
    expect(rang("Cash Creators")).toBe(2);
    expect(rang("Royal Court")).toBe(2);
    expect(rang("Death Peaches")).toBe(4);
    expect(rang("Stronghold Crusaders")).toBe(5);
    expect(rang("Beta Bears")).toBe(10);
    expect(rang("Gamma Gators")).toBe(10);
    for (let i = 1; i < zeilen.length; i += 1) {
      expect(zeilen[i].tagesRang ?? 0).toBeGreaterThanOrEqual(zeilen[i - 1].tagesRang ?? 0);
    }
  });

  it("andere Spalte anklicken sortiert nach ihr, Gleichstand weiter nach Gesamt, Differenz, Offensive", () => {
    const nachPunkten = sortiereWertungsZeilen(zeilen, "pkt").map((z) => z.name);
    expect(nachPunkten[0]).toBe("Vigorous Vikings");
    const umgekehrt = sortiereWertungsZeilen(zeilen, "ges", true).map((z) => z.name);
    expect(umgekehrt[0]).toBe("Zeta Zeppelins");
    expect(sortiereWertungsZeilen(zeilen, "name")[0].name).toBe("Arena Wolves");
  });

  it("Ligablöcke nutzen dieselbe Reihenfolge", () => {
    const bloecke = gruppiereNachLiga(zeilen, null);
    expect(bloecke[0].zeilen.map((z) => z.name).slice(0, 3)).toEqual(["Vigorous Vikings", "Cash Creators", "Royal Court"]);
  });
});
