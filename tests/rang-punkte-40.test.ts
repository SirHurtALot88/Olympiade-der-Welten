/**
 * RANGPUNKTE BIS 40 (02.01.): Im Manager Mode stehen 40 Klubs in einer Tabelle. Die Punktetabelle endete bei Rang 32, ab Rang 33 brach die
 * Buchung des Saisonstands ab. Die Ränge 1 bis 32 dürfen sich dabei nicht ändern (laufende Spiele mit zwei Ligen zu je 20).
 */
import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { formatCockpitReason } from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { getRankToPointsValue } from "@/lib/resolve/rank-to-points";
import { inspectRankToPointsSheet } from "@/lib/standings/season-standings-sheet";

const SPIELERZAHLEN = [2, 3, 4, 5, 6];
const raenge = (bis: number) => Array.from({ length: bis }, (_, i) => i + 1);

describe("Rangpunkte für 40 Klubs", () => {
  it("hat für jede Spielerzahl Punkte bis Rang 40, nie negativ und nie steigend", () => {
    for (const n of SPIELERZAHLEN) {
      const werte = raenge(40).map((rang) => getRankToPointsValue(n, rang));
      expect(werte.every((w) => w != null && w >= 0), `${n} Spieler`).toBe(true);
      expect(werte.slice(1).every((w, i) => w! <= werte[i]!), `${n} Spieler`).toBe(true);
    }
  });

  it("lässt die Ränge 1 bis 32 unverändert", () => {
    const alt = SPIELERZAHLEN.map((n) => raenge(32).map((rang) => getRankToPointsValue(n, rang)));
    expect(createHash("sha256").update(JSON.stringify(alt)).digest("hex")).toBe("f7c9fc0da30f98fb3a42447d31e8316ed9ba3159f7229e1cc01975493188e8c4");
  });

  it("liest der Saisonstand aus den Blättern auch Rang 40", async () => {
    const blatt = await inspectRankToPointsSheet();
    expect(blatt.status).toBe("ok");
    expect(blatt.mappedRows).toHaveLength(SPIELERZAHLEN.length);
    for (const zeile of blatt.mappedRows as Array<{ pointsByRank: Record<string, number | null> }>) {
      expect(zeile.pointsByRank["40."]).toBe(0.1);
    }
  });

  it("meldet einen fehlenden Wert auf Deutsch und je Team nur einmal", () => {
    const saetze = new Set(["B-B", "C-C"].map((team) => formatCockpitReason(`missing_preview_value:${team}`)));
    expect(saetze.size).toBe(1);
    expect([...saetze][0]).toContain("Saisonstand konnte nicht berechnet werden");
    expect(formatCockpitReason("existing_lineup_requires_overwrite_confirm")).toContain("Aufstellung");
  });
});
