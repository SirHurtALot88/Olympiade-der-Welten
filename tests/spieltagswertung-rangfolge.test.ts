import { describe, expect, it } from "vitest";

import {
  baueWertungsZeilen,
  gruppiereNachLiga,
  sortiereWertungsZeilen,
  type WertungsEingabe,
} from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import { tabellenDifferenzDuell } from "@/lib/resolve/tabellen-differenz-skala";

/**
 * Rangfolge der Spieltagswertung (Chris, 07.12.): „punkte -> diff -> mehr offensive“, zuletzt der Name -- mit der
 * TABELLEN-DIFFERENZ (gebuchtes `verhaeltnis`) statt der rohen Differenz, Offensive = eigenes 0-10-Ergebnis (E1).
 *
 * Daten: Spieltag 1 des Live-Spielstands (07.12.), Football im Goal-Line-Stand (k=4), Basketball im Dreier-Shootout (k=3):
 * [Team-Id, Name, Football-Seitenstand, Basketball-Seitenstand, Football-E1, Basketball-E1]. Das `verhaeltnis` rechnet der
 * Test mit derselben Abbildung, die die Buchung unter der Regel "neu" nimmt.
 */
type Roh = [string, string, [number, number], [number, number], [number, number], [number, number]];
const SPIELTAG_1: Roh[] = [
  ["V-V", "Vigorous Vikings", [5,1], [85,92], [9,2], [5,6]],
  ["T-G", "The Giants", [1,5], [92,85], [2,9], [6,5]],
  ["D-L", "Dire Legion", [4,3], [117,84], [3,2], [7,5]],
  ["S-C", "Stronghold Crusaders", [3,1], [96,152], [7,5], [6,9]],
  ["M-S", "Mortal Sin", [1,3], [152,96], [5,7], [9,6]],
  ["D-P", "Death Peaches", [5,3], [125,103], [3,1], [9,8]],
  ["C-C", "Cash Creators", [5,2], [76,92], [5,1], [5,6]],
  ["B-B", "Blazing Beasts", [0,1], [63,78], [5,6], [3,4]],
  ["A-A", "Armageddon Aftermath", [3,5], [103,125], [1,3], [8,9]],
  ["T-C", "The Chantry", [2,3], [129,80], [2,3], [7,5]],
  ["U-A", "Undercover Agents", [3,2], [80,129], [3,2], [5,7]],
  ["L-K", "Lost Kingdom", [1,0], [78,63], [6,5], [4,3]],
  ["R-R", "Riptide Rivers", [3,4], [84,117], [2,3], [5,7]],
  ["V-W", "Vigilante Wranglers", [2,5], [92,76], [1,5], [6,5]],
  ["R-C", "Royal Court", [5,2], [131,92], [4,0], [9,7]],
  ["P-C", "Pirate Crew", [2,5], [92,131], [0,4], [7,9]],
  ["L-R", "Last Ride", [1,3], [114,69], [6,8], [7,5]],
  ["W-W", "Wicked Wizards", [5,1], [112,157], [10,3], [8,10]],
  ["W-L", "Wrecking Legionnaires", [3,1], [69,114], [8,6], [5,7]],
  ["Z-H", "Zero Heroes", [5,1], [143,179], [8,1], [8,10]],
  ["P-S", "Project Suicide", [5,1], [134,154], [10,3], [9,10]],
  ["C-S", "Cold Steel", [5,2], [86,91], [7,3], [5,6]],
  ["M-M", "Mayhem Mavericks", [1,5], [157,112], [3,10], [10,8]],
  ["G-G", "Golden Gladiators", [2,3], [111,107], [4,5], [8,7]],
  ["H-R", "Hell Raisers", [3,2], [115,114], [4,3], [9,8]],
  ["R-L", "Raging Lunatics", [1,5], [154,134], [3,10], [10,9]],
  ["S-S", "Silver Soldiers", [3,4], [114,102], [3,4], [8,7]],
  ["N-N", "Nunchuck Ninjas", [3,2], [107,111], [5,4], [7,8]],
  ["B-P", "Black Panthers", [1,5], [179,143], [1,8], [10,8]],
  ["N-W", "Natures Wrath", [4,3], [102,114], [4,3], [7,8]],
  ["V-D", "Vicious & Delicious", [2,3], [114,115], [3,4], [8,9]],
  ["T-T", "Terrible Teachers", [2,5], [91,86], [3,7], [6,5]],
];

const ausgang = (s: [number, number]) => (s[0] > s[1] ? "win" : s[0] < s[1] ? "loss" : "draw") as "win" | "loss" | "draw";
const td = (disciplineId: string, variante: "goalline" | "dreier", k: number, s: [number, number]) =>
  tabellenDifferenzDuell({ disciplineId, playerCount: k, variante, outcome: ausgang(s), marge: Math.abs(s[0] - s[1]) })!;
const punkte = (s: [number, number]) => (s[0] > s[1] ? 2 : s[0] === s[1] ? 1 : 0);

