/**
 * GROSSE STAFFEL, B2 (18.12.): Anzeige-Leser mit halben Punkten. Reine Anzeige, keine Wertung (Fingerabdruck unverändert).
 * Eine Gruppe mit 16 Teams (Leiter 4,5 … 0,5) darf in Saisonstand-Matrix und Matchwinner nicht nach „2 Punkte = Sieg“ gelesen werden.
 */
import { describe, expect, it } from "vitest";
import { duellPunkteJeDisziplin, einsatzZeile } from "@/lib/season/saisonstand-modern-logik";
import { baueMatchwinnerListe } from "@/lib/season/saisonstand-matchwinner";
import { leiterPunkte } from "@/lib/standings/punkte-format";

const teams16 = Array.from({ length: 16 }, (_, i) => `T${i + 1}`);
const pod16 = {
  disciplineId: "staffel",
  mitglieder: teams16.map((teamId, i) => ({ teamId, platz: i + 1, teamPoints: leiterPunkte(i + 1, 16) })),
};

describe("Saisonstand-Matrix mit Staffel „gross“", () => {
  const m = duellPunkteJeDisziplin([{ paarungen: [], miniDmPods: [pod16] }] as never);

  it("mögliche Punkte 4,5 und halbe Punkte bleiben exakt", () => {
    expect(m.get("T1")?.get("staffel")).toMatchObject({ punkte: 4.5, moeglich: 4.5 });
    expect(m.get("T16")?.get("staffel")).toMatchObject({ punkte: 0.5, moeglich: 4.5 });
  });

  it("Ausgang aus dem Viertel, nicht aus der Punktzahl", () => {
    const ausgang = (t: string) => m.get(t)?.get("staffel")?.einsaetze[0]?.ausgang;
    expect(ausgang("T1")).toBe("sieg");
    expect(ausgang("T8")).toBe("sieg"); // 2,5 Punkte, Viertel 2P
    expect(ausgang("T9")).toBe("remis"); // 2 Punkte, aber Viertel U (kein Sieg)
    expect(ausgang("T12")).toBe("remis");
    expect(ausgang("T13")).toBe("niederlage"); // 1 Punkt
  });

  it("Tooltip: Komma, Platz von 16", () => {
    const e = m.get("T1")!.get("staffel")!.einsaetze[0]!;
    expect(einsatzZeile(e, (id) => id)).toContain("4,5 Pkt · Platz 1 von 16 · gegen die ganze Liga (Spieltag 1)");
  });

  it("Summe über zwei Rennen bleibt auf dem Halbpunkt-Raster", () => {
    const zwei = duellPunkteJeDisziplin([{ paarungen: [], miniDmPods: [pod16] }, { paarungen: [], miniDmPods: [pod16] }] as never);
    expect(zwei.get("T3")?.get("staffel")).toMatchObject({ punkte: 7, moeglich: 9 });
  });

  it("Vierergruppe bleibt wie vorher: 2 möglich, Platz von 4", () => {
    const vier = duellPunkteJeDisziplin([
      { paarungen: [], miniDmPods: [{ disciplineId: "mini-dm", mitglieder: ["A", "B", "C", "D"].map((teamId, i) => ({ teamId, platz: i + 1, teamPoints: [2, 1, 0, 0][i] })) }] },
    ] as never);
    const zelle = vier.get("A")!.get("mini-dm")!;
    expect(zelle).toMatchObject({ punkte: 2, moeglich: 2 });
    expect(einsatzZeile(zelle.einsaetze[0]!, (id) => id)).toContain("Platz 1 von 4");
  });
});

describe("Matchwinner mit Staffel „gross“", () => {
  it("gewonnen heißt Viertel 3P oder 2P, nicht ≥ 2 Punkte", () => {
    const zeile = (teamId: string, platz: number, bilanz: "3P" | "2P" | "U" | "N") => ({
      matchdayResultId: "r1", teamId, disciplineId: "staffel", teamPoints: leiterPunkte(platz, 16), resolutionSource: "mini_dm_pod", miniDmPod: { platz, bilanz },
    });
    const gameState = {
      players: [
        { id: "p8", name: "Acht" },
        { id: "p9", name: "Neun" },
      ],
      seasonState: {
        matchdayResults: [{ id: "r1", seasonId: "s1", status: "preview_applied" }],
        disciplineResults: [zeile("T8", 8, "2P"), zeile("T9", 9, "U")],
        playerDisciplinePerformances: [
          { matchdayResultId: "r1", playerId: "p8", teamId: "T8", disciplineId: "staffel", rankInTeam: 1 },
          { matchdayResultId: "r1", playerId: "p9", teamId: "T9", disciplineId: "staffel", rankInTeam: 1 },
        ],
      },
    };
    const liste = baueMatchwinnerListe(gameState as never, "s1");
    expect(liste.map((e) => e.playerId)).toEqual(["p8"]);
  });
});
