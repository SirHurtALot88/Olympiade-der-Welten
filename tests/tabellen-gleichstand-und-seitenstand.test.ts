import { describe, expect, it } from "vitest";

import { resolveTagesraenge, type WertungsZeile } from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import {
  resolveProjectedRankWithTiePolicy,
  vergebeTabellenraenge,
  vergleicheTabellenKennzahlen,
} from "@/lib/standings/standings-tiebreaker-policy";
import { summiereSaisonSeitenstand, summiereSaisonVerhaeltnis } from "@/lib/standings/standings-verhaeltnis";

/**
 * FEHLERKLASSE 7 / F5 (19.12., Chris): Gleichstand und Diff in den Tabellen.
 *  - Reihenfolge: Punkte, dann Diff, dann mehr erzielte Punkte, erst dann geteilter Platz.
 *  - Die Diff im Saisonstand ist die Summe der Disziplin-Ergebnisse (11:10 = +1), und die Summe 11:10 ist sichtbar
 *    (`summiereSaisonSeitenstand`), mit `fuer - gegen = verhaeltnis` fuer jede vollstaendige Zeile.
 */

function tag(teamId: string, gesamt: number, diff: number | null, erzielt: number | null) {
  return { teamId, gesamt, diff, erzielt } as Pick<WertungsZeile, "teamId" | "gesamt" | "diff" | "erzielt">;
}

describe("Tabellen-Kette: Punkte, Diff, erzielte Punkte, dann geteilter Platz", () => {
  it("Spieltagswertung: gleiche Punkte werden durch Diff und erzielte Punkte getrennt (Chris' Bild: 5,0 mit +10/+4/+4)", () => {
    const raenge = resolveTagesraenge([
      tag("LR", 5, 10, 14),
      tag("NW", 5, 4, 15),
      tag("RL", 5, 4, 15),
      tag("A", 3, 1, 14),
      tag("B", 3, 1, 11),
      tag("C", 3, -1, 8),
    ]);
    expect(raenge.get("LR")).toBe(1);
    // NW und RL sind in allen drei Kennzahlen gleich: erst dann wird der Platz geteilt.
    expect(raenge.get("NW")).toBe(2);
    expect(raenge.get("RL")).toBe(2);
    expect(raenge.get("A")).toBe(4);
    expect(raenge.get("B")).toBe(5);
    expect(raenge.get("C")).toBe(6);
  });

  it("bei gleicher Diff entscheidet, wer mehr erzielt hat (9:5 vor 5:1)", () => {
    const a = { punkte: 3, diff: 4, erzielt: 9 };
    const b = { punkte: 3, diff: 4, erzielt: 5 };
    expect(vergleicheTabellenKennzahlen(a, b)).toBeLessThan(0);
    expect(vergleicheTabellenKennzahlen(b, a)).toBeGreaterThan(0);
    expect(vergebeTabellenraenge([a, b], (x) => x)).toEqual([1, 2]);
  });

  it("ohne Diff und erzielt (Manager-Save) bleibt nur die Punktzahl massgeblich", () => {
    expect(vergleicheTabellenKennzahlen({ punkte: 3 }, { punkte: 3 })).toBe(0);
    expect(vergleicheTabellenKennzahlen({ punkte: 4 }, { punkte: 3 })).toBeLessThan(0);
  });

  it("Saisonrang: bei gleichen Punkten und gleicher Diff trennt die erzielte Summe", () => {
    const item = (teamId: string, verhaeltnis: number, erzielt: number | null) => ({
      teamId,
      teamName: teamId,
      totalScore: null,
      projectedPoints: 3,
      currentRank: null,
      currentPoints: 3,
      matchdayRank: null,
      cash: null,
      verhaeltnis,
      erzielt,
    });
    const raenge = resolveProjectedRankWithTiePolicy([item("A", 4, 9), item("B", 4, 5)]);
    expect(raenge.get("A")).toBe(1);
    expect(raenge.get("B")).toBe(2);
  });
});

type Zeile = Record<string, unknown>;

function zustand(zeilen: Zeile[]) {
  return {
    seasonState: {
      matchdayResults: [
        { id: "md1", seasonId: "S1", status: "preview_applied" },
        { id: "md2", seasonId: "S1", status: "preview_applied" },
      ],
      disciplineResults: zeilen,
    },
  } as never;
}

describe("Saison-Seitenstand: Diff ist die Summe der Disziplin-Ergebnisse", () => {
  // Chris' Beispiel Well Done: erste Disziplin 2:5 verloren, zweite 9:5 gewonnen => 11:10, Diff +1.
  const duell = (teamId: string, mdId: string, eigen: number, gegner: number): Zeile => ({
    teamId,
    matchdayResultId: mdId,
    verhaeltnis: eigen - gegner,
    ergebnisNormiert: [eigen, gegner],
  });

  it("zeigt 11:10 und die Diff +1 aus denselben Zeilen", () => {
    const gs = zustand([duell("W-D", "md1", 2, 5), duell("W-D", "md1", 9, 5)]);
    const stand = summiereSaisonSeitenstand(gs, "S1")!.get("W-D")!;
    expect(stand).toEqual({ fuer: 11, gegen: 10, vollstaendig: true });
    expect(summiereSaisonVerhaeltnis(gs, "S1")!.get("W-D")).toBe(1);
    expect(stand.fuer - stand.gegen).toBe(summiereSaisonVerhaeltnis(gs, "S1")!.get("W-D"));
  });

  it("Konsistenz ueber mehrere Spieltage, Duell und Vierergruppe: fuer - gegen = Diff", () => {
    const gs = zustand([
      duell("T", "md1", 5, 2),
      duell("T", "md2", 0, 2),
      { teamId: "T", matchdayResultId: "md2", verhaeltnis: 3, miniDmPod: { wert: 7 } },
    ]);
    const stand = summiereSaisonSeitenstand(gs, "S1")!.get("T")!;
    expect(stand.vollstaendig).toBe(true);
    expect(stand.fuer - stand.gegen).toBe(summiereSaisonVerhaeltnis(gs, "S1")!.get("T"));
    expect(stand.fuer).toBe(12);
  });

  it("eine Zeile ohne gespeicherte Seitenstaende macht das Team unvollstaendig (keine erfundene Summe)", () => {
    const gs = zustand([duell("T", "md1", 5, 2), { teamId: "T", matchdayResultId: "md1", verhaeltnis: 2 }]);
    expect(summiereSaisonSeitenstand(gs, "S1")!.get("T")!.vollstaendig).toBe(false);
  });

  it("ohne Verhaeltnis-Zeilen (Manager-Save) gibt es keinen Seitenstand", () => {
    expect(summiereSaisonSeitenstand(zustand([{ teamId: "T", matchdayResultId: "md1" }]), "S1")).toBeNull();
  });
});
