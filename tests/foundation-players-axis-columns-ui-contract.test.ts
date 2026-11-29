import { describe, expect, it } from "vitest";

import {
  buildDisciplinePpsSortKey,
  buildDisciplineSortKey,
  getDisciplineIdFromPpsSortKey,
  getDisciplineIdFromSortKey,
  getRowDisciplinePps,
} from "@/lib/foundation/tabs/use-foundation-cross-tab-player-directory";
import { buildRosterDisciplinePpsByAxis } from "@/lib/foundation/tabs/use-foundation-cross-tab-teams-roster";

/**
 * Vertrag der aufklappbaren Achsen-Spalten im Spieler-Verzeichnis:
 * POW/SPE/MEN/SOC sind je eine eigene Spalte, und jede lässt sich nach rechts
 * auf ihre Disziplinen aufklappen — dort stehen die in der Disziplin GEHOLTEN
 * PPs (Saison-Ledger), nicht die Disziplin-Wertung.
 */
describe("Spieler-Verzeichnis: Disziplin-PPs der Zeile (Rechenstelle, unabhängig von der Oberfläche)", () => {
  it("hält Wertungs- und PPs-Sortierschlüssel einer Disziplin auseinander", () => {
    const ratingKey = buildDisciplineSortKey("disc-climbing");
    const ppsKey = buildDisciplinePpsSortKey("disc-climbing");

    expect(ratingKey).not.toBe(ppsKey);
    expect(getDisciplineIdFromSortKey(ratingKey)).toBe("disc-climbing");
    expect(getDisciplineIdFromPpsSortKey(ppsKey)).toBe("disc-climbing");
    // Kein Präfix-Übergriff in beide Richtungen.
    expect(getDisciplineIdFromPpsSortKey(ratingKey)).toBeNull();
    expect(getDisciplineIdFromSortKey(ppsKey)).toBeNull();
  });

  it("liest die in einer Disziplin geholten PPs aus der Achsen-Struktur der Zeile", () => {
    const disciplines = [
      { id: "d-power-1", name: "Gewichtheben", category: "power", displayOrder: 1 },
      { id: "d-power-2", name: "Hochsprung", category: "power", displayOrder: 2 },
      { id: "d-speed-1", name: "Sprint", category: "speed", displayOrder: 3 },
    ] as unknown as Parameters<typeof buildRosterDisciplinePpsByAxis>[0]["disciplines"];

    const byAxis = buildRosterDisciplinePpsByAxis({
      disciplines,
      pointsByDiscipline: { "d-power-1": 6.14, "d-speed-1": 2 },
      pointsByArea: { power: 6.14, speed: 2 },
      axisTotals: { pow: 99, spe: 99, men: 99, soc: 99 },
    });

    const row = { disciplinePpsByAxis: byAxis };
    expect(getRowDisciplinePps(row, "d-power-1")).toBeCloseTo(6.1, 5);
    // Disziplin ohne Ledger-Eintrag = 0 geholte PPs (kein "unbekannt").
    expect(getRowDisciplinePps(row, "d-power-2")).toBe(0);
    expect(getRowDisciplinePps(row, "d-speed-1")).toBe(2);
    // Fremde Disziplin gehört nicht zur Zeile.
    expect(getRowDisciplinePps(row, "d-unknown")).toBeNull();

    // Achsentotal kommt aus dem Ledger, nicht aus dem Ratings-Fallback (99).
    expect(byAxis.find((axis) => axis.axis === "pow")?.axisPps).toBeCloseTo(6.1, 5);
    expect(byAxis.find((axis) => axis.axis === "men")?.axisPps).toBe(99);
  });
});