function eingabe(mitBasketball: boolean): WertungsEingabe {
  return {
    teamResults: SPIELTAG_1.map(([id, , fb, bb, fbE1, bbE1]) => ({
      teamId: id,
      d1DisciplineId: "football",
      d1Points: punkte(fb),
      d2DisciplineId: "basketball",
      d2Points: punkte(bb),
      totalPoints: punkte(fb) + punkte(bb),
      d1Ergebnis: { art: "duell" as const, eigen: fb[0], gegner: fb[1], gegnerTeamId: null, skala: fbE1, verhaeltnis: td("football", "goalline", 4, fb) },
      d2Ergebnis: { art: "duell" as const, eigen: bb[0], gegner: bb[1], gegnerTeamId: null, skala: bbE1, verhaeltnis: td("basketball", "dreier", 3, bb) },
    })),
    standings: SPIELTAG_1.map(([teamId]) => ({
      teamId,
      currentRank: null,
      projectedRank: null,
      currentPoints: 0,
      projectedPoints: null,
      pointsDelta: null,
    })),
    d1: { disciplineId: "football", displayName: "Football" },
    d2: { disciplineId: "basketball", displayName: "Basketball" },
    d1Revealed: true,
    d2Revealed: mitBasketball,
    teamMetaById: new Map(SPIELTAG_1.map(([id, name]) => [id, { name, code: id, logoUrl: null }])),
    ownTeamId: null,
  };
}

describe("Spieltagswertung: Rangfolge Punkte, Tabellen-Differenz, Offensive, Name", () => {
  it("nach Football: die 5:1-Sieger (Vikings, +4 roh) stehen oben, nicht unten bei den Siegern", () => {
    const zeilen = baueWertungsZeilen(eingabe(false));
    const oben = zeilen.slice(0, 4).map((z) => z.teamId);
    expect(new Set(oben)).toEqual(new Set(["V-V", "W-W", "Z-H", "P-S"]));
    // Gleiche Tabellen-Differenz: die hoehere Offensive (eigenes 0-10-Ergebnis) zuerst, dann der Name.
    expect(oben).toEqual(["P-S", "W-W", "V-V", "Z-H"]);
    // Die knappen 1-Tor-Siege stehen am Ende der Sieger.
    const sieger = zeilen.filter((z) => z.gesamt === 2).map((z) => z.teamId);
    expect(sieger.slice(-5).every((id) => ["D-L", "U-A", "L-K", "H-R", "N-N", "N-W"].includes(id))).toBe(true);
  });

  it("Gezeigt = sortiert: die Differenz der Zeile ist die Summe der gebuchten Tabellen-Differenzen", () => {
    const zeilen = baueWertungsZeilen(eingabe(true));
    for (const z of zeilen) {
      const summe = Math.round(((z.d1.tabellenDifferenz ?? 0) + (z.d2.tabellenDifferenz ?? 0)) * 10) / 10;
      expect(z.diff).toBe(summe);
    }
  });

  it("nach beiden Disziplinen: Punkte zuerst, dann Tabellen-Differenz absteigend, dann Offensive", () => {
    const zeilen = baueWertungsZeilen(eingabe(true));
    for (let i = 1; i < zeilen.length; i += 1) {
      const a = zeilen[i - 1]!;
      const b = zeilen[i]!;
      expect(a.gesamt).toBeGreaterThanOrEqual(b.gesamt);
      if (a.gesamt === b.gesamt) {
        expect(a.diff).toBeGreaterThanOrEqual(b.diff);
        if (a.diff === b.diff) expect(a.offensive).toBeGreaterThanOrEqual(b.offensive);
      }
    }
    // Basketball wird nicht roh addiert: ein Dreier-Sieg mit +56 zaehlt nicht 14-mal so viel wie ein Goal-Line-Sieg mit +4.
    const ms = zeilen.find((z) => z.teamId === "M-S")!;
    const vv = zeilen.find((z) => z.teamId === "V-V")!;
    expect(Math.abs(ms.d2.tabellenDifferenz!)).toBeLessThanOrEqual(10);
    expect(Math.abs(ms.d2.tabellenDifferenz! / vv.d1.tabellenDifferenz!)).toBeLessThan(5);
  });

  it("Rang `#`: gleiche Punkte, Tabellen-Differenz und Offensive teilen den Rang; sonst folgt er der Reihenfolge", () => {
    const zeilen = baueWertungsZeilen(eingabe(true));
    for (let i = 1; i < zeilen.length; i += 1) {
      expect(zeilen[i]!.tagesRang ?? 0).toBeGreaterThanOrEqual(zeilen[i - 1]!.tagesRang ?? 0);
    }
    expect(zeilen[0]!.tagesRang).toBe(1);
  });

  it("andere Spalte anklicken sortiert nach ihr; Name sortiert alphabetisch", () => {
    const zeilen = baueWertungsZeilen(eingabe(true));
    const umgekehrt = sortiereWertungsZeilen(zeilen, "ges", true);
    expect(umgekehrt[0]!.gesamt).toBe(0);
    expect(sortiereWertungsZeilen(zeilen, "name")[0]!.name).toBe("Armageddon Aftermath");
  });

  it("Ligabloecke nutzen dieselbe Reihenfolge", () => {
    const zeilen = baueWertungsZeilen(eingabe(true));
    const bloecke = gruppiereNachLiga(zeilen, null);
    expect(bloecke[0]!.zeilen.map((z) => z.teamId)).toEqual(zeilen.map((z) => z.teamId));
  });
});
