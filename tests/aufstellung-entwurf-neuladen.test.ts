/** Nicht abgegebene Aufstellung übersteht das Neuladen; abgegeben ist fest (Spieltest 22.12.). */
import { describe, expect, it } from "vitest";

import { entwurfAbdruck, liesAusAblage, merkeInAblage, vergissInAblage, type AblageSpeicher } from "@/lib/lineups/entwurf-ablage";
import type { GemerkterEntwurf } from "@/lib/lineups/entwurf-gedaechtnis";
import { istAbgabeFest } from "@/lib/lineups/matchday-lineup-lock";

function ablage(): AblageSpeicher {
  const werte = new Map<string, string>();
  return {
    getItem: (k) => werte.get(k) ?? null,
    setItem: (k, v) => void werte.set(k, v),
    removeItem: (k) => void werte.delete(k),
  };
}

const ort = { saveId: "s", seasonId: "season-1", matchdayId: "matchday-4", teamId: "M-M", source: "sqlite" };
const entwurf: GemerkterEntwurf = {
  selections: { "climbing::d1::0": "r-1", "climbing::d1::1": "r-weg" },
  captains: { d1: "r-weg", d2: "" },
  modifiers: { d1: { primaryFormCardId: "k1" }, d2: {} } as GemerkterEntwurf["modifiers"],
  teamIntensity: "normal",
};

describe("Entwurf in der Browser-Ablage", () => {
  it("kommt bei gleichem Server-Stand zurück, verkaufte Spieler fallen heraus", () => {
    const speicher = ablage();
    merkeInAblage(ort, entwurf, "", speicher);
    const zurueck = liesAusAblage(ort, "", new Set(["r-1"]), speicher)!;
    expect(zurueck.selections).toEqual({ "climbing::d1::0": "r-1", "climbing::d1::1": "" });
    expect(zurueck.captains).toEqual({ d1: "", d2: "" });
  });

  it("gilt nicht mehr, sobald auf dem Server etwas Neueres liegt, und nicht für einen anderen Spieltag", () => {
    const speicher = ablage();
    merkeInAblage(ort, entwurf, "", speicher);
    expect(liesAusAblage(ort, "2026-12-22T10:00:00Z", new Set(["r-1"]), speicher)).toBeNull();
    expect(liesAusAblage({ ...ort, matchdayId: "matchday-5" }, "", new Set(["r-1"]), speicher)).toBeNull();
    vergissInAblage(ort, speicher);
    expect(liesAusAblage(ort, "", new Set(["r-1"]), speicher)).toBeNull();
  });

  it("leere Plätze und Reihenfolge ändern den Abdruck nicht", () => {
    expect(entwurfAbdruck({ ...entwurf, selections: { b: "2", a: "1", c: "" } })).toBe(entwurfAbdruck({ ...entwurf, selections: { a: "1", b: "2" } }));
  });

  it("abgegeben oder gewertet ist fest, nur eingereicht nicht", () => {
    expect(istAbgabeFest(null, { status: "locked" })).toBe(true);
    expect(istAbgabeFest({ status: "resolved" })).toBe(true);
    expect(istAbgabeFest({ status: "submitted" }, undefined)).toBe(false);
  });
});
